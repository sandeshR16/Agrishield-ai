"""AI Disease Detection service with local fine-tuned loading and 4-view TTA."""

from __future__ import annotations

import json
import logging
import threading
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import torch
from PIL import Image, ImageEnhance, ImageOps
from transformers import AutoModelForImageClassification, MobileNetV2ImageProcessor

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
FINE_TUNED_DIR = BASE_DIR / "model" / "fine_tuned"

BASE_MODEL_NAME = "linkanjarad/mobilenet_v2_1.0_224-plant-disease-identification"
# Use the Hugging Face safetensors conversion PR revision so the base model loads
# safely without torch.load() restrictions on PyTorch 2.5.x.
BASE_MODEL_REVISION = "refs/pr/2"
MODEL_NAME = BASE_MODEL_NAME

LOW_CONFIDENCE_THRESHOLD = 65.0
BLUR_LAPLACIAN_THRESHOLD = 55.0

_model = None
_image_processor = None
_id2label: dict[int, str] = {}
_active_model_name: str = BASE_MODEL_NAME
_is_fine_tuned: bool = False
_device: torch.device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
_model_lock = threading.Lock()


def _has_fine_tuned_model() -> bool:
    """Return True if a valid fine-tuned checkpoint exists locally."""
    if not (FINE_TUNED_DIR / "config.json").is_file():
        return False
    return (FINE_TUNED_DIR / "model.safetensors").is_file() or (
        FINE_TUNED_DIR / "pytorch_model.bin"
    ).is_file()


def _load_image_processor(source: str, revision: str | None = None) -> MobileNetV2ImageProcessor:
    """Load MobileNetV2ImageProcessor explicitly to handle legacy preprocessor configs."""
    kwargs: dict[str, Any] = {}
    if revision:
        kwargs["revision"] = revision
    try:
        return MobileNetV2ImageProcessor.from_pretrained(source, **kwargs)
    except Exception:
        logger.warning(
            "Falling back to default MobileNetV2ImageProcessor settings for '%s'.",
            source,
        )
        return MobileNetV2ImageProcessor(
            size={"shortest_edge": 256},
            crop_size={"height": 224, "width": 224},
            do_resize=True,
            do_center_crop=True,
            do_rescale=True,
            do_normalize=True,
            image_mean=[0.5, 0.5, 0.5],
            image_std=[0.5, 0.5, 0.5],
        )


def _read_label_map_from_dir(model_dir: Path) -> dict[int, str]:
    """Load optional label_map.json produced by train_model.py."""
    label_map_path = model_dir / "label_map.json"
    if not label_map_path.is_file():
        return {}
    try:
        payload = json.loads(label_map_path.read_text(encoding="utf-8"))
        raw_map = payload.get("id2label", {})
        return {int(k): str(v) for k, v in raw_map.items()}
    except Exception as exc:
        logger.warning("Could not parse %s: %s", label_map_path, exc)
        return {}


def _load_into_globals() -> None:
    """Internal loader (caller must hold _model_lock)."""
    global _model, _image_processor, _id2label, _active_model_name, _is_fine_tuned, _device

    _device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")

    if _has_fine_tuned_model():
        source = str(FINE_TUNED_DIR)
        logger.info("Loading local fine-tuned model from '%s' on %s...", source, _device)
        use_safetensors = (FINE_TUNED_DIR / "model.safetensors").is_file()
        processor = _load_image_processor(source)
        model = AutoModelForImageClassification.from_pretrained(
            source,
            use_safetensors=use_safetensors,
        )
        label_map = _read_label_map_from_dir(FINE_TUNED_DIR)
        if not label_map:
            raw_id2label = getattr(model.config, "id2label", {}) or {}
            label_map = {int(k): str(v) for k, v in raw_id2label.items()}
        active_name = f"fine_tuned ({FINE_TUNED_DIR.as_posix()})"
        fine_tuned = True
    else:
        logger.info(
            "Loading base model '%s' (%s) on %s...",
            BASE_MODEL_NAME,
            BASE_MODEL_REVISION,
            _device,
        )
        processor = _load_image_processor(BASE_MODEL_NAME, revision=BASE_MODEL_REVISION)
        model = AutoModelForImageClassification.from_pretrained(
            BASE_MODEL_NAME,
            revision=BASE_MODEL_REVISION,
            use_safetensors=True,
        )
        raw_id2label = getattr(model.config, "id2label", {}) or {}
        label_map = {int(k): str(v) for k, v in raw_id2label.items()}
        active_name = BASE_MODEL_NAME
        fine_tuned = False

    model.to(_device)
    model.eval()

    _model = model
    _image_processor = processor
    _id2label = label_map
    _active_model_name = active_name
    _is_fine_tuned = fine_tuned
    logger.info(
        "Model loaded successfully: '%s' (%d classes, device=%s).",
        _active_model_name,
        len(_id2label),
        _device,
    )


def load_model() -> Any:
    """Load the classification model once and cache it in memory."""
    if _model is not None and _image_processor is not None:
        return _model

    with _model_lock:
        if _model is not None and _image_processor is not None:
            return _model
        _load_into_globals()
        return _model


def reload_model() -> dict[str, Any]:
    """Safely reload the active model (switching to fine-tuned weights if present)."""
    global _model, _image_processor
    with _model_lock:
        _model = None
        _image_processor = None
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        _load_into_globals()
        return get_model_info()


def is_model_loaded() -> bool:
    """Return True if the classification model is already loaded."""
    return _model is not None and _image_processor is not None


def get_model_name() -> str:
    """Return the active model identifier."""
    return _active_model_name


def get_model_info() -> dict[str, Any]:
    """Return detailed metadata about the active inference model."""
    return {
        "model_name": _active_model_name,
        "base_model_name": BASE_MODEL_NAME,
        "model_loaded": is_model_loaded(),
        "is_fine_tuned": _is_fine_tuned,
        "num_labels": len(_id2label),
        "device": str(_device),
        "tta_enabled": True,
        "tta_views": 4,
        "low_confidence_threshold": LOW_CONFIDENCE_THRESHOLD,
    }


def get_model_labels() -> dict[int, str]:
    """Return the active model's id2label mapping."""
    return dict(_id2label)


def _center_crop_fraction(image: Image.Image, fraction: float = 0.8) -> Image.Image:
    """Crop the central region of an image to focus on the leaf and trim noise."""
    width, height = image.size
    crop_w = max(1, int(round(width * fraction)))
    crop_h = max(1, int(round(height * fraction)))
    left = max(0, (width - crop_w) // 2)
    top = max(0, (height - crop_h) // 2)
    return image.crop((left, top, left + crop_w, top + crop_h))


def _leaf_roi_crop(image: Image.Image) -> Image.Image:
    """Crop tightly around the largest HSV leaf contour, falling back to 80% center crop."""
    rgb = np.array(image)
    h, w = rgb.shape[:2]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)

    green = cv2.inRange(hsv, np.array([28, 28, 25], np.uint8), np.array([92, 255, 255], np.uint8))
    yellow = cv2.inRange(hsv, np.array([15, 40, 45], np.uint8), np.array([32, 255, 255], np.uint8))
    brown_lo = cv2.inRange(hsv, np.array([0, 40, 25], np.uint8), np.array([16, 255, 220], np.uint8))
    brown_hi = cv2.inRange(hsv, np.array([165, 40, 25], np.uint8), np.array([179, 255, 220], np.uint8))
    mask = cv2.bitwise_or(green, cv2.bitwise_or(yellow, cv2.bitwise_or(brown_lo, brown_hi)))

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return _center_crop_fraction(image, 0.8)

    largest = max(contours, key=cv2.contourArea)
    area_ratio = cv2.contourArea(largest) / float(max(1, h * w))
    if area_ratio < 0.08 or area_ratio > 0.92:
        return _center_crop_fraction(image, 0.8)

    x, y, bw, bh = cv2.boundingRect(largest)
    pad_x = int(round(bw * 0.1))
    pad_y = int(round(bh * 0.1))
    left = max(0, x - pad_x)
    top = max(0, y - pad_y)
    right = min(w, x + bw + pad_x)
    bottom = min(h, y + bh + pad_y)

    if (right - left) < 32 or (bottom - top) < 32:
        return _center_crop_fraction(image, 0.8)

    return image.crop((left, top, right, bottom))


def _build_tta_views(rgb_image: Image.Image) -> list[Image.Image]:
    """Build 4 complementary leaf-focused views for Test-Time Augmentation (TTA)."""
    original = rgb_image
    leaf_focused = _leaf_roi_crop(rgb_image)
    flipped = ImageOps.mirror(rgb_image)
    contrast_boost = ImageEnhance.Contrast(rgb_image).enhance(1.18)
    return [original, leaf_focused, flipped, contrast_boost]


def _estimate_blur(rgb_image: Image.Image) -> tuple[bool, float]:
    """Compute Laplacian sharpness variance to flag blurry leaf photos."""
    gray = cv2.cvtColor(np.array(rgb_image), cv2.COLOR_RGB2GRAY)
    h, w = gray.shape[:2]
    max_dim = max(h, w)
    if max_dim > 512:
        scale = 512.0 / float(max_dim)
        gray = cv2.resize(
            gray,
            (max(1, int(round(w * scale))), max(1, int(round(h * scale)))),
            interpolation=cv2.INTER_AREA,
        )
    variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    return variance < BLUR_LAPLACIAN_THRESHOLD, round(variance, 2)


def predict_image(image: Image.Image) -> dict[str, Any]:
    """Run plant disease classification using 4-view TTA softmax averaging.

    Scores and confidence values are returned as percentages in the range [0, 100].
    """
    load_model()
    rgb_image = image.convert("RGB")
    views = _build_tta_views(rgb_image)
    is_blurry, sharpness_score = _estimate_blur(rgb_image)

    with _model_lock:
        if _model is None or _image_processor is None:
            _load_into_globals()
        model = _model
        processor = _image_processor
        id2label = dict(_id2label)
        device = _device
        model_source = "fine_tuned" if _is_fine_tuned else "base"

    inputs = processor(images=views, return_tensors="pt")
    pixel_values = inputs["pixel_values"].to(device)

    with torch.no_grad():
        outputs = model(pixel_values=pixel_values)
        probs_per_view = torch.softmax(outputs.logits, dim=-1)
        avg_probs = probs_per_view.mean(dim=0).detach().cpu()

    num_classes = avg_probs.shape[0]
    top_k = min(3, num_classes)
    top_values, top_indices = torch.topk(avg_probs, k=top_k)

    top_predictions = [
        {
            "label": id2label.get(int(idx.item()), f"Class_{int(idx.item())}"),
            "score": round(float(val.item()) * 100.0, 2),
        }
        for val, idx in zip(top_values, top_indices)
    ]

    top_label = top_predictions[0]["label"]
    confidence = top_predictions[0]["score"]
    low_confidence = confidence < LOW_CONFIDENCE_THRESHOLD

    confidence_message = None
    if low_confidence:
        if is_blurry:
            confidence_message = (
                f"Low confidence ({confidence:.1f}% < {LOW_CONFIDENCE_THRESHOLD:.0f}%): "
                f"the image appears blurry (sharpness {sharpness_score}). "
                "Please retake a steady, sharply focused close-up of the leaf."
            )
        else:
            confidence_message = (
                f"Low confidence ({confidence:.1f}% < {LOW_CONFIDENCE_THRESHOLD:.0f}%): "
                "this photo may show an unsupported plant species, unusual lighting, or heavy background noise. "
                "If the prediction is wrong, use 'Teach AI' below to correct it and retrain."
            )
    elif is_blurry:
        confidence_message = (
            f"Note: the image appears slightly blurry (sharpness {sharpness_score}). "
            "Retaking a crisper photo may further improve lesion accuracy."
        )

    return {
        "predicted_label": top_label,
        "confidence": confidence,
        "top_predictions": top_predictions,
        "low_confidence_warning": low_confidence,
        "confidence_message": confidence_message,
        "is_blurry": is_blurry,
        "tta_views": len(views),
        "model_source": model_source,
    }
