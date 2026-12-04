"""DOM-free visual probes built on Pillow — works for both Playwright and Computer Use."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from PIL import Image, ImageChops, ImageDraw


def _relative_luminance(rgb: tuple[int, int, int]) -> float:
    """Compute WCAG 2.1 relative luminance for an sRGB triple."""
    channels = []
    for c in rgb:
        s = c / 255.0
        channels.append(s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def _rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}"


def compute_frame_diff(
    before_path: str | Path,
    after_path: str | Path,
    out_diff_path: str | Path | None = None,
    pixel_threshold: int = 18,
) -> dict[str, Any]:
    """Compare before/after screenshots to detect visual feedback or UI freezes."""
    with Image.open(before_path) as b_raw:
        before = b_raw.convert("RGB")
    with Image.open(after_path) as a_raw:
        after = a_raw.convert("RGB")

    resized_after = False
    if before.size != after.size:
        after = after.resize(before.size, Image.Resampling.BILINEAR)
        resized_after = True

    diff = ImageChops.difference(before, after)
    # Convert to grayscale max-channel intensity via luminance approximation
    gray = diff.convert("L")
    w, h = gray.size
    total_pixels = max(w * h, 1)

    mask = gray.point(lambda p: 255 if p >= pixel_threshold else 0)
    hist = mask.histogram()
    changed_pixels = hist[255]
    changed_ratio = changed_pixels / total_pixels

    gray_hist = gray.histogram()
    mean_delta = sum(i * count for i, count in enumerate(gray_hist)) / total_pixels

    bbox = mask.getbbox()  # (left, top, right, bottom) or None
    changed_bbox = (
        {"x": bbox[0], "y": bbox[1], "w": bbox[2] - bbox[0], "h": bbox[3] - bbox[1]}
        if bbox
        else None
    )

    saved_diff: str | None = None
    if out_diff_path:
        out_p = Path(out_diff_path)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        overlay = after.copy()
        red_layer = Image.new("RGB", after.size, (255, 59, 48))
        blended = Image.blend(overlay, red_layer, 0.55)
        overlay.paste(blended, mask=mask)
        if bbox:
            draw = ImageDraw.Draw(overlay)
            draw.rectangle(bbox, outline=(255, 59, 48), width=3)
        overlay.save(out_p)
        saved_diff = str(out_p)

    return {
        "image_size": {"w": w, "h": h},
        "resized_after_to_match": resized_after,
        "changed_pixels": changed_pixels,
        "total_pixels": total_pixels,
        "changed_ratio": round(changed_ratio, 6),
        "changed_percent": round(changed_ratio * 100, 3),
        "mean_channel_delta": round(mean_delta, 3),
        "changed_bbox": changed_bbox,
        "likely_frozen": changed_ratio < 0.0015,
        "diff_image": saved_diff,
    }


def measure_region_contrast(
    image_path: str | Path,
    box: tuple[int, int, int, int],
) -> dict[str, Any]:
    """Estimate foreground vs background WCAG 2.1 contrast ratio inside (x, y, w, h)."""
    with Image.open(image_path) as raw_img:
        img = raw_img.convert("RGB")
    x, y, w, h = box
    x1 = max(0, min(x, img.width - 1))
    y1 = max(0, min(y, img.height - 1))
    x2 = max(x1 + 1, min(x + w, img.width))
    y2 = max(y1 + 1, min(y + h, img.height))

    crop = img.crop((x1, y1, x2, y2))
    # Downsample huge boxes for fast deterministic sampling
    if crop.width * crop.height > 40000:
        crop.thumbnail((200, 200), Image.Resampling.BILINEAR)

    if hasattr(crop, "get_flattened_data"):
        pixels = list(crop.get_flattened_data())
    else:
        pixels = list(crop.getdata())
    if not pixels:
        raise ValueError("Selected crop box contains no pixels.")

    # Separate pixels into bright and dark extremes using luminance percentiles
    # (1D 2-cluster split around luminance midpoint of 5th and 95th percentiles)
    lum_pixels = sorted((_relative_luminance(p), p) for p in pixels)
    n = len(lum_pixels)
    low_sample = lum_pixels[max(0, int(n * 0.03)) : max(1, int(n * 0.12))]
    high_sample = lum_pixels[min(n - 1, int(n * 0.88)) : max(1, int(n * 0.97))]

    def _avg_rgb(sample: list[tuple[float, tuple[int, int, int]]]) -> tuple[int, int, int]:
        k = max(len(sample), 1)
        return (
            round(sum(p[1][0] for p in sample) / k),
            round(sum(p[1][1] for p in sample) / k),
            round(sum(p[1][2] for p in sample) / k),
        )

    dark_rgb = _avg_rgb(low_sample)
    light_rgb = _avg_rgb(high_sample)
    l_dark = _relative_luminance(dark_rgb)
    l_light = _relative_luminance(light_rgb)
    l1, l2 = max(l_dark, l_light), min(l_dark, l_light)
    ratio = (l1 + 0.05) / (l2 + 0.05)

    return {
        "box": {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1},
        "dark_sample_hex": _rgb_to_hex(dark_rgb),
        "light_sample_hex": _rgb_to_hex(light_rgb),
        "contrast_ratio": round(ratio, 2),
        "passes_wcag_aa_normal": ratio >= 4.5,
        "passes_wcag_aa_large": ratio >= 3.0,
        "passes_wcag_aaa": ratio >= 7.0,
        "verdict": (
            "PASS_AAA"
            if ratio >= 7.0
            else "PASS_AA"
            if ratio >= 4.5
            else "AA_LARGE_ONLY"
            if ratio >= 3.0
            else "FAIL_LOW_CONTRAST"
        ),
    }


def crop_and_annotate(
    image_path: str | Path,
    box: tuple[int, int, int, int],
    out_path: str | Path,
    scale: int = 2,
    highlight_full_out: str | Path | None = None,
    label: str | None = None,
) -> dict[str, Any]:
    """Crop and upscale a detail region for close inspection, plus optional full-frame callout."""
    img = Image.open(image_path).convert("RGB")
    x, y, w, h = box
    x1 = max(0, min(x, img.width - 1))
    y1 = max(0, min(y, img.height - 1))
    x2 = max(x1 + 1, min(x + w, img.width))
    y2 = max(y1 + 1, min(y + h, img.height))

    crop = img.crop((x1, y1, x2, y2))
    if scale > 1:
        crop = crop.resize((crop.width * scale, crop.height * scale), Image.Resampling.NEAREST)

    out_p = Path(out_path)
    out_p.parent.mkdir(parents=True, exist_ok=True)
    crop.save(out_p)

    highlight_saved: str | None = None
    if highlight_full_out:
        hl = img.copy()
        draw = ImageDraw.Draw(hl)
        draw.rectangle((x1, y1, x2, y2), outline=(255, 59, 48), width=4)
        if label:
            tag_y = max(0, y1 - 24)
            tag_w = max(80, len(label) * 8 + 16)
            draw.rectangle((x1, tag_y, min(hl.width, x1 + tag_w), tag_y + 22), fill=(255, 59, 48))
            draw.text((x1 + 6, tag_y + 4), label, fill=(255, 255, 255))
        hl_p = Path(highlight_full_out)
        hl_p.parent.mkdir(parents=True, exist_ok=True)
        hl.save(hl_p)
        highlight_saved = str(hl_p)

    return {
        "box": {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1},
        "scale": scale,
        "crop_image": str(out_p),
        "highlight_image": highlight_saved,
    }
