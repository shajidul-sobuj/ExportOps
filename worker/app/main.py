"""ExportOps extraction and rule-engine worker (FastAPI)."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI

from app.config import APP_VERSION, Settings, load_settings
from app.routers import health, locate, ocr, process, validate
from app.services.queue import DocumentQueueWorker
from app.services.storage import SupabaseWorkerRepository

logger = logging.getLogger("exportops.worker")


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
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        settings = load_settings()
        if settings.sentry_dsn:
            import sentry_sdk

            sentry_sdk.init(dsn=settings.sentry_dsn, release=f"exportops-worker@{settings.version}")
        logger.info(
            "Starting ExportOps worker version=%s worker_id=%s pipeline=%s ocr_mode=%s model=%s paid_tier=%s",
            settings.version,
            settings.worker_id,
            settings.extraction_pipeline,
            settings.ocr_mode,
            settings.gemini_model,
            settings.paid_tier,
        )
        check_startup_requirements(settings)

        queue_worker: DocumentQueueWorker | None = None
        if settings.supabase_url and settings.supabase_service_role_key:
            repo = SupabaseWorkerRepository(settings)
            queue_worker = DocumentQueueWorker(settings=settings, repo=repo)
            queue_worker.start()
        application.state.queue_worker = queue_worker

        try:
            yield
        finally:
            if queue_worker is not None:
                await queue_worker.stop()
            application.state.queue_worker = None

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
