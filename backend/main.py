"""CropGuard AI FastAPI Backend."""

from __future__ import annotations

import io
import re
import sqlite3
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel

from cv_service import analyze_leaf, validate_leaf_image
from management import evaluate_environmental_risk, get_management_advice
from model_service import (
    get_model_info,
    get_model_labels,
    get_model_name,
    is_model_loaded,
    load_model,
    predict_image,
    reload_model,
)
from train_model import IMAGE_EXTENSIONS, TRAINING_DATA_DIR, scan_training_data, train_fine_tuned_model

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "crop_history.db"

_retrain_lock = threading.Lock()
_retrain_state: dict[str, Any] = {
    "status": "idle",  # idle | running | completed | failed
    "current_epoch": 0,
    "total_epochs": 0,
    "train_accuracy": None,
    "val_accuracy": None,
    "best_val_accuracy": None,
    "classes": [],
    "total_images": 0,
    "started_at": None,
    "finished_at": None,
    "message": "No retraining job has been run yet.",
    "error": None,
    "reloaded_model": False,
    "history": [],
}


def _sanitize_label(raw_label: str) -> str:
    """Convert a user-provided crop/disease label into a safe folder name."""
    cleaned = raw_label.strip()
    cleaned = cleaned.replace("/", "_").replace("\\", "_")
    cleaned = re.sub(r"\s+", "_", cleaned)
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "", cleaned)
    cleaned = cleaned.replace("..", "").strip("._- ")
    return cleaned


def _get_dataset_stats() -> dict[str, Any]:
    """Count class folders and image files inside backend/training_data/."""
    classes, samples = scan_training_data(TRAINING_DATA_DIR)
    counts: dict[str, int] = {name: 0 for name in classes}
    for _, cls_idx in samples:
        counts[classes[cls_idx]] += 1

    return {
        "total_classes": len(classes),
        "total_images": len(samples),
        "classes": [{"label": name, "count": counts[name]} for name in classes],
        "training_data_dir": TRAINING_DATA_DIR.as_posix(),
    }


def _run_retrain_job(epochs: int, batch_size: int, learning_rate: float) -> None:
    """Background worker that fine-tunes the model and hot-reloads weights."""

    def _on_progress(update: dict[str, Any]) -> None:
        with _retrain_lock:
            _retrain_state.update(update)

    try:
        summary = train_fine_tuned_model(
            data_dir=TRAINING_DATA_DIR,
            epochs=epochs,
            batch_size=batch_size,
            learning_rate=learning_rate,
            progress_callback=_on_progress,
        )
        reloaded = reload_model()
        with _retrain_lock:
            _retrain_state.update(
                {
                    "status": "completed",
                    "current_epoch": epochs,
                    "total_epochs": epochs,
                    "train_accuracy": summary.get("best_train_accuracy"),
                    "val_accuracy": summary.get("best_val_accuracy"),
                    "best_val_accuracy": summary.get("best_val_accuracy"),
                    "classes": summary.get("classes", []),
                    "total_images": summary.get("total_images", 0),
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                    "reloaded_model": True,
                    "history": summary.get("history", []),
                    "message": (
                        f"Retraining complete! Reloaded '{reloaded.get('model_name')}' "
                        f"with {summary.get('num_classes')} classes."
                    ),
                    "error": None,
                }
            )
    except Exception as exc:
        with _retrain_lock:
            _retrain_state.update(
                {
                    "status": "failed",
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                    "error": str(exc),
                    "message": f"Retraining failed: {exc}",
                    "reloaded_model": False,
                }
            )


def get_db_connection() -> sqlite3.Connection:
    """Create a SQLite connection with dictionary-like row access."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize SQLite database and create scans table if missing."""
    with get_db_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                filename TEXT NOT NULL,
                crop TEXT NOT NULL,
                condition TEXT NOT NULL,
                confidence REAL NOT NULL,
                affected_area_percent REAL NOT NULL,
                severity TEXT NOT NULL,
                environmental_risk TEXT NOT NULL,
                temperature REAL,
                humidity REAL,
                soil_moisture REAL,
                flag_for_expert_review INTEGER NOT NULL DEFAULT 0
            )
            """
        )
        conn.commit()


def _row_to_scan_dict(row: sqlite3.Row) -> dict:
    """Convert a SQLite scan row to a JSON-serializable dictionary."""
    return {
        "id": row["id"],
        "timestamp": row["timestamp"],
        "filename": row["filename"],
        "crop": row["crop"],
        "condition": row["condition"],
        "confidence": row["confidence"],
        "affected_area_percent": row["affected_area_percent"],
        "severity": row["severity"],
        "environmental_risk": row["environmental_risk"],
        "temperature": row["temperature"],
        "humidity": row["humidity"],
        "soil_moisture": row["soil_moisture"],
        "flag_for_expert_review": bool(row["flag_for_expert_review"]),
    }


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database and load the Hugging Face model once at startup."""
    init_db()
    load_model()
    yield


app = FastAPI(
    title="CropGuard AI API",
    description="Early Detection and Management of Crop Diseases and Pest Infestations",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for all origins so Vite dev server (localhost:5173) can connect seamlessly.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TopPrediction(BaseModel):
    label: str
    score: float


class PredictionResult(BaseModel):
    predicted_label: str
    confidence: float
    top_predictions: list[TopPrediction]
    low_confidence_warning: bool
    confidence_message: Optional[str] = None
    is_blurry: bool = False
    tta_views: int = 4
    model_source: str = "base"


class CVAnalysisResult(BaseModel):
    affected_area_percent: float
    healthy_area_percent: float
    severity: str
    lesion_count: int
    annotated_image_base64: str


class ManagementAdvice(BaseModel):
    crop: str
    condition: str
    pathogen_type: str
    symptoms: list[str]
    organic_controls: list[str]
    chemical_controls: list[str]
    field_care: list[str]


class EnvironmentReadings(BaseModel):
    temperature: Optional[float] = None
    humidity: Optional[float] = None
    soil_moisture: Optional[float] = None


class PredictResponse(BaseModel):
    scan_id: int
    timestamp: str
    filename: str
    prediction: PredictionResult
    cv_analysis: CVAnalysisResult
    management: ManagementAdvice
    environment: EnvironmentReadings
    environmental_risk: str
    risk_notes: list[str]
    flag_for_expert_review: bool


class ScanRecord(BaseModel):
    id: int
    timestamp: str
    filename: str
    crop: str
    condition: str
    confidence: float
    affected_area_percent: float
    severity: str
    environmental_risk: str
    temperature: Optional[float] = None
    humidity: Optional[float] = None
    soil_moisture: Optional[float] = None
    flag_for_expert_review: bool


class HealthResponse(BaseModel):
    status: str
    model_name: str
    model_loaded: bool
    is_fine_tuned: bool = False
    num_labels: int = 0
    tta_enabled: bool = True
    tta_views: int = 4
    low_confidence_threshold: float = 65.0


class DeleteScanResponse(BaseModel):
    deleted: bool
    scan_id: int


class RetrainRequest(BaseModel):
    epochs: int = 8
    batch_size: int = 8
    learning_rate: float = 3e-4


@app.get("/")
def root() -> dict:
    """Friendly landing response linking to interactive API docs and endpoints."""
    return {
        "name": "CropGuard AI API",
        "status": "ok",
        "docs": "/docs",
        "health": "/api/health",
        "endpoints": [
            "GET /api/health",
            "POST /api/predict",
            "GET /api/history",
            "DELETE /api/history/{scan_id}",
            "POST /api/feedback",
            "GET /api/dataset/stats",
            "GET /api/labels",
            "POST /api/retrain",
            "GET /api/retrain/status",
        ],
    }


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Return API status and loaded model metadata."""
    info = get_model_info()
    return HealthResponse(
        status="ok",
        model_name=get_model_name(),
        model_loaded=is_model_loaded(),
        is_fine_tuned=bool(info.get("is_fine_tuned")),
        num_labels=int(info.get("num_labels", 0)),
        tta_enabled=bool(info.get("tta_enabled", True)),
        tta_views=int(info.get("tta_views", 4)),
        low_confidence_threshold=float(info.get("low_confidence_threshold", 65.0)),
    )


@app.post("/api/predict", response_model=PredictResponse)
async def predict(
    file: UploadFile = File(...),
    temperature: Optional[float] = Form(None),
    humidity: Optional[float] = Form(None),
    soil_moisture: Optional[float] = Form(None),
) -> PredictResponse:
    """Analyze a crop leaf image with AI classification, HSV lesion CV, and risk advice."""
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        image = Image.open(io.BytesIO(contents))
        image = ImageOps.exif_transpose(image).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file. Please upload a valid PNG, JPEG, or WebP leaf image.",
        ) from exc

    if humidity is not None and not (0.0 <= humidity <= 100.0):
        raise HTTPException(
            status_code=400,
            detail="humidity must be between 0 and 100 percent.",
        )
    if soil_moisture is not None and not (0.0 <= soil_moisture <= 100.0):
        raise HTTPException(
            status_code=400,
            detail="soil_moisture must be between 0 and 100 percent.",
        )

    # Step 1: Reject text pages, screenshots, blank frames, and non-leaf images
    # before invoking the closed-set 38-class PlantVillage classifier.
    validation = validate_leaf_image(image)
    if not validation["is_valid"]:
        return JSONResponse(
            status_code=400,
            content={
                "error_code": "INVALID_LEAF_IMAGE",
                "detail": (
                    f"Invalid picture: {validation['reason']} "
                    "Please upload or capture a clear picture of a crop leaf."
                ),
                "validation": validation,
            },
        )

    prediction = predict_image(image)
    if (
        prediction["confidence"] < 28.0
        and validation["metrics"].get("green_ratio", 0.0) < 0.15
    ):
        return JSONResponse(
            status_code=400,
            content={
                "error_code": "INVALID_LEAF_IMAGE",
                "detail": (
                    "Invalid picture: this image does not confidently match any crop leaf class. "
                    "Please provide a clear close-up photo of the affected crop leaf."
                ),
                "validation": validation,
            },
        )

    advice = get_management_advice(prediction["predicted_label"])
    is_healthy = (
        advice["pathogen_type"].lower() == "healthy"
        or "healthy" in prediction["predicted_label"].lower()
    )

    cv_analysis = analyze_leaf(image, is_healthy=is_healthy)
    env_result = evaluate_environmental_risk(
        pathogen_type=advice["pathogen_type"],
        condition=advice["condition"],
        is_healthy=is_healthy,
        severity=cv_analysis["severity"],
        temperature=temperature,
        humidity=humidity,
        soil_moisture=soil_moisture,
    )

    timestamp = datetime.now(timezone.utc).isoformat()
    filename = file.filename or "uploaded_leaf.jpg"

    with get_db_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO scans (
                timestamp,
                filename,
                crop,
                condition,
                confidence,
                affected_area_percent,
                severity,
                environmental_risk,
                temperature,
                humidity,
                soil_moisture,
                flag_for_expert_review
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                timestamp,
                filename,
                advice["crop"],
                advice["condition"],
                prediction["confidence"],
                cv_analysis["affected_area_percent"],
                cv_analysis["severity"],
                env_result["environmental_risk"],
                temperature,
                humidity,
                soil_moisture,
                int(env_result["flag_for_expert_review"]),
            ),
        )
        conn.commit()
        scan_id = int(cursor.lastrowid)

    return PredictResponse(
        scan_id=scan_id,
        timestamp=timestamp,
        filename=filename,
        prediction=PredictionResult(**prediction),
        cv_analysis=CVAnalysisResult(**cv_analysis),
        management=ManagementAdvice(**advice),
        environment=EnvironmentReadings(
            temperature=temperature,
            humidity=humidity,
            soil_moisture=soil_moisture,
        ),
        environmental_risk=env_result["environmental_risk"],
        risk_notes=env_result["risk_notes"],
        flag_for_expert_review=env_result["flag_for_expert_review"],
    )


@app.get("/api/history", response_model=list[ScanRecord])
def get_history() -> list[ScanRecord]:
    """Return the latest 20 scan records ordered newest first."""
    with get_db_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM scans
            ORDER BY id DESC
            LIMIT 20
            """
        ).fetchall()

    return [ScanRecord(**_row_to_scan_dict(row)) for row in rows]


@app.delete("/api/history/{scan_id}", response_model=DeleteScanResponse)
def delete_scan(scan_id: int) -> DeleteScanResponse:
    """Delete a scan record by ID."""
    with get_db_connection() as conn:
        cursor = conn.execute("DELETE FROM scans WHERE id = ?", (scan_id,))
        conn.commit()

    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail=f"Scan with id {scan_id} not found.")

    return DeleteScanResponse(deleted=True, scan_id=scan_id)


@app.post("/api/feedback")
async def submit_feedback(
    file: UploadFile = File(...),
    correct_label: str = Form(...),
) -> dict[str, Any]:
    """Save a user-corrected real-field image into backend/training_data/<label>/."""
    sanitized_label = _sanitize_label(correct_label)
    if not sanitized_label:
        raise HTTPException(
            status_code=400,
            detail="correct_label must contain letters or numbers (e.g., 'Tomato___Early_blight').",
        )

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    try:
        image = Image.open(io.BytesIO(contents))
        image = ImageOps.exif_transpose(image).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file. Please submit a valid PNG, JPEG, or WebP image.",
        ) from exc

    label_dir = (TRAINING_DATA_DIR / sanitized_label).resolve()
    if TRAINING_DATA_DIR.resolve() not in label_dir.parents:
        raise HTTPException(status_code=400, detail="Invalid target label path.")

    label_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    orig_ext = Path(file.filename or "image.jpg").suffix.lower()
    save_ext = orig_ext if orig_ext in IMAGE_EXTENSIONS else ".jpg"
    save_name = f"{stamp}_{uuid.uuid4().hex[:8]}{save_ext}"
    save_path = label_dir / save_name

    if save_ext in {".jpg", ".jpeg"}:
        image.save(save_path, format="JPEG", quality=95)
    elif save_ext == ".png":
        image.save(save_path, format="PNG")
    elif save_ext == ".webp":
        image.save(save_path, format="WEBP", quality=92)
    else:
        image.save(save_path)

    return {
        "saved": True,
        "label": sanitized_label,
        "original_label": correct_label.strip(),
        "filename": save_name,
        "path": save_path.as_posix(),
        "dataset_stats": _get_dataset_stats(),
    }


@app.get("/api/dataset/stats")
def dataset_stats() -> dict[str, Any]:
    """Return class and image counts inside backend/training_data/."""
    return _get_dataset_stats()


@app.get("/api/labels")
def list_labels() -> dict[str, Any]:
    """Return active model labels merged with custom dataset folders for autocomplete."""
    model_labels = set(get_model_labels().values())
    stats = _get_dataset_stats()
    custom_labels = {item["label"] for item in stats["classes"]}
    all_labels = sorted(model_labels | custom_labels)
    return {
        "labels": all_labels,
        "model_labels_count": len(model_labels),
        "custom_labels_count": len(custom_labels),
    }


@app.post("/api/retrain")
def trigger_retrain(config: Optional[RetrainRequest] = None) -> dict[str, Any]:
    """Start fine-tuning on backend/training_data/ in a background thread."""
    epochs = max(1, min(50, config.epochs if config else 8))
    batch_size = max(1, min(64, config.batch_size if config else 8))
    learning_rate = max(1e-6, min(1e-2, config.learning_rate if config else 3e-4))

    stats = _get_dataset_stats()
    if stats["total_images"] == 0:
        raise HTTPException(
            status_code=400,
            detail="No training images found in backend/training_data/. Submit at least one correction via POST /api/feedback first.",
        )

    with _retrain_lock:
        if _retrain_state["status"] == "running":
            raise HTTPException(
                status_code=409,
                detail="A retraining job is already running. Check GET /api/retrain/status.",
            )
        _retrain_state.update(
            {
                "status": "running",
                "current_epoch": 0,
                "total_epochs": epochs,
                "train_accuracy": None,
                "val_accuracy": None,
                "best_val_accuracy": None,
                "classes": [c["label"] for c in stats["classes"]],
                "total_images": stats["total_images"],
                "started_at": datetime.now(timezone.utc).isoformat(),
                "finished_at": None,
                "message": f"Starting fine-tuning on {stats['total_images']} images across {stats['total_classes']} class(es)…",
                "error": None,
                "reloaded_model": False,
                "history": [],
            }
        )

    worker = threading.Thread(
        target=_run_retrain_job,
        args=(epochs, batch_size, learning_rate),
        daemon=True,
    )
    worker.start()

    with _retrain_lock:
        return dict(_retrain_state)


@app.get("/api/retrain/status")
def retrain_status() -> dict[str, Any]:
    """Return current progress of background retraining and active model metadata."""
    with _retrain_lock:
        snapshot = dict(_retrain_state)
    snapshot["active_model"] = get_model_info()
    return snapshot
