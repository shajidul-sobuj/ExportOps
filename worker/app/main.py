"""ExportOps extraction and rule-engine worker (FastAPI)."""

from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import AsyncIterator

from fastapi import FastAPI

from app.config import APP_VERSION, Settings, load_settings
from app.routers import health, locate, ocr, process, validate
from app.services.pipeline import process_document_job
from app.services.storage import SupabaseWorkerRepository

logger = logging.getLogger("exportops.worker")


def requeue_stale_queued_documents(settings: Settings) -> int:
    """Re-queue documents still in 'queued' older than 2 minutes at worker startup (Section 15.3)."""
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return 0
    try:
        repo = SupabaseWorkerRepository(settings)
        cutoff = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
        res = (
            repo.client.table("documents")
            .select("id, company_id")
            .eq("status", "queued")
            .lt("created_at", cutoff)
            .limit(25)
            .execute()
        )
        stale = res.data or []
        for row in stale:
            doc_id = str(row["id"])
            comp_id = str(row["company_id"])
            threading.Thread(
                target=process_document_job,
                args=(doc_id, comp_id, settings, repo),
                daemon=True,
            ).start()
        if stale:
            logger.info("Re-queued %d stale queued documents on startup", len(stale))
        return len(stale)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Startup re-queue skipped: %s", type(exc).__name__)
        return 0


def check_startup_requirements(settings: Settings) -> None:
    """Fail startup loudly if Tesseract Bengali ('ben') data is missing when needed."""
    if settings.requires_tesseract():
        langs = health.get_tesseract_langs()
        if "ben" not in langs:
            raise RuntimeError(
                "Tesseract Bengali language data ('ben') is required for "
                f"OCR_MODE={settings.ocr_mode!r} / EXTRACTION_PIPELINE={settings.extraction_pipeline!r} "
                f"(OCR_FOR_BOXES={settings.ocr_for_boxes}), but installed languages are: {langs!r}. "
                "Install tesseract-ocr and tesseract-ocr-ben."
            )


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        settings = load_settings()
        if settings.sentry_dsn:
            import sentry_sdk

            sentry_sdk.init(dsn=settings.sentry_dsn, release=f"exportops-worker@{settings.version}")
        logger.info(
            "Starting ExportOps worker version=%s pipeline=%s ocr_mode=%s model=%s paid_tier=%s",
            settings.version,
            settings.extraction_pipeline,
            settings.ocr_mode,
            settings.gemini_model,
            settings.paid_tier,
        )
        check_startup_requirements(settings)
        requeue_stale_queued_documents(settings)
        yield

    application = FastAPI(
        title="ExportOps Worker",
        version=APP_VERSION,
        lifespan=lifespan,
    )
    application.include_router(health.router)
    application.include_router(ocr.router)
    application.include_router(process.router)
    application.include_router(locate.router)
    application.include_router(validate.router)
    return application


app = create_app()
