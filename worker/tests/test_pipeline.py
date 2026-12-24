"""Integration tests for the Day 2 extraction pipeline with mocked Gemini & repository."""

from __future__ import annotations

import io
import json
from dataclasses import dataclass, field, replace
from typing import Any

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.routers import health as health_router
from app.routers import process as process_router
from app.services.gemini import GeminiExtractor
from app.services.pipeline import process_document_job
from app.services.render import RenderedPage
from app.services.schemas import get_schema, to_legacy_schema


def _make_sample_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=400, height=500)
    page.insert_text((40, 60), "COMMERCIAL INVOICE INV-2026/045 USD 52,000.00")
    data = doc.tobytes()
    doc.close()
    return data


def _valid_invoice_payload() -> dict[str, Any]:
    return {
        "invoice_number": "INV-2026/045",
        "invoice_date": "12 Dec 2026",
        "seller_name": "স্যাম্পল গার্মেন্টস লিমিটেড",
        "seller_address": "Dhaka, Bangladesh",
        "buyer_name": "Northwind Retail GmbH",
        "buyer_address": "Hamburg, Germany",
        "consignee_name": None,
        "currency": "US$",
        "total_amount": 52000,
        "incoterm": "FOB Chattogram",
        "payment_terms": "Irrevocable LC",
        "lc_number": "LC-2026-0457",
        "lc_date": "2026-10-20",
        "po_numbers": ["4471", "4472"],
        "port_of_loading": "Chattogram",
        "port_of_discharge": "Hamburg",
        "country_of_origin": "Bangladesh",
        "total_quantity": 6000,
        "quantity_unit": "PCS",
        "line_items": [
            {
                "description": "Men's Knit T-Shirt",
                "style_number": "ST-4471",
                "hs_code": "6109.10",
                "quantity": 6000,
                "unit": "PCS",
                "unit_price": 8.67,
                "amount": 52000,
            }
        ],
        "extraction_warnings": [],
    }


def _make_settings(pipeline: str = "P3", ocr_mode: str = "tesseract") -> Settings:
    return Settings(
        version="1.0.0",
        supabase_url="https://example.supabase.co",
        supabase_service_role_key="service-key",
        worker_secret="test-secret-1234567890",
        gemini_api_key="test-gemini-key",
        gemini_model="gemini-3.6-flash",
        gemini_price_in_per_m=0.5,
        gemini_price_out_per_m=1.5,
        extraction_pipeline=pipeline,  # type: ignore[arg-type]
        ocr_mode=ocr_mode,  # type: ignore[arg-type]
        ocr_for_boxes=False,
        ocr_space_api_key="",
        tess_lang="eng+ben",
        sentry_dsn="",
        paid_tier=False,
        allow_free_tier_ai=True,
    )


@dataclass
class FakeRepo:
    documents: dict[str, dict[str, Any]] = field(default_factory=dict)
    companies: dict[str, dict[str, Any]] = field(default_factory=dict)
    storage: dict[str, bytes] = field(default_factory=dict)
    extractions: list[dict[str, Any]] = field(default_factory=list)
    audit_logs: list[dict[str, Any]] = field(default_factory=list)
    monthly_docs: int = 0
    daily_docs: int = 0

    def get_document(self, document_id: str) -> dict[str, Any] | None:
        return self.documents.get(document_id)

    def get_company(self, company_id: str) -> dict[str, Any] | None:
        return self.companies.get(company_id)

    def get_monthly_docs_processed(self, company_id: str, month_iso: str) -> int:
        return self.monthly_docs

    def get_daily_docs_processed(self, company_id: str) -> int:
        return self.daily_docs

    def get_latest_ocr_pages(self, document_id: str) -> list[dict[str, Any]] | None:
        for ext in reversed(self.extractions):
            if ext["document_id"] == document_id and ext.get("ocr_pages"):
                return ext["ocr_pages"]
        return None

    def update_document(self, document_id: str, fields: dict[str, Any]) -> None:
        self.documents[document_id].update(fields)

    def download_storage_object(self, storage_path: str) -> bytes:
        return self.storage[storage_path]

    def upload_page_image(self, storage_path: str, jpeg_bytes: bytes) -> None:
        self.storage[storage_path] = jpeg_bytes

    def save_extraction(self, record: dict[str, Any]) -> str:
        for ext in self.extractions:
            if ext["document_id"] == record["document_id"]:
                ext["is_current"] = False
        ext_id = f"ext-{len(self.extractions) + 1}"
        self.extractions.append({**record, "id": ext_id, "version": len(self.extractions) + 1, "is_current": True})
        return ext_id

    def increment_docs_processed(self, company_id: str, month_iso: str) -> None:
        self.monthly_docs += 1

    def write_audit_log(
        self,
        company_id: str,
        action: str,
        entity: str,
        entity_id: str | None = None,
        after: dict[str, Any] | None = None,
    ) -> None:
        self.audit_logs.append(
            {"company_id": company_id, "action": action, "entity": entity, "entity_id": entity_id, "after": after}
        )


class _FakeUsage:
    def __init__(self, prompt: int, output: int) -> None:
        self.prompt_token_count = prompt
        self.candidates_token_count = output


class _FakeResponse:
    def __init__(self, text: str, prompt_tokens: int = 1000, out_tokens: int = 500) -> None:
        self.text = text
        self.usage_metadata = _FakeUsage(prompt_tokens, out_tokens)


class _FakeModelsAPI:
    def __init__(self, responses: list[Any]) -> None:
        self._responses = list(responses)
        self.calls: list[dict[str, Any]] = []

    def generate_content(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        nxt = self._responses.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt


class _FakeGenAIClient:
    def __init__(self, responses: list[Any]) -> None:
        self.models = _FakeModelsAPI(responses)


@pytest.mark.parametrize("pipeline,ocr_mode", [("P1", "none"), ("P2", "tesseract"), ("P3", "tesseract")])
def test_pipeline_processes_invoice_end_to_end(pipeline: str, ocr_mode: str) -> None:
    pdf_bytes = _make_sample_pdf()
    repo = FakeRepo(
        documents={
            "doc-1": {
                "id": "doc-1",
                "company_id": "comp-1",
                "doc_type": "invoice",
                "status": "queued",
                "storage_path": "comp-1/doc-1/original.pdf",
                "mime_type": "application/pdf",
            }
        },
        companies={"comp-1": {"id": "comp-1", "plan": "pilot", "plan_expires_at": "2027-01-30T00:00:00Z"}},
        storage={"comp-1/doc-1/original.pdf": pdf_bytes},
    )

    fake_client = _FakeGenAIClient([_FakeResponse(json.dumps(_valid_invoice_payload()), 2000, 400)])
    settings = _make_settings(pipeline=pipeline, ocr_mode=ocr_mode)
    extractor = GeminiExtractor(settings=settings, sleep_fn=lambda _: None, client=fake_client)

    def fake_ocr(pages: list[RenderedPage], _settings: Settings) -> tuple[str | None, list[dict[str, Any]]]:
        if _settings.extraction_pipeline == "P1":
            return None, []
        return "tesseract", [
            {"text": "COMMERCIAL INVOICE INV-2026/045", "words": [], "width": p.width, "height": p.height}
            for p in pages
        ]

    outcome = process_document_job(
        document_id="doc-1",
        company_id="comp-1",
        settings=settings,
        repo=repo,
        extractor=extractor,
        ocr_fn=fake_ocr,
    )

    assert outcome.status == "needs_review"
    assert outcome.extraction_id == "ext-1"
    assert repo.documents["doc-1"]["status"] == "needs_review"
    assert repo.documents["doc-1"]["page_count"] == 1
    assert "comp-1/doc-1/page-1.jpg" in repo.storage
    assert repo.monthly_docs == 1
    assert len(repo.extractions) == 1
    ext = repo.extractions[0]
    assert ext["pipeline"] == pipeline
    assert ext["reviewed_json"]["currency"] == "USD"
    assert ext["reviewed_json"]["invoice_date"] == "2026-12-12"
    assert ext["reviewed_json"]["seller_name"] == "স্যাম্পল গার্মেন্টস লিমিটেড"
    assert ext["cost_usd"] == pytest.approx(0.0016)
    assert any("contains Bengali" in w for w in ext["warnings"])
    assert repo.audit_logs[-1]["action"] == "document.processed"


def test_gemini_retries_on_429_and_legacy_schema_fallback() -> None:
    settings = _make_settings(pipeline="P1", ocr_mode="none")
    sleeps: list[float] = []
    fake_client = _FakeGenAIClient(
        [
            RuntimeError("INVALID_ARGUMENT: schema type array unsupported"),
            RuntimeError("429 RESOURCE_EXHAUSTED"),
            _FakeResponse(json.dumps(_valid_invoice_payload()), 1000, 200),
        ]
    )
    extractor = GeminiExtractor(settings=settings, sleep_fn=sleeps.append, client=fake_client)
    schema = get_schema("invoice")
    legacy = to_legacy_schema(schema)
    assert legacy["properties"]["invoice_number"]["nullable"] is True
    assert "additionalProperties" not in legacy

    res = extractor.extract("invoice", schema, [("text", "Extract")], max_retries=3)
    assert res.data["invoice_number"] == "INV-2026/045"
    assert len(fake_client.models.calls) == 3
    assert sleeps == [10]


def test_pipeline_rejects_company_mismatch_and_plan_limit() -> None:
    repo = FakeRepo(
        documents={
            "doc-1": {
                "id": "doc-1",
                "company_id": "comp-B",
                "doc_type": "invoice",
                "status": "queued",
                "storage_path": "comp-B/doc-1/original.pdf",
                "mime_type": "application/pdf",
            }
        },
        companies={"comp-B": {"id": "comp-B", "plan": "pilot", "plan_expires_at": "2027-01-30T00:00:00Z"}},
        monthly_docs=100,
    )
    settings = _make_settings(pipeline="P1", ocr_mode="none")

    mismatch = process_document_job("doc-1", "comp-A", settings, repo)
    assert mismatch.status == "rejected"
    assert repo.documents["doc-1"]["status"] == "queued"

    over_limit = process_document_job("doc-1", "comp-B", settings, repo)
    assert over_limit.status == "failed"
    assert over_limit.error_message == "plan_limit"
    assert repo.documents["doc-1"]["status"] == "failed"


def _queued_doc(storage_path: str) -> dict[str, Any]:
    return {
        "id": "doc-1",
        "company_id": "comp-A",
        "doc_type": "invoice",
        "status": "queued",
        "storage_path": storage_path,
        "mime_type": "application/pdf",
    }


@pytest.mark.parametrize(
    "storage_path",
    ["comp-B/doc-9/original.pdf", "comp-A/../comp-B/doc-9/original.pdf", "comp-Aevil/doc-1.pdf"],
)
def test_pipeline_rejects_storage_path_outside_company(storage_path: str) -> None:
    repo = FakeRepo(
        documents={"doc-1": _queued_doc(storage_path)},
        companies={"comp-A": {"id": "comp-A", "plan": "growth", "plan_expires_at": None}},
        storage={storage_path: b"%PDF-other-company"},
    )
    outcome = process_document_job("doc-1", "comp-A", _make_settings(pipeline="P1", ocr_mode="none"), repo)
    assert outcome.status == "rejected"
    assert outcome.error_message == "storage_path_mismatch"
    assert repo.documents["doc-1"]["status"] == "queued"


def test_pipeline_blocks_real_documents_on_free_tier_ai() -> None:
    repo = FakeRepo(
        documents={"doc-1": _queued_doc("comp-A/doc-1/original.pdf")},
        companies={"comp-A": {"id": "comp-A", "plan": "growth", "plan_expires_at": None}},
    )
    settings = replace(_make_settings(pipeline="P1", ocr_mode="none"), allow_free_tier_ai=False)
    outcome = process_document_job("doc-1", "comp-A", settings, repo)
    assert outcome.status == "failed"
    assert outcome.error_message == "free_tier_ai_blocked"
    assert repo.documents["doc-1"]["status"] == "failed"
    assert repo.monthly_docs == 0


def test_process_endpoint_requires_worker_secret_and_returns_202(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WORKER_SECRET", "top-secret-worker-key")
    monkeypatch.setenv("EXTRACTION_PIPELINE", "P1")
    monkeypatch.setenv("OCR_MODE", "none")
    monkeypatch.setenv("OCR_FOR_BOXES", "false")
    monkeypatch.setattr(health_router, "get_tesseract_langs", lambda: [])

    called: list[tuple[str, str]] = []
    monkeypatch.setattr(
        process_router,
        "_enqueue_and_kick",
        lambda document_id, company_id, settings, queue_worker: called.append(
            (document_id, company_id)
        ),
    )

    app = create_app()
    with TestClient(app) as client:
        unauth = client.post("/v1/process", json={"document_id": "d1", "company_id": "c1"})
        assert unauth.status_code == 401

        ok = client.post(
            "/v1/process",
            headers={"X-Worker-Secret": "top-secret-worker-key"},
            json={"document_id": "d1", "company_id": "c1"},
        )
        assert ok.status_code == 202
        assert ok.json() == {"accepted": True}

    assert called == [("d1", "c1")]


def test_safe_error_summary_flags_geoblocked_region() -> None:
    from app.services.pipeline import _safe_error_summary

    class FakeClientError(Exception):
        code = 400
        status = "FAILED_PRECONDITION"
        message = "User location is not supported for the API use."

    summary = _safe_error_summary(FakeClientError())
    assert "FakeClientError" in summary
    assert "location is not supported" in summary.lower()
    assert "eastasia" in summary.lower()


def test_pipeline_returns_skipped_when_save_extraction_refuses_overwrite() -> None:
    pdf_bytes = _make_sample_pdf()

    class ConfirmedMidFlightRepo(FakeRepo):
        def save_extraction(self, record: dict[str, Any]) -> bool:
            return False

    repo = ConfirmedMidFlightRepo(
        documents={
            "doc-1": {
                "id": "doc-1",
                "company_id": "comp-1",
                "doc_type": "invoice",
                "status": "queued",
                "storage_path": "comp-1/doc-1/original.pdf",
                "mime_type": "application/pdf",
            }
        },
        companies={"comp-1": {"id": "comp-1", "plan": "pilot", "plan_expires_at": "2027-01-30T00:00:00Z"}},
        storage={"comp-1/doc-1/original.pdf": pdf_bytes},
    )
    fake_client = _FakeGenAIClient([_FakeResponse(json.dumps(_valid_invoice_payload()), 2000, 400)])
    settings = _make_settings(pipeline="P1", ocr_mode="none")
    extractor = GeminiExtractor(settings=settings, sleep_fn=lambda _: None, client=fake_client)

    outcome = process_document_job(
        document_id="doc-1",
        company_id="comp-1",
        settings=settings,
        repo=repo,
        extractor=extractor,
        ocr_fn=lambda pages, _s: (None, []),
    )

    assert outcome.status == "skipped"
    assert repo.documents["doc-1"]["status"] == "processing"
    assert repo.monthly_docs == 1  # billable call still counts toward the cap
    assert repo.audit_logs == []
