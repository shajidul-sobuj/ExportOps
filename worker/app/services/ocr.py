"""OCR adapters (Tesseract eng+ben, OCR.space, combined) ported from reference/bakeoff_runner.py."""

from __future__ import annotations

import io
import os
from typing import Any

import requests
from PIL import Image, ImageFilter, ImageOps

from app.config import Settings
from app.services.render import RenderedPage


def ocr_space(pages: list[RenderedPage], api_key: str, language: str = "eng") -> list[dict[str, Any]]:
    """Run OCR.space Engine 2 (Latin-only) on rendered page JPEGs."""
    if not api_key:
        raise RuntimeError("OCR_SPACE_API_KEY is required when OCR_MODE uses ocrspace.")

    results: list[dict[str, Any]] = []
    engine = os.environ.get("OCR_SPACE_ENGINE", "2")
    for page in pages:
        resp = requests.post(
            "https://api.ocr.space/parse/image",
            headers={"apikey": api_key},
            files={"file": (f"page-{page.page_num}.jpg", page.jpeg_bytes, "image/jpeg")},
            data={
                "language": language,
                "isOverlayRequired": "true",
                "OCREngine": engine,
                "scale": "true",
                "detectOrientation": "true",
            },
            timeout=120,
        )
        resp.raise_for_status()
        payload = resp.json()
        if payload.get("IsErroredOnProcessing"):
            raise RuntimeError(f"OCR.space error: {payload.get('ErrorMessage')}")
        parsed = (payload.get("ParsedResults") or [{}])[0]
        words: list[dict[str, Any]] = []
        for line in (parsed.get("TextOverlay") or {}).get("Lines", []):
            for w in line.get("Words", []):
                text = (w.get("WordText") or "").strip()
                if text:
                    words.append(
                        {
                            "text": text,
                            "left": w.get("Left", 0),
                            "top": w.get("Top", 0),
                            "width": w.get("Width", 0),
                            "height": w.get("Height", 0),
                        }
                    )
        results.append(
            {
                "text": parsed.get("ParsedText", ""),
                "words": words,
                "width": page.width,
                "height": page.height,
            }
        )
    return results


def _preprocess_for_tesseract(img: Image.Image) -> tuple[Image.Image, float]:
    """Enhance phone/WhatsApp scans for Tesseract while preserving coordinate mapping."""
    gray = ImageOps.grayscale(img)
    enhanced = ImageOps.autocontrast(gray, cutoff=1)
    enhanced = enhanced.filter(ImageFilter.SHARPEN)

    scale = 1.0
    if 0 < enhanced.width < 1400:
        scale = min(2.0, 1600.0 / float(enhanced.width))
        new_w = max(1, int(round(enhanced.width * scale)))
        new_h = max(1, int(round(enhanced.height * scale)))
        enhanced = enhanced.resize((new_w, new_h), Image.Resampling.LANCZOS)
    return enhanced, scale


def _extract_words_and_text(
    data: dict[str, list[Any]],
    scale: float,
) -> tuple[str, list[dict[str, Any]]]:
    """Build line-preserving UTF-8 text and rescaled word boxes from a single Tesseract pass."""
    words: list[dict[str, Any]] = []
    lines: dict[tuple[int, int, int], list[str]] = {}
    line_order: list[tuple[int, int, int]] = []

    n = len(data.get("text") or [])
    blocks = data.get("block_num") or [0] * n
    pars = data.get("par_num") or [0] * n
    line_nums = data.get("line_num") or [0] * n

    inv = 1.0 / scale if scale > 0 else 1.0
    for i in range(n):
        token = (data["text"][i] or "").strip()
        if not token:
            continue
        words.append(
            {
                "text": token,
                "left": int(round(int(data["left"][i]) * inv)),
                "top": int(round(int(data["top"][i]) * inv)),
                "width": int(round(int(data["width"][i]) * inv)),
                "height": int(round(int(data["height"][i]) * inv)),
                "conf": data["conf"][i],
            }
        )
        key = (int(blocks[i]), int(pars[i]), int(line_nums[i]))
        if key not in lines:
            lines[key] = []
            line_order.append(key)
        lines[key].append(token)

    text_lines = [" ".join(lines[key]) for key in line_order]
    return "\n".join(text_lines), words


def ocr_tesseract(pages: list[RenderedPage], language: str = "eng+ben") -> list[dict[str, Any]]:
    """Run single-pass Tesseract OCR (English + Bengali) with phone-scan preprocessing."""
    import pytesseract

    results: list[dict[str, Any]] = []
    for page in pages:
        raw_img = Image.open(io.BytesIO(page.jpeg_bytes))
        proc_img, scale = _preprocess_for_tesseract(raw_img)

        data = pytesseract.image_to_data(
            proc_img,
            lang=language,
            config="--oem 1 --psm 3",
            output_type=pytesseract.Output.DICT,
        )
        text, words = _extract_words_and_text(data, scale)

        # Fallback to uniform text-block segmentation (--psm 6) on sparse/skewed photos
        if not words:
            data_fallback = pytesseract.image_to_data(
                proc_img,
                lang=language,
                config="--oem 1 --psm 6",
                output_type=pytesseract.Output.DICT,
            )
            text, words = _extract_words_and_text(data_fallback, scale)

        results.append(
            {
                "text": text,
                "words": words,
                "width": page.width,
                "height": page.height,
            }
        )
    return results


def ocr_combined(pages: list[RenderedPage], api_key: str, tess_lang: str = "eng+ben") -> list[dict[str, Any]]:
    """Combine OCR.space English + Tesseract English/Bengali with labelled blocks."""
    space_pages = ocr_space(pages, api_key=api_key, language="eng")
    tess_pages = ocr_tesseract(pages, language=tess_lang)
    combined: list[dict[str, Any]] = []
    for pa, pb in zip(space_pages, tess_pages):
        text = (
            f"[OCR A: OCR.space, English]\n{pa['text']}\n\n"
            f"[OCR B: Tesseract, English+Bengali]\n{pb['text']}"
        )
        # Prefer Tesseract words when Bengali may be present, fall back to OCR.space words
        words = pb["words"] or pa["words"]
        combined.append(
            {
                "text": text,
                "words": words,
                "width": pa["width"],
                "height": pa["height"],
            }
        )
    return combined


def run_ocr(pages: list[RenderedPage], settings: Settings) -> tuple[str | None, list[dict[str, Any]]]:
    """Execute configured OCR engine if required by pipeline & settings."""
    if settings.extraction_pipeline == "P1":
        if not settings.ocr_for_boxes or settings.ocr_mode == "none":
            return None, []
        return "tesseract", ocr_tesseract(pages, language=settings.tess_lang)

    if settings.ocr_mode == "tesseract":
        return "tesseract", ocr_tesseract(pages, language=settings.tess_lang)
    if settings.ocr_mode == "ocrspace":
        return "ocrspace", ocr_space(pages, api_key=settings.ocr_space_api_key, language="eng")
    if settings.ocr_mode == "combined":
        return "combined", ocr_combined(
            pages, api_key=settings.ocr_space_api_key, tess_lang=settings.tess_lang
        )
    return None, []


def format_ocr_text(ocr_pages: list[dict[str, Any]]) -> str:
    return "\n\n".join(
        f"--- page {idx} ---\n{page.get('text', '')}"
        for idx, page in enumerate(ocr_pages, start=1)
    )
