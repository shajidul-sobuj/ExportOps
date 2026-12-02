"""Tests for Section 6.6 field_boxes locator and packing_list / letter_of_credit pipelines."""

from __future__ import annotations

import json
from typing import Any

from app.services.gemini import GeminiExtractor
from app.services.locate import locate_field_boxes
from app.services.pipeline import process_document_job
from app.services.render import RenderedPage
from tests.test_pipeline import FakeRepo, _FakeGenAIClient, _FakeResponse, _make_sample_pdf, _make_settings


def test_locate_field_boxes_matches_invoice_number_total_and_multiword_buyer() -> None:
    ocr_pages = [
        {
            "width": 1000,
            "height": 1400,
            "text": "Invoice INV-2026/045 Buyer Northwind Retail GmbH Total 52,000.00",
            "words": [
                {"text": "Invoice", "left": 50, "top": 100, "width": 80, "height": 24},
                {"text": "INV-2026/045", "left": 140, "top": 100, "width": 160, "height": 24},
                {"text": "Buyer", "left": 50, "top": 200, "width": 70, "height": 24},
                {"text": "Northwind", "left": 130, "top": 200, "width": 110, "height": 24},
                {"text": "Retail", "left": 250, "top": 200, "width": 70, "height": 24},
                {"text": "GmbH", "left": 330, "top": 200, "width": 60, "height": 24},
                {"text": "Total", "left": 600, "top": 900, "width": 60, "height": 26},
                {"text": "52,000", "left": 680, "top": 900, "width": 120, "height": 26},
            ],
        }
    ]
    extracted = {
        "invoice_number": "INV-2026/045",
        "buyer_name": "Northwind Retail GmbH",
        "total_amount": 52000,
        "lc_number": "LC-MISSING-999",
    }

    boxes = locate_field_boxes(extracted, ocr_pages)
    assert "invoice_number" in boxes
    assert boxes["invoice_number"]["page"] == 1
    assert boxes["invoice_number"]["x"] == 0.14
    assert boxes["invoice_number"]["w"] == 0.16

    assert "buyer_name" in boxes
    assert boxes["buyer_name"]["x"] == 0.13
    assert boxes["buyer_name"]["w"] == 0.26  # 130..(330+60)

    assert "total_amount" in boxes
    assert boxes["total_amount"]["score"] == 100.0

    # Unmatched value omitted rather than guessed
    assert "lc_number" not in boxes


def test_pipeline_processes_packing_list_and_bengali_lc() -> None:
    pdf_bytes = _make_sample_pdf()
    pl_payload: dict[str, Any] = {
        "packing_list_number": "PL-2026/045",
        "packing_list_date": "2026-12-12",
        "invoice_number": "INV-2026/045",
        "exporter_name": "Sample Garments Ltd",
        "consignee_name": "Northwind Retail GmbH",
        "po_numbers": ["4471", "4472"],
        "total_cartons": 120,
        "total_quantity": 5940,
        "quantity_unit": "PCS",
        "gross_weight_kg": 1820.5,
        "net_weight_kg": 1680.0,
        "total_cbm": 12.4,
        "shipping_marks": "NORTHWIND / HAMBURG",
        "port_of_loading": "Chattogram",
        "port_of_discharge": "Hamburg",
        "carton_lines": [
            {
                "carton_from": 1,
                "carton_to": 120,
                "style_number": "ST-4471",
                "color": "Navy",
                "quantity_pcs": 5940,
                "gross_weight_kg": 1820.5,
                "net_weight_kg": 1680.0,
            }
        ],
        "extraction_warnings": [],
    }
    lc_payload: dict[str, Any] = {
        "lc_number": "LC-2026-0457",
        "form_of_credit": "Irrevocable",
        "issue_date": "2026-10-20",
        "expiry_date": "2027-01-31",
        "expiry_place": "Dhaka",
        "latest_shipment_date": "2026-12-31",
        "presentation_period_days": 21,
        "applicant_name": "Northwind Retail GmbH",
        "beneficiary_name": "স্যাম্পল গার্মেন্টস লিমিটেড",
        "issuing_bank": "Commerzbank AG",
        "advising_bank": "Eastern Bank PLC",
        "currency": "USD",
        "amount": 120000,
        "tolerance_plus_percent": 5,
        "tolerance_minus_percent": 5,
        "partial_shipments_allowed": True,
        "transhipment_allowed": True,
        "port_of_loading": "Chattogram",
        "port_of_discharge": "Hamburg",
        "incoterm": "FOB",
        "goods_description": "Ready Made Garments",
        "required_documents": [
            {"document": "Commercial Invoice", "originals": 3, "copies": 3},
            {"document": "Packing List", "originals": 3, "copies": 3},
            {"document": "Bill of Lading", "originals": 3, "copies": 0},
        ],
        "additional_conditions": ["All documents must quote LC number"],
        "extraction_warnings": [],
    }

    repo = FakeRepo(
        documents={
            "doc-pl": {
                "id": "doc-pl",
                "company_id": "comp-1",
                "doc_type": "packing_list",
                "status": "queued",
                "storage_path": "comp-1/doc-pl/original.pdf",
                "mime_type": "application/pdf",
            },
            "doc-lc": {
                "id": "doc-lc",
                "company_id": "comp-1",
                "doc_type": "letter_of_credit",
                "status": "queued",
                "storage_path": "comp-1/doc-lc/original.pdf",
                "mime_type": "application/pdf",
            },
        },
        companies={"comp-1": {"id": "comp-1", "plan": "pilot", "plan_expires_at": "2027-01-30T00:00:00Z"}},
        storage={"comp-1/doc-pl/original.pdf": pdf_bytes, "comp-1/doc-lc/original.pdf": pdf_bytes},
    )

    settings = _make_settings(pipeline="P3", ocr_mode="tesseract")
    fake_client = _FakeGenAIClient(
        [_FakeResponse(json.dumps(pl_payload), 1500, 400), _FakeResponse(json.dumps(lc_payload), 2200, 600)]
    )
    extractor = GeminiExtractor(settings=settings, sleep_fn=lambda _: None, client=fake_client)

    def fake_ocr(pages: list[RenderedPage], _s: Any) -> tuple[str | None, list[dict[str, Any]]]:
        return "tesseract", [
            {
                "text": "LC-2026-0457 120000 INV-2026/045 5940",
                "width": p.width,
                "height": p.height,
                "words": [
                    {"text": "LC-2026-0457", "left": 20, "top": 20, "width": 120, "height": 20},
                    {"text": "120000", "left": 200, "top": 20, "width": 80, "height": 20},
                    {"text": "INV-2026/045", "left": 20, "top": 60, "width": 120, "height": 20},
                    {"text": "5940", "left": 200, "top": 60, "width": 60, "height": 20},
                ],
            }
            for p in pages
        ]

    res_pl = process_document_job("doc-pl", "comp-1", settings, repo, extractor=extractor, ocr_fn=fake_ocr)
    res_lc = process_document_job("doc-lc", "comp-1", settings, repo, extractor=extractor, ocr_fn=fake_ocr)

    assert res_pl.status == "needs_review"
    assert res_lc.status == "needs_review"
    assert "invoice_number" in repo.extractions[0]["field_boxes"]
    assert "lc_number" in repo.extractions[1]["field_boxes"]
    assert repo.extractions[1]["reviewed_json"]["beneficiary_name"] == "স্যাম্পল গার্মেন্টস লিমিটেড"
    assert any("contains Bengali" in w for w in repo.extractions[1]["warnings"])
