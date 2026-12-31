"""Fine-tuning / transfer-learning trainer for CropGuard AI.

Loads class folders from `backend/training_data/<class_name>/`, applies
real-field torchvision augmentations, fine-tunes from
`linkanjarad/mobilenet_v2_1.0_224-plant-disease-identification` (with
`ignore_mismatched_sizes=True` to support new classes), and saves the best
model, image processor, and `label_map.json` into `backend/model/fine_tuned/`.

CLI usage:
    python train_model.py --epochs 8 --batch-size 8 --lr 3e-4
"""

from __future__ import annotations

import argparse
import copy
import json
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

import torch
from PIL import Image
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from transformers import AutoModelForImageClassification, MobileNetV2ImageProcessor

BASE_DIR = Path(__file__).resolve().parent
TRAINING_DATA_DIR = BASE_DIR / "training_data"
OUTPUT_DIR = BASE_DIR / "model" / "fine_tuned"
BASE_MODEL_NAME = "linkanjarad/mobilenet_v2_1.0_224-plant-disease-identification"
BASE_MODEL_REVISION = "refs/pr/2"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def scan_training_data(data_dir: Path = TRAINING_DATA_DIR) -> tuple[list[str], list[tuple[Path, int]]]:
    """Scan class folders inside training_data/ and return sorted classes + (path, idx)."""
    if not data_dir.exists():
        return [], []

    class_dirs = sorted([p for p in data_dir.iterdir() if p.is_dir()])
    classes: list[str] = []
    samples: list[tuple[Path, int]] = []

    for cls_dir in class_dirs:
        files = sorted(
            [
                f
                for f in cls_dir.iterdir()
                if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS
            ]
        )
        if not files:
            continue
        cls_idx = len(classes)
        classes.append(cls_dir.name)
        for img_path in files:
            samples.append((img_path, cls_idx))

    return classes, samples


def split_train_val(
    classes: list[str],
    samples: list[tuple[Path, int]],
    val_ratio: float = 0.2,
    seed: int = 42,
) -> tuple[list[tuple[Path, int]], list[tuple[Path, int]]]:
    """Per-class 80/20 split; classes with 1 image stay in train."""
    rng = random.Random(seed)
    by_class: dict[int, list[tuple[Path, int]]] = {i: [] for i in range(len(classes))}
    for item in samples:
        by_class[item[1]].append(item)

    train_samples: list[tuple[Path, int]] = []
    val_samples: list[tuple[Path, int]] = []

    for cls_idx, items in by_class.items():
        rng.shuffle(items)
        if len(items) < 2:
            train_samples.extend(items)
            continue
        val_count = max(1, int(round(len(items) * val_ratio)))
        if val_count >= len(items):
            val_count = len(items) - 1
        val_samples.extend(items[:val_count])
        train_samples.extend(items[val_count:])

    return train_samples, val_samples


class LeafFolderDataset(Dataset):
    """Minimal PIL image dataset applying torchvision transforms."""

    def __init__(self, samples: list[tuple[Path, int]], transform: transforms.Compose):
        self.samples = samples
        self.transform = transform

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        img_path, label = self.samples[idx]
        with Image.open(img_path) as raw:
            rgb = raw.convert("RGB")
        return self.transform(rgb), label


def _load_processor() -> MobileNetV2ImageProcessor:
    try:
        return MobileNetV2ImageProcessor.from_pretrained(
            BASE_MODEL_NAME,
            revision=BASE_MODEL_REVISION,
        )
    except Exception:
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


def _evaluate(
    model: AutoModelForImageClassification,
    loader: DataLoader,
    device: torch.device,
) -> tuple[float, float]:
    """Return (avg_loss, accuracy_percent)."""
    model.eval()
    criterion = torch.nn.CrossEntropyLoss()
    total_loss = 0.0
    correct = 0
    total = 0

    with torch.no_grad():
        for pixel_values, labels in loader:
            pixel_values = pixel_values.to(device)
            labels = labels.to(device)
            logits = model(pixel_values=pixel_values).logits
            loss = criterion(logits, labels)
            total_loss += float(loss.item()) * labels.size(0)
            preds = torch.argmax(logits, dim=-1)
            correct += int((preds == labels).sum().item())
            total += int(labels.size(0))

    if total == 0:
        return 0.0, 0.0
    return total_loss / total, (correct / total) * 100.0


def train_fine_tuned_model(
    *,
    data_dir: Path = TRAINING_DATA_DIR,
    output_dir: Path = OUTPUT_DIR,
    epochs: int = 8,
    batch_size: int = 8,
    learning_rate: float = 3e-4,
    progress_callback: Callable[[dict[str, Any]], None] | None = None,
) -> dict[str, Any]:
    """Fine-tune MobileNetV2 on folders inside `backend/training_data/`."""
    classes, samples = scan_training_data(data_dir)
    if not classes or not samples:
        raise ValueError(
            f"No training images found in '{data_dir}'. "
            "Submit corrections via POST /api/feedback first."
        )

    train_samples, val_samples = split_train_val(classes, samples, val_ratio=0.2)
    id2label = {idx: name for idx, name in enumerate(classes)}
    label2id = {name: idx for idx, name in enumerate(classes)}

    processor = _load_processor()
    mean = list(getattr(processor, "image_mean", [0.5, 0.5, 0.5]))
    std = list(getattr(processor, "image_std", [0.5, 0.5, 0.5]))

    # Real-field augmentations requested for noisy outdoor robustness
    train_transform = transforms.Compose(
        [
            transforms.RandomResizedCrop(224, scale=(0.65, 1.0)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomVerticalFlip(),
            transforms.RandomRotation(20),
            transforms.ColorJitter(
                brightness=0.25,
                contrast=0.25,
                saturation=0.25,
                hue=0.05,
            ),
            transforms.ToTensor(),
            transforms.Normalize(mean=mean, std=std),
        ]
    )
    val_transform = transforms.Compose(
        [
            transforms.Resize(256),
            transforms.CenterCrop(224),
            transforms.ToTensor(),
            transforms.Normalize(mean=mean, std=std),
        ]
    )

    train_ds = LeafFolderDataset(train_samples, train_transform)
    train_loader = DataLoader(
        train_ds,
        batch_size=min(batch_size, max(1, len(train_ds))),
        shuffle=True,
        num_workers=0,
    )
    val_loader = None
    if val_samples:
        val_ds = LeafFolderDataset(val_samples, val_transform)
        val_loader = DataLoader(
            val_ds,
            batch_size=min(batch_size, max(1, len(val_ds))),
            shuffle=False,
            num_workers=0,
        )

    device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
    print(
        f"[train_model] Starting transfer learning on {device} | "
        f"classes={len(classes)} | total={len(samples)} "
        f"(train={len(train_samples)}, val={len(val_samples)}) | epochs={epochs}"
    )

    model = AutoModelForImageClassification.from_pretrained(
        BASE_MODEL_NAME,
        revision=BASE_MODEL_REVISION,
        use_safetensors=True,
        num_labels=len(classes),
        id2label=id2label,
        label2id=label2id,
        ignore_mismatched_sizes=True,
    )
    model.to(device)

    optimizer = AdamW(model.parameters(), lr=learning_rate, weight_decay=1e-2)
    scheduler = CosineAnnealingLR(optimizer, T_max=max(1, epochs))

    # Inverse-frequency class weights prevent dominant classes from drowning out
    # rare local crops/diseases submitted by the user.
    class_counts = [0] * len(classes)
    for _, cls_idx in train_samples:
        class_counts[cls_idx] += 1
    total_train = float(len(train_samples))
    weights = [
        total_train / (len(classes) * max(1, count))
        for count in class_counts
    ]
    class_weight_tensor = torch.tensor(weights, dtype=torch.float32, device=device)
    criterion = torch.nn.CrossEntropyLoss(weight=class_weight_tensor)

    # Two-stage transfer learning: freeze MobileNetV2 backbone on epoch 1 when
    # running >= 3 epochs so the newly initialized head stabilizes before full fine-tuning.
    use_head_warmup = epochs >= 3 and hasattr(model, "mobilenet_v2")
    if use_head_warmup:
        for param in model.mobilenet_v2.parameters():
            param.requires_grad = False
        print("[train_model] Epoch 1 warmup: MobileNetV2 backbone frozen (head-only).")

    best_score = -1.0
    best_val_acc: float | None = None
    best_train_acc = 0.0
    best_state = copy.deepcopy(model.state_dict())
    history: list[dict[str, Any]] = []

    for epoch in range(1, epochs + 1):
        if use_head_warmup and epoch == 2:
            for param in model.mobilenet_v2.parameters():
                param.requires_grad = True
            print("[train_model] Unfroze full MobileNetV2 backbone for fine-tuning.")

        model.train()
        running_loss = 0.0
        correct = 0
        total = 0

        for pixel_values, labels in train_loader:
            pixel_values = pixel_values.to(device)
            labels = labels.to(device)

            optimizer.zero_grad()
            logits = model(pixel_values=pixel_values).logits
            loss = criterion(logits, labels)
            loss.backward()
            optimizer.step()

            running_loss += float(loss.item()) * labels.size(0)
            preds = torch.argmax(logits, dim=-1)
            correct += int((preds == labels).sum().item())
            total += int(labels.size(0))

        scheduler.step()
        train_loss = running_loss / max(1, total)
        train_acc = (correct / max(1, total)) * 100.0

        val_loss = None
        val_acc = None
        if val_loader is not None:
            val_loss, val_acc = _evaluate(model, val_loader, device)
            score = val_acc
        else:
            score = train_acc

        is_best = score >= best_score
        if is_best:
            best_score = score
            best_val_acc = round(val_acc, 2) if val_acc is not None else None
            best_train_acc = round(train_acc, 2)
            best_state = copy.deepcopy(model.state_dict())

        lr_now = float(scheduler.get_last_lr()[0])
        epoch_record = {
            "epoch": epoch,
            "train_loss": round(train_loss, 4),
            "train_accuracy": round(train_acc, 2),
            "val_loss": round(val_loss, 4) if val_loss is not None else None,
            "val_accuracy": round(val_acc, 2) if val_acc is not None else None,
            "lr": round(lr_now, 7),
        }
        history.append(epoch_record)

        val_str = f"val_acc={val_acc:.2f}%" if val_acc is not None else "val_acc=N/A"
        print(
            f"[train_model] Epoch [{epoch}/{epochs}] "
            f"train_loss={train_loss:.4f} train_acc={train_acc:.2f}% "
            f"{val_str} lr={lr_now:.6f}"
        )

        if progress_callback is not None:
            progress_callback(
                {
                    "current_epoch": epoch,
                    "total_epochs": epochs,
                    "train_accuracy": epoch_record["train_accuracy"],
                    "val_accuracy": epoch_record["val_accuracy"],
                    "best_val_accuracy": best_val_acc,
                    "classes": classes,
                    "total_images": len(samples),
                    "history": list(history),
                    "message": f"Epoch {epoch}/{epochs} complete ({val_str}).",
                }
            )

    # Restore best checkpoint and save safely to backend/model/fine_tuned/
    model.load_state_dict(best_state)
    output_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(output_dir), safe_serialization=True)
    processor.save_pretrained(str(output_dir))

    summary = {
        "base_model": BASE_MODEL_NAME,
        "output_dir": str(output_dir),
        "classes": classes,
        "id2label": {str(k): v for k, v in id2label.items()},
        "label2id": label2id,
        "num_classes": len(classes),
        "total_images": len(samples),
        "train_images": len(train_samples),
        "val_images": len(val_samples),
        "epochs": epochs,
        "best_train_accuracy": best_train_acc,
        "best_val_accuracy": best_val_acc,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "history": history,
    }
    (output_dir / "label_map.json").write_text(
        json.dumps(summary, indent=2),
        encoding="utf-8",
    )
    print(f"[train_model] Saved best fine-tuned model to '{output_dir}'.")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fine-tune CropGuard AI MobileNetV2 on backend/training_data/."
    )
    parser.add_argument("--data-dir", type=Path, default=TRAINING_DATA_DIR)
    parser.add_argument("--output-dir", type=Path, default=OUTPUT_DIR)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--lr", type=float, default=3e-4)
    args = parser.parse_args()

    train_fine_tuned_model(
        data_dir=args.data_dir,
        output_dir=args.output_dir,
        epochs=args.epochs,
        batch_size=args.batch_size,
        learning_rate=args.lr,
    )


if __name__ == "__main__":
    main()
