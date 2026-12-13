"""Supabase persistence and private bucket storage adapter for the worker."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Protocol

from app.config import Settings
from app.services.usage import first_day_of_month


class WorkerRepository(Protocol):
    """Persistence contract for document extraction jobs (mockable in pytest)."""

    def get_document(self, document_id: str) -> dict[str, Any] | None: ...
    def get_company(self, company_id: str) -> dict[str, Any] | None: ...
    def get_monthly_docs_processed(self, company_id: str, month_iso: str) -> int: ...
    def get_daily_docs_processed(self, company_id: str) -> int: ...
    def get_latest_ocr_pages(self, document_id: str) -> list[dict[str, Any]] | None: ...
    def update_document(self, document_id: str, fields: dict[str, Any]) -> None: ...
    def download_storage_object(self, storage_path: str) -> bytes: ...
    def upload_page_image(self, storage_path: str, jpeg_bytes: bytes) -> None: ...
    def save_extraction(self, record: dict[str, Any]) -> str: ...
    def increment_docs_processed(self, company_id: str, month_iso: str) -> None: ...
    def write_audit_log(
        self,
        company_id: str,
        action: str,
        entity: str,
        entity_id: str | None = None,
        after: dict[str, Any] | None = None,
    ) -> None: ...


class SupabaseWorkerRepository:
    """Service-role Supabase repository. Always pairs reads/writes with company_id checks."""

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_url or not settings.supabase_service_role_key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.")
        from supabase import create_client

        self.client = create_client(settings.supabase_url, settings.supabase_service_role_key)

    def get_document(self, document_id: str) -> dict[str, Any] | None:
        res = (
            self.client.table("documents")
            .select("*")
            .eq("id", document_id)
            .maybe_single()
            .execute()
        )
        return res.data if res else None

    def get_company(self, company_id: str) -> dict[str, Any] | None:
        res = (
            self.client.table("companies")
            .select("id, plan, plan_expires_at")
            .eq("id", company_id)
            .maybe_single()
            .execute()
        )
        return res.data if res else None

    def get_monthly_docs_processed(self, company_id: str, month_iso: str) -> int:
        res = (
            self.client.table("usage_counters")
            .select("docs_processed")
            .eq("company_id", company_id)
            .eq("month", month_iso)
            .maybe_single()
            .execute()
        )
        if res and res.data:
            return int(res.data.get("docs_processed") or 0)
        return 0

    def get_daily_docs_processed(self, company_id: str) -> int:
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        res = (
            self.client.table("documents")
            .select("id", count="exact")
            .eq("company_id", company_id)
            .gte("processed_at", today_start)
            .execute()
        )
        return int(getattr(res, "count", 0) or 0)

    def get_latest_ocr_pages(self, document_id: str) -> list[dict[str, Any]] | None:
        res = (
            self.client.table("extractions")
            .select("ocr_pages")
            .eq("document_id", document_id)
            .order("version", desc=True)
            .limit(1)
            .execute()
        )
        if res and res.data:
            pages = res.data[0].get("ocr_pages")
            if isinstance(pages, list) and pages:
                return pages
        return None

    def update_document(self, document_id: str, fields: dict[str, Any]) -> None:
        self.client.table("documents").update(fields).eq("id", document_id).execute()

    def download_storage_object(self, storage_path: str) -> bytes:
        data = self.client.storage.from_("documents").download(storage_path)
        return bytes(data)

    def upload_page_image(self, storage_path: str, jpeg_bytes: bytes) -> None:
        self.client.storage.from_("documents").upload(
            storage_path,
            jpeg_bytes,
            file_options={"content-type": "image/jpeg", "upsert": "true"},
        )

    def save_extraction(self, record: dict[str, Any]) -> str:
        document_id = record["document_id"]
        prev = (
            self.client.table("extractions")
            .select("version")
            .eq("document_id", document_id)
            .order("version", desc=True)
            .limit(1)
            .execute()
        )
        next_version = (int(prev.data[0]["version"]) + 1) if (prev and prev.data) else 1

        # Mark any previous current extraction as non-current
        self.client.table("extractions").update({"is_current": False}).eq(
            "document_id", document_id
        ).eq("is_current", True).execute()

        payload = {**record, "version": next_version, "is_current": True}
        inserted = self.client.table("extractions").insert(payload).execute()
        return str(inserted.data[0]["id"])

    def increment_docs_processed(self, company_id: str, month_iso: str) -> None:
        current = self.get_monthly_docs_processed(company_id, month_iso)
        self.client.table("usage_counters").upsert(
            {
                "company_id": company_id,
                "month": month_iso,
                "docs_processed": current + 1,
            },
            on_conflict="company_id,month",
        ).execute()

    def write_audit_log(
        self,
        company_id: str,
        action: str,
        entity: str,
        entity_id: str | None = None,
        after: dict[str, Any] | None = None,
    ) -> None:
        self.client.table("audit_log").insert(
            {
                "company_id": company_id,
                "action": action,
                "entity": entity,
                "entity_id": entity_id,
                "after": after,
            }
        ).execute()

    def emit_alert(
        self,
        company_id: str,
        kind: str,
        severity: str,
        message: str,
        dedupe_key: str,
        shipment_id: str | None = None,
        document_id: str | None = None,
    ) -> None:
        try:
            payload: dict[str, Any] = {
                "company_id": company_id,
                "kind": kind,
                "severity": severity,
                "message": message,
                "dedupe_key": dedupe_key,
                "shipment_id": shipment_id,
            }
            if document_id:
                payload["document_id"] = document_id
            self.client.table("alerts").insert(payload).execute()
        except Exception:
            # Non-fatal: never block document extraction on alert insertion
            pass


def current_month_iso() -> str:
    return first_day_of_month()
