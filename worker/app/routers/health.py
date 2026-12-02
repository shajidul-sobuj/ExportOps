"""Health endpoint and Tesseract language inspection."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.config import Settings
from app.deps import get_settings

router = APIRouter()


def get_tesseract_langs() -> list[str]:
    """Return installed Tesseract language codes, or [] if Tesseract is unavailable."""
    try:
        import pytesseract

        langs = pytesseract.get_languages(config="")
        return sorted(str(lang) for lang in langs)
    except Exception:
        return []


@router.get("/health")
def health(settings: Settings = Depends(get_settings)) -> dict[str, object]:
    langs = get_tesseract_langs()
    return {
        "ok": True,
        "version": settings.version,
        "pipeline": settings.extraction_pipeline,
        "ocr_mode": settings.ocr_mode,
        "tesseract_langs": langs,
    }
