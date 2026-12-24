"""Worker configuration loaded from environment variables."""

from __future__ import annotations

import os
import socket
from dataclasses import dataclass
from typing import Literal

PipelineMode = Literal["P1", "P2", "P3"]
OcrMode = Literal["tesseract", "ocrspace", "combined", "none"]

APP_VERSION = "1.0.0"


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_float(name: str, default: float = 0.0) -> float:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return float(raw)


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return int(raw)


def _default_worker_id() -> str:
    return f"{socket.gethostname()}-{os.getpid()}"


@dataclass(frozen=True)
class Settings:
    version: str
    supabase_url: str
    supabase_service_role_key: str
    worker_secret: str
    gemini_api_key: str
    gemini_model: str
    gemini_price_in_per_m: float
    gemini_price_out_per_m: float
    extraction_pipeline: PipelineMode
    ocr_mode: OcrMode
    ocr_for_boxes: bool
    ocr_space_api_key: str
    tess_lang: str
    sentry_dsn: str
    paid_tier: bool
    # Free-tier Gemini keys may train on inputs: only allow them for dummy data (local dev).
    allow_free_tier_ai: bool = False
    worker_id: str = "worker-local"
    queue_poll_seconds: float = 2.0
    queue_lease_seconds: int = 300
    queue_concurrency: int = 2

    def requires_tesseract(self) -> bool:
        """Return True when Tesseract (including Bengali data) is required."""
        if self.ocr_mode in ("tesseract", "combined"):
            return True
        if self.extraction_pipeline == "P1" and self.ocr_for_boxes:
            return True
        return False


def load_settings() -> Settings:
    pipeline_raw = (os.environ.get("EXTRACTION_PIPELINE") or "P3").strip().upper()
    if pipeline_raw not in ("P1", "P2", "P3"):
        raise ValueError(f"Invalid EXTRACTION_PIPELINE: {pipeline_raw!r}")

    ocr_mode_raw = (os.environ.get("OCR_MODE") or "tesseract").strip().lower()
    if ocr_mode_raw not in ("tesseract", "ocrspace", "combined", "none"):
        raise ValueError(f"Invalid OCR_MODE: {ocr_mode_raw!r}")

    if ocr_mode_raw == "none" and pipeline_raw != "P1":
        raise ValueError("OCR_MODE='none' is only valid with EXTRACTION_PIPELINE='P1'")

    return Settings(
        version=APP_VERSION,
        supabase_url=(os.environ.get("SUPABASE_URL") or "").strip(),
        supabase_service_role_key=(os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip(),
        worker_secret=(os.environ.get("WORKER_SECRET") or "").strip(),
        gemini_api_key=(os.environ.get("GEMINI_API_KEY") or "").strip(),
        gemini_model=(os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip(),
        gemini_price_in_per_m=_env_float("GEMINI_PRICE_IN_PER_M", 0.0),
        gemini_price_out_per_m=_env_float("GEMINI_PRICE_OUT_PER_M", 0.0),
        extraction_pipeline=pipeline_raw,  # type: ignore[arg-type]
        ocr_mode=ocr_mode_raw,  # type: ignore[arg-type]
        ocr_for_boxes=_env_bool("OCR_FOR_BOXES", True),
        ocr_space_api_key=(os.environ.get("OCR_SPACE_API_KEY") or "").strip(),
        tess_lang=(os.environ.get("TESS_LANG") or "eng+ben").strip(),
        sentry_dsn=(os.environ.get("SENTRY_DSN") or "").strip(),
        paid_tier=_env_bool("PAID_TIER", False),
        allow_free_tier_ai=_env_bool("ALLOW_FREE_TIER_AI", False),
        worker_id=(os.environ.get("WORKER_ID") or "").strip() or _default_worker_id(),
        queue_poll_seconds=max(0.1, _env_float("QUEUE_POLL_SECONDS", 2.0)),
        queue_lease_seconds=max(1, _env_int("QUEUE_LEASE_SECONDS", 300)),
        queue_concurrency=max(1, _env_int("QUEUE_CONCURRENCY", 2)),
    )
