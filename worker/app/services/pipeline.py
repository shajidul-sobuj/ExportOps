"""Document extraction job lifecycle (Section 6.2)."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable

from app.config import Settings
from app.services.gemini import GeminiExtractor, build_parts
from app.services.locate import locate_field_boxes
from app.services.ocr import run_ocr
from app.services.postprocess import postprocess_extraction
from app.services.render import DocumentValidationError, RenderedPage, render_document_pages
from app.services.schemas import SUPPORTED_DOC_TYPES, get_schema
from app.services.storage import LeaseLostError, WorkerRepository, current_month_iso
from app.services.usage import check_document_quota

logger = logging.getLogger("exportops.worker.pipeline")


@dataclass(frozen=True)
class ProcessOutcome:
    status: str
    extraction_id: str | None = None
    error_message: str | None = None


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_error_summary(exc: Exception) -> str:
    """Return a concise, secret-free error summary including HTTP status/reason if available."""
    code = getattr(exc, "code", None)
    status = getattr(exc, "status", None)
    message = str(getattr(exc, "message", "") or exc)
    lowered = message.lower()

    hint = ""
    if "location is not supported" in lowered:
        hint = "User location is not supported for Gemini API (redeploy worker outside Hong Kong / eastasia)."
    elif "api key not valid" in lowered or "api_key_invalid" in lowered:
        hint = "Invalid GEMINI_API_KEY configured on worker."
    elif "no longer available" in lowered or ("not found" in lowered and "model" in lowered):
        hint = "Configured GEMINI_MODEL is unavailable."
    elif "quota" in lowered or "resource_exhausted" in lowered:
        hint = "Gemini API quota/rate limit exceeded."
    elif "high demand" in lowered or "overloaded" in lowered or code == 503:
        hint = "Gemini model temporarily overloaded; retry shortly."
    elif code is not None or status:
        hint = f"{code or ''} {status or ''}".strip()

    prefix = f"extraction_failed: {type(exc).__name__}"
    return f"{prefix} ({hint})" if hint else prefix


def _capture_exception(exc: Exception) -> None:
    try:
        import sentry_sdk

        sentry_sdk.capture_exception(exc)
    except Exception:
        pass


def process_document_job(
    document_id: str,
    company_id: str,
    settings: Settings,
    repo: WorkerRepository,
    extractor: GeminiExtractor | None = None,
    ocr_fn: Callable[[list[RenderedPage], Settings], tuple[str | None, list[dict[str, Any]]]] = run_ocr,
) -> ProcessOutcome:
    """Execute the 13-step document extraction lifecycle from Section 6.2."""
    started = time.monotonic()
    ocr_pages: list[dict[str, Any]] = []
    ocr_engine: str | None = None

    # Step 1: Load document and verify tenant ownership
    doc = repo.get_document(document_id)
    if not doc:
        logger.warning("Document not found document_id=%s company_id=%s", document_id, company_id)
        return ProcessOutcome(status="not_found", error_message="document_not_found")

    if str(doc.get("company_id")) != str(company_id):
        logger.error(
            "SECURITY_EVENT company_mismatch document_id=%s requested_company=%s actual_company=%s",
            document_id,
            company_id,
            doc.get("company_id"),
        )
        return ProcessOutcome(status="rejected", error_message="company_mismatch")

    if str(doc.get("status") or "") == "confirmed":
        return ProcessOutcome(status="confirmed")

    doc_type = str(doc.get("doc_type") or "")

    # Step 2: Check plan limits, pilot expiry, and daily abuse cap
    company = repo.get_company(company_id)
    month_iso = current_month_iso()
    if company:
        monthly_used = repo.get_monthly_docs_processed(company_id, month_iso)
        daily_used = repo.get_daily_docs_processed(company_id)
        allowed, quota_error = check_document_quota(
            plan=str(company.get("plan") or "pilot"),
            plan_expires_at=company.get("plan_expires_at"),
            docs_processed_this_month=monthly_used,
            docs_processed_today=daily_used,
        )
        if not allowed:
            repo.update_document(
                document_id,
                {"status": "failed", "error_message": quota_error or "plan_limit"},
            )
            return ProcessOutcome(status="failed", error_message=quota_error or "plan_limit")

    # Step 2b: The storage path must sit in the company's own folder (defence in depth for 0019).
    storage_path = str(doc.get("storage_path") or "")
    if not storage_path.startswith(f"{company_id}/") or ".." in storage_path:
        logger.error(
            "SECURITY_EVENT storage_path_mismatch document_id=%s company_id=%s",
            document_id,
            company_id,
        )
        return ProcessOutcome(status="rejected", error_message="storage_path_mismatch")

    # Step 2c: Real documents go to Gemini only on the paid tier (free tier may train on inputs).
    if doc_type != "other" and not (settings.paid_tier or settings.allow_free_tier_ai):
        repo.update_document(
            document_id, {"status": "failed", "error_message": "free_tier_ai_blocked"}
        )
        return ProcessOutcome(status="failed", error_message="free_tier_ai_blocked")

    # Step 3: Mark processing
    repo.update_document(document_id, {"status": "processing", "error_message": None})

    try:
        # Step 4: Download original from private storage and validate
        original_bytes = repo.download_storage_object(storage_path)
        detected_mime, rendered_pages = render_document_pages(
            original_bytes, declared_mime=doc.get("mime_type")
        )

        # Step 5: Upload rendered page JPEGs to Storage and record page_count
        for page in rendered_pages:
            page_path = f"{company_id}/{document_id}/page-{page.page_num}.jpg"
            repo.upload_page_image(page_path, page.jpeg_bytes)

        repo.update_document(document_id, {"page_count": len(rendered_pages)})

        # Step 7 (branch): doc_type == 'other' skips AI extraction and auto-confirms
        if doc_type == "other":
            repo.update_document(
                document_id,
                {"status": "confirmed", "processed_at": _utc_now_iso(), "error_message": None},
            )
            repo.write_audit_log(
                company_id=company_id,
                action="document.processed",
                entity="document",
                entity_id=document_id,
                after={"doc_type": "other", "status": "confirmed", "page_count": len(rendered_pages)},
            )
            return ProcessOutcome(status="confirmed")

        if doc_type not in SUPPORTED_DOC_TYPES:
            raise DocumentValidationError(f"Unsupported document type: {doc_type}")

        # Step 6: OCR (reuse cached OCR output from an earlier failed attempt if present)
        cached_ocr = repo.get_latest_ocr_pages(document_id)
        if cached_ocr:
            ocr_pages = cached_ocr
            ocr_engine = settings.ocr_mode
        else:
            ocr_engine, ocr_pages = ocr_fn(rendered_pages, settings)

        # Step 7 & 8: Call Gemini with structured output schema & retries
        schema = get_schema(doc_type)
        parts_spec = build_parts(
            pipeline=settings.extraction_pipeline,
            original_bytes=original_bytes,
            original_mime=detected_mime,
            rendered_pages=rendered_pages,
            ocr_pages=ocr_pages,
        )
        gem = extractor or GeminiExtractor(settings=settings)
        gem_result = gem.extract(doc_type=doc_type, schema=schema, parts_spec=parts_spec)

        # Step 9: Post-process values & warnings (raw_json kept untouched as model output)
        processed_json, warnings = postprocess_extraction(doc_type=doc_type, raw=gem_result.data)

        # Step 10: Locate field boxes (best-effort, never blocks extraction)
        field_boxes = locate_field_boxes(processed_json, ocr_pages)

        latency_ms = int((time.monotonic() - started) * 1000)

        # Step 11: Save extraction, mark needs_review, increment usage counter
        extraction_id = repo.save_extraction(
            {
                "company_id": company_id,
                "document_id": document_id,
                "pipeline": settings.extraction_pipeline,
                "model": settings.gemini_model,
                "ocr_engine": ocr_engine,
                "raw_json": gem_result.data,
                "reviewed_json": processed_json,
                "ocr_pages": ocr_pages or None,
                "field_boxes": field_boxes,
                "warnings": warnings,
                "latency_ms": latency_ms,
                "tokens_in": gem_result.tokens_in,
                "tokens_out": gem_result.tokens_out,
                "cost_usd": gem_result.cost_usd,
            }
        )
        if extraction_id is False or not isinstance(extraction_id, str):
            logger.info(
                "Skipped overwriting confirmed extraction for document_id=%s company_id=%s",
                document_id,
                company_id,
            )
            # The billable model call already happened: count it so the monthly cap holds.
            repo.increment_docs_processed(company_id, month_iso)
            return ProcessOutcome(status="skipped")

        repo.update_document(
            document_id,
            {
                "status": "needs_review",
                "processed_at": _utc_now_iso(),
                "error_message": None,
            },
        )
        repo.increment_docs_processed(company_id, month_iso)

        emit_alert_fn = getattr(repo, "emit_alert", None)
        if callable(emit_alert_fn):
            orig_name = str(doc.get("original_filename") or "Document")
            emit_alert_fn(
                company_id=company_id,
                kind="document_ready",
                severity="info",
                message=f"OCR complete — {orig_name} is ready for review.",
                dedupe_key=f"rt:document_ready:{document_id}:{extraction_id}",
                shipment_id=str(doc["shipment_id"]) if doc.get("shipment_id") else None,
                document_id=document_id,
            )

        # Step 12: Audit log (never log document contents)
        repo.write_audit_log(
            company_id=company_id,
            action="document.processed",
            entity="document",
            entity_id=document_id,
            after={
                "extraction_id": extraction_id,
                "pipeline": settings.extraction_pipeline,
                "model": settings.gemini_model,
                "page_count": len(rendered_pages),
                "latency_ms": latency_ms,
                "cost_usd": gem_result.cost_usd,
            },
        )

        logger.info(
            "Processed document_id=%s company_id=%s status=needs_review latency_ms=%d cost_usd=%.6f",
            document_id,
            company_id,
            latency_ms,
            gem_result.cost_usd,
        )
        return ProcessOutcome(status="needs_review", extraction_id=extraction_id)

    except LeaseLostError:
        raise

    except DocumentValidationError as exc:
        msg = str(exc)
        logger.warning("Validation failed document_id=%s error=%s", document_id, msg)
        repo.update_document(document_id, {"status": "failed", "error_message": msg})
        return ProcessOutcome(status="failed", error_message=msg)

    except Exception as exc:  # noqa: BLE001
        # Step 13: Capture to Sentry, mark failed, preserve OCR output if generated
        _capture_exception(exc)
        err_code = _safe_error_summary(exc)
        logger.error("Extraction failed document_id=%s error=%s", document_id, err_code)
        if ocr_pages:
            try:
                saved = repo.save_extraction(
                    {
                        "company_id": company_id,
                        "document_id": document_id,
                        "pipeline": settings.extraction_pipeline,
                        "model": settings.gemini_model,
                        "ocr_engine": ocr_engine,
                        "raw_json": None,
                        "reviewed_json": None,
                        "ocr_pages": ocr_pages,
                        "field_boxes": {},
                        "warnings": [err_code],
                    }
                )
                if saved is False:
                    return ProcessOutcome(status="skipped")
            except Exception:
                pass
        repo.update_document(document_id, {"status": "failed", "error_message": err_code})
        emit_alert_fn = getattr(repo, "emit_alert", None)
        if callable(emit_alert_fn):
            orig_name = str(doc.get("original_filename") or "Document")
            emit_alert_fn(
                company_id=company_id,
                kind="document_failed",
                severity="error",
                message=f"OCR failed for {orig_name} — {err_code}",
                dedupe_key=f"rt:document_failed:{document_id}:{int(time.time())}",
                shipment_id=str(doc["shipment_id"]) if doc.get("shipment_id") else None,
                document_id=document_id,
            )
        return ProcessOutcome(status="failed", error_message=err_code)
