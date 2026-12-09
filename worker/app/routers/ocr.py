"""Standalone Tesseract OCR REST endpoint (English + Bengali 'ben') per tesseractocr.org/api/."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.deps import verify_worker_secret
from app.services.ocr import format_ocr_text, ocr_tesseract
from app.services.render import DocumentValidationError, render_document_pages

router = APIRouter(prefix="/v1", tags=["ocr"])

MAX_OCR_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_LANGS = {"eng", "ben", "eng+ben", "ben+eng"}


@router.post("/ocr", dependencies=[Depends(verify_worker_secret)])
async def read_document_ocr(
    file: Annotated[UploadFile, File(...)],
    lang: Annotated[str, Form()] = "eng+ben",
) -> dict[str, Any]:
    """Read UTF-8 text (English + Bengali 'ben') and word bounding boxes from an image or PDF."""
    cleaned_lang = (lang or "eng+ben").strip().lower()
    if cleaned_lang not in ALLOWED_LANGS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported language {cleaned_lang!r}. Allowed: {', '.join(sorted(ALLOWED_LANGS))}.",
        )

    raw = await file.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw) > MAX_OCR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 10 MB OCR limit.",
        )

    try:
        _, pages = await run_in_threadpool(render_document_pages, raw, file.content_type or None)
    except DocumentValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    try:
        ocr_pages = await run_in_threadpool(ocr_tesseract, pages, cleaned_lang)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Tesseract OCR unavailable for lang={cleaned_lang}: {type(exc).__name__}",
        ) from exc

    full_text = format_ocr_text(ocr_pages) if len(ocr_pages) > 1 else (ocr_pages[0].get("text", "") if ocr_pages else "")

    return {
        "ok": True,
        "engine": "tesseract",
        "language": cleaned_lang,
        "page_count": len(ocr_pages),
        "text": full_text.strip(),
        "pages": [
            {
                "page": idx,
                "text": str(p.get("text", "")).strip(),
                "word_count": len(p.get("words") or []),
                "width": p.get("width", 0),
                "height": p.get("height", 0),
                "words": p.get("words") or [],
            }
            for idx, p in enumerate(ocr_pages, start=1)
        ],
    }
