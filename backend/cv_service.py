"""Visual Lesion & Severity Analyzer using OpenCV in HSV color space."""

from __future__ import annotations

import base64
from typing import Any

import cv2
import numpy as np
from PIL import Image

MAX_IMAGE_DIMENSION = 1024
VALIDATION_MAX_DIMENSION = 512


def _compute_plant_masks(hsv: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Compute HSV masks for green, yellow/chlorotic, brown/rust, and combined foliage."""
    green_mask = cv2.inRange(
        hsv,
        np.array([30, 28, 25], dtype=np.uint8),
        np.array([92, 255, 255], dtype=np.uint8),
    )
    yellow_mask = cv2.inRange(
        hsv,
        np.array([15, 40, 45], dtype=np.uint8),
        np.array([32, 255, 255], dtype=np.uint8),
    )
    brown_low_mask = cv2.inRange(
        hsv,
        np.array([0, 40, 25], dtype=np.uint8),
        np.array([16, 255, 220], dtype=np.uint8),
    )
    brown_high_mask = cv2.inRange(
        hsv,
        np.array([165, 40, 25], dtype=np.uint8),
        np.array([179, 255, 220], dtype=np.uint8),
    )
    brown_mask = cv2.bitwise_or(brown_low_mask, brown_high_mask)
    plant_mask = cv2.bitwise_or(green_mask, cv2.bitwise_or(yellow_mask, brown_mask))
    return green_mask, yellow_mask, brown_mask, plant_mask


def validate_leaf_image(image: Image.Image) -> dict[str, Any]:
    """Reject text pages, UI screenshots, blank frames, and non-plant pictures.

    Uses multi-signal OpenCV checks (foliage hue ratios, largest contiguous leaf
    component, achromatic glyph/text-line detection, and straight UI edge ratio)
    so closed-set PlantVillage classifiers do not hallucinate crop diseases on
    non-crop images.
    """
    rgb_array = np.array(image.convert("RGB"))
    bgr = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    height, width = bgr.shape[:2]

    if height < 32 or width < 32:
        return {
            "is_valid": False,
            "reason": "The uploaded image is too small to analyze.",
            "metrics": {"width": width, "height": height},
        }

    max_dim = max(height, width)
    if max_dim > VALIDATION_MAX_DIMENSION:
        scale = VALIDATION_MAX_DIMENSION / float(max_dim)
        bgr = cv2.resize(
            bgr,
            (max(1, int(round(width * scale))), max(1, int(round(height * scale)))),
            interpolation=cv2.INTER_AREA,
        )

    h, w = bgr.shape[:2]
    total_pixels = float(h * w)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]
    gray_std = float(np.std(gray))
    color_std = max(float(np.std(bgr[:, :, 0])), float(np.std(bgr[:, :, 1])), float(np.std(bgr[:, :, 2])))

    if gray_std < 12.0 and color_std < 14.0:
        return {
            "is_valid": False,
            "reason": "The image appears blank or nearly solid-colored.",
            "metrics": {"gray_std": round(gray_std, 2), "color_std": round(color_std, 2)},
        }

    green_mask, yellow_mask, brown_mask, raw_plant_mask = _compute_plant_masks(hsv)
    kernel_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    clean_plant_mask = cv2.morphologyEx(raw_plant_mask, cv2.MORPH_OPEN, kernel_open)
    clean_green_mask = cv2.morphologyEx(green_mask, cv2.MORPH_OPEN, kernel_open)

    green_ratio = float(cv2.countNonZero(clean_green_mask)) / total_pixels
    yellow_ratio = float(cv2.countNonZero(yellow_mask)) / total_pixels
    brown_ratio = float(cv2.countNonZero(brown_mask)) / total_pixels
    yellow_brown_ratio = yellow_ratio + brown_ratio
    total_plant_ratio = float(cv2.countNonZero(clean_plant_mask)) / total_pixels

    # Include very dark UI backgrounds (e.g., #080c12) where OpenCV HSV saturation reads artificially high.
    achromatic_bool = (sat < 28) | (val < 36)
    achromatic_mask = achromatic_bool.astype(np.uint8) * 255
    achromatic_ratio = float(np.mean(achromatic_bool))
    extreme_bw_ratio = float(np.mean(((val > 235) & (sat < 18)) | (val < 32)))

    cool_non_plant_mask = cv2.inRange(
        hsv,
        np.array([94, 55, 30], dtype=np.uint8),
        np.array([162, 255, 255], dtype=np.uint8),
    )
    cool_non_plant_ratio = float(cv2.countNonZero(cool_non_plant_mask)) / total_pixels

    # Contiguous organic leaf region check (filters out scattered green UI icons/buttons)
    plant_contours, _ = cv2.findContours(
        clean_plant_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    largest_plant_contour_ratio = (
        max((cv2.contourArea(c) for c in plant_contours), default=0.0) / total_pixels
    )

    # Edge & text/UI screenshot detection
    edges = cv2.Canny(gray, 80, 180)
    total_edges = max(1, int(cv2.countNonZero(edges)))

    # Restrict non-plant edges to low-saturation neutral areas outside foliage
    # so soil texture or distant natural greenery is not mistaken for printed text.
    dilated_plant = cv2.dilate(
        clean_plant_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    )
    dilated_achromatic = cv2.dilate(
        achromatic_mask, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    )
    non_plant_neutral_edges = cv2.bitwise_and(
        edges, cv2.bitwise_and(cv2.bitwise_not(dilated_plant), dilated_achromatic)
    )
    neutral_edge_share = float(cv2.countNonZero(non_plant_neutral_edges)) / float(total_edges)

    # Count small character-sized glyph contours in neutral non-plant areas
    glyph_contours, _ = cv2.findContours(
        non_plant_neutral_edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    small_glyph_count = 0
    for cnt in glyph_contours:
        area = cv2.contourArea(cnt)
        if 3.0 <= area <= 450.0:
            _, _, bw, bh = cv2.boundingRect(cnt)
            if 2 <= bw <= 46 and 4 <= bh <= 40:
                small_glyph_count += 1

    # Horizontal text-line band transitions (alternating rows of glyphs and blank gutters)
    row_edge_counts = np.count_nonzero(non_plant_neutral_edges, axis=1)
    row_threshold = max(4, int(w * 0.012))
    active_rows = (row_edge_counts >= row_threshold).astype(np.int8)
    line_transitions = int(np.sum(np.abs(np.diff(active_rows))))

    # Axis-aligned straight edge ratio (cards, borders, text stems vs curved leaf edges)
    grad_x = np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3))
    grad_y = np.abs(cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3))
    mag = np.sqrt(grad_x * grad_x + grad_y * grad_y)
    strong_grad = mag > 40.0
    strong_grad_count = int(np.count_nonzero(strong_grad))
    if strong_grad_count > 0:
        axis_aligned = strong_grad & ((grad_x > 3.0 * (grad_y + 1e-3)) | (grad_y > 3.0 * (grad_x + 1e-3)))
        axis_aligned_ratio = float(np.count_nonzero(axis_aligned)) / float(strong_grad_count)
    else:
        axis_aligned_ratio = 0.0

    # Pure high-contrast dark/light page screenshot (e.g., white paper or dark IDE)
    neutral_edge_density = float(cv2.countNonZero(non_plant_neutral_edges)) / total_pixels

    metrics = {
        "green_ratio": round(green_ratio, 3),
        "yellow_brown_ratio": round(yellow_brown_ratio, 3),
        "total_plant_ratio": round(total_plant_ratio, 3),
        "largest_plant_contour_ratio": round(largest_plant_contour_ratio, 3),
        "achromatic_ratio": round(achromatic_ratio, 3),
        "extreme_bw_ratio": round(extreme_bw_ratio, 3),
        "cool_non_plant_ratio": round(cool_non_plant_ratio, 3),
        "neutral_edge_share": round(neutral_edge_share, 3),
        "small_glyph_count": small_glyph_count,
        "line_transitions": line_transitions,
        "axis_aligned_ratio": round(axis_aligned_ratio, 3),
        "neutral_edge_density": round(neutral_edge_density, 4),
    }

    # Rule 1: Text page / document / UI screenshot signatures
    if small_glyph_count >= 45 and neutral_edge_share >= 0.40:
        return {
            "is_valid": False,
            "reason": "This looks like a text page, document, or screenshot rather than a crop leaf.",
            "metrics": metrics,
        }
    if line_transitions >= 10 and small_glyph_count >= 20 and green_ratio < 0.25:
        return {
            "is_valid": False,
            "reason": "Detected horizontal text lines or interface layout instead of a crop leaf.",
            "metrics": metrics,
        }
    if extreme_bw_ratio >= 0.65 and green_ratio < 0.25:
        return {
            "is_valid": False,
            "reason": "The image is mostly a blank/solid white or black screen (likely a screenshot or document).",
            "metrics": metrics,
        }
    if axis_aligned_ratio >= 0.62 and neutral_edge_share >= 0.35 and green_ratio < 0.35:
        return {
            "is_valid": False,
            "reason": "Detected straight UI borders or text strokes instead of organic crop foliage.",
            "metrics": metrics,
        }
    if neutral_edge_density >= 0.015 and achromatic_ratio >= 0.72 and green_ratio < 0.20:
        return {
            "is_valid": False,
            "reason": "Detected dense monochrome text/graphics instead of a crop leaf photo.",
            "metrics": metrics,
        }

    # Rule 2: Non-plant blue/cyan/purple dominance (sky, water, dark neon UI)
    if cool_non_plant_ratio >= 0.25 and green_ratio < 0.15:
        return {
            "is_valid": False,
            "reason": "The image is dominated by non-plant blue/cyan/purple tones rather than leaf tissue.",
            "metrics": metrics,
        }

    # Rule 3: Very monochrome / neutral non-leaf scene
    if achromatic_ratio >= 0.85 and green_ratio < 0.12:
        return {
            "is_valid": False,
            "reason": "No clear crop leaf colors were detected in this image.",
            "metrics": metrics,
        }

    # Rule 4: Require meaningful organic plant foliage (green, or heavily blighted yellow/brown with some green)
    has_sufficient_foliage = (green_ratio >= 0.05) or (
        yellow_brown_ratio >= 0.22 and green_ratio >= 0.02 and largest_plant_contour_ratio >= 0.12
    )
    if not has_sufficient_foliage or total_plant_ratio < 0.10:
        return {
            "is_valid": False,
            "reason": "No crop leaf foliage detected. Please upload a clear close-up picture of a plant leaf.",
            "metrics": metrics,
        }

    # Rule 5: Foliage must form a coherent contiguous leaf area (not tiny scattered icons)
    if largest_plant_contour_ratio < 0.06:
        return {
            "is_valid": False,
            "reason": "Only tiny scattered colored regions were found — please frame a single crop leaf clearly.",
            "metrics": metrics,
        }

    return {"is_valid": True, "reason": "Valid crop leaf image.", "metrics": metrics}


def _resize_for_analysis(image_bgr: np.ndarray) -> np.ndarray:
    """Downscale oversized images while preserving aspect ratio."""
    height, width = image_bgr.shape[:2]
    max_dim = max(height, width)
    if max_dim <= MAX_IMAGE_DIMENSION:
        return image_bgr

    scale = MAX_IMAGE_DIMENSION / float(max_dim)
    new_size = (max(1, int(round(width * scale))), max(1, int(round(height * scale))))
    return cv2.resize(image_bgr, new_size, interpolation=cv2.INTER_AREA)


def _compute_severity(affected_area_percent: float, is_healthy: bool) -> str:
    """Map affected leaf percentage to discrete severity levels."""
    if is_healthy:
        return "None"
    if affected_area_percent < 15.0:
        return "Low"
    if affected_area_percent <= 40.0:
        return "Medium"
    return "High"


def _encode_png_base64(image_bgr: np.ndarray) -> str:
    """Encode an OpenCV BGR image as a raw Base64 PNG string."""
    success, buffer = cv2.imencode(".png", image_bgr)
    if not success:
        raise RuntimeError("Failed to encode annotated image as PNG.")
    return base64.b64encode(buffer.tobytes()).decode("utf-8")


def analyze_leaf(image: Image.Image, is_healthy: bool = False) -> dict[str, Any]:
    """Segment healthy green vs. diseased yellow/brown/dark leaf tissue.

    Returns affected area percentage, healthy area percentage, severity tier,
    detected lesion contour count, and a Base64-encoded annotated PNG image.
    """
    rgb_array = np.array(image.convert("RGB"))
    bgr = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    bgr = _resize_for_analysis(bgr)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)

    height, width = bgr.shape[:2]
    image_area = height * width

    # Healthy green leaf tissue (HSV ranges for OpenCV: H 0-179, S 0-255, V 0-255)
    healthy_mask = cv2.inRange(
        hsv,
        np.array([33, 35, 30], dtype=np.uint8),
        np.array([88, 255, 255], dtype=np.uint8),
    )

    # Yellow / chlorotic diseased tissue
    yellow_mask = cv2.inRange(
        hsv,
        np.array([15, 40, 45], dtype=np.uint8),
        np.array([32, 255, 255], dtype=np.uint8),
    )

    # Brown / rust / reddish-orange diseased tissue (low and wrapped high hue)
    brown_low_mask = cv2.inRange(
        hsv,
        np.array([0, 35, 25], dtype=np.uint8),
        np.array([16, 255, 220], dtype=np.uint8),
    )
    brown_high_mask = cv2.inRange(
        hsv,
        np.array([165, 35, 25], dtype=np.uint8),
        np.array([179, 255, 220], dtype=np.uint8),
    )
    brown_mask = cv2.bitwise_or(brown_low_mask, brown_high_mask)

    chromatic_diseased_mask = cv2.bitwise_or(yellow_mask, brown_mask)
    raw_leaf_mask = cv2.bitwise_or(healthy_mask, chromatic_diseased_mask)

    # Morphological cleanup to remove isolated noise pixels
    kernel_small = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    kernel_medium = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))

    raw_leaf_mask = cv2.morphologyEx(raw_leaf_mask, cv2.MORPH_OPEN, kernel_small)
    raw_leaf_mask = cv2.morphologyEx(raw_leaf_mask, cv2.MORPH_CLOSE, kernel_medium)

    # Reconstruct filled leaf silhouette so dark necrotic spots inside the leaf
    # are included without counting dark/neutral background pixels.
    leaf_contours, _ = cv2.findContours(
        raw_leaf_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    min_leaf_contour_area = max(30.0, image_area * 0.002)
    valid_leaf_contours = [
        cnt for cnt in leaf_contours if cv2.contourArea(cnt) >= min_leaf_contour_area
    ]

    leaf_region_mask = np.zeros((height, width), dtype=np.uint8)
    if valid_leaf_contours:
        cv2.drawContours(leaf_region_mask, valid_leaf_contours, -1, 255, thickness=cv2.FILLED)
    else:
        leaf_region_mask = raw_leaf_mask.copy()

    # Dark necrotic spots strictly inside the reconstructed leaf region
    dark_mask = cv2.inRange(
        hsv,
        np.array([0, 0, 0], dtype=np.uint8),
        np.array([179, 255, 50], dtype=np.uint8),
    )
    dark_spot_mask = cv2.bitwise_and(dark_mask, leaf_region_mask)
    dark_spot_mask = cv2.bitwise_and(dark_spot_mask, cv2.bitwise_not(healthy_mask))

    # Combine diseased masks restricted to leaf area (and avoid counting green pixels)
    diseased_mask = cv2.bitwise_or(chromatic_diseased_mask, dark_spot_mask)
    diseased_mask = cv2.bitwise_and(diseased_mask, leaf_region_mask)
    diseased_mask = cv2.bitwise_and(diseased_mask, cv2.bitwise_not(healthy_mask))
    diseased_mask = cv2.morphologyEx(diseased_mask, cv2.MORPH_OPEN, kernel_small)
    diseased_mask = cv2.morphologyEx(diseased_mask, cv2.MORPH_CLOSE, kernel_small)

    # Effective masks used for area calculation
    effective_healthy_mask = cv2.bitwise_and(healthy_mask, leaf_region_mask)
    healthy_pixels = int(cv2.countNonZero(effective_healthy_mask))
    diseased_pixels = int(cv2.countNonZero(diseased_mask))
    classified_leaf_pixels = healthy_pixels + diseased_pixels

    if classified_leaf_pixels == 0:
        affected_area_percent = 0.0
        healthy_area_percent = 0.0
    else:
        affected_area_percent = round(
            min(100.0, (diseased_pixels / float(classified_leaf_pixels)) * 100.0), 2
        )
        healthy_area_percent = round(max(0.0, 100.0 - affected_area_percent), 2)

    severity = _compute_severity(affected_area_percent, is_healthy=is_healthy)

    # Annotate image with segmented contours and translucent highlights
    annotated = bgr.copy()
    thickness = max(1, int(round(max(height, width) / 260.0)))

    # Draw subtle green boundary around detected leaf silhouette
    if valid_leaf_contours:
        cv2.drawContours(annotated, valid_leaf_contours, -1, (60, 190, 75), thickness=max(1, thickness - 1))

    lesion_count = 0
    if not is_healthy and diseased_pixels > 0:
        lesion_contours, _ = cv2.findContours(
            diseased_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        min_lesion_area = max(15.0, image_area * 0.0005)
        significant_lesions = [
            cnt for cnt in lesion_contours if cv2.contourArea(cnt) >= min_lesion_area
        ]
        lesion_count = len(significant_lesions)

        if significant_lesions:
            # Color-code overlay by severity: amber (Low), orange (Medium), red (High)
            if severity == "High":
                fill_color = (40, 40, 235)
                outline_color = (0, 0, 255)
            elif severity == "Medium":
                fill_color = (20, 130, 250)
                outline_color = (0, 165, 255)
            else:
                fill_color = (0, 200, 250)
                outline_color = (0, 230, 255)

            highlight_mask = np.zeros((height, width), dtype=np.uint8)
            cv2.drawContours(highlight_mask, significant_lesions, -1, 255, thickness=cv2.FILLED)

            overlay = annotated.copy()
            overlay[highlight_mask > 0] = fill_color
            cv2.addWeighted(overlay, 0.35, annotated, 0.65, 0, annotated)

            cv2.drawContours(annotated, significant_lesions, -1, outline_color, thickness=thickness)

    return {
        "affected_area_percent": affected_area_percent,
        "healthy_area_percent": healthy_area_percent,
        "severity": severity,
        "lesion_count": lesion_count,
        "annotated_image_base64": _encode_png_base64(annotated),
    }
