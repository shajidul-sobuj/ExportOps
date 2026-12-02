"""OCR adapters (Tesseract eng+ben, OCR.space, combined) ported from reference/bakeoff_runner.py."""

from __future__ import annotations

import io
import os
from typing import Any

import requests
from PIL import Image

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


def ocr_tesseract(pages: list[RenderedPage], language: str = "eng+ben") -> list[dict[str, Any]]:
    """Run Tesseract OCR (English + Bengali) and capture word bounding boxes."""
    import pytesseract

    results: list[dict[str, Any]] = []
    for page in pages:
        img = Image.open(io.BytesIO(page.jpeg_bytes))
        text = pytesseract.image_to_string(img, lang=language)
        data = pytesseract.image_to_data(img, lang=language, output_type=pytesseract.Output.DICT)
        words: list[dict[str, Any]] = []
        for i in range(len(data["text"])):
            token = (data["text"][i] or "").strip()
            if token:
                words.append(
                    {
                        "text": token,
                        "left": int(data["left"][i]),
                        "top": int(data["top"][i]),
                        "width": int(data["width"][i]),
                        "height": int(data["height"][i]),
                        "conf": data["conf"][i],
                    }
                )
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
