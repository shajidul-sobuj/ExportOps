"""Comprehensive unit tests for all rules R01-R23 (pass, fail, null) and Section 8.4 E2E scenarios."""

from __future__ import annotations

import copy
import json
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest

from app.rules.engine import compute_shipment_status, evaluate_shipment
from app.rules.helpers import RuleContext, money_close, name_score, norm_name, norm_port, ports_match, qty_to_pcs
from app.rules.rules_completeness import classify_required_document, r21_missing_required_documents, r22_date_sanity
from app.rules.rules_cross import (
    r12_invoice_number_mismatch,
    r13_quantity_mismatch,
    r14_po_numbers_differ,
    r15_consignee_vs_buyer,
)
from app.rules.rules_internal import (
    r16_invoice_lines_sum,
    r17_line_arithmetic,
    r18_line_quantities_sum,
    r19_packing_totals,
    r20_gross_below_net_weight,
)
from app.rules.rules_lc import (
    r01_currency_mismatch,
    r02_invoice_amount_above_lc,
    r03_cumulative_lc_use,
    r04_invoice_after_lc_expiry,
    r05_after_latest_shipment_date,
    r06_invoice_before_lc_issue,
    r07_beneficiary_vs_seller,
    r08_applicant_vs_buyer,
    r09_lc_number_mismatch,
    r10_incoterm_mismatch,
    r11_port_mismatch,
    r23_partial_shipment,
)

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "demo_scenario.json"
TODAY = date(2026, 12, 2)


def _load_demo() -> dict:
    return json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))


def _base_ctx() -> RuleContext:
    demo = _load_demo()
    s1 = demo["shipment_1_clean"]
    return RuleContext(
        shipment=copy.deepcopy(s1["shipment"]),
        lc=copy.deepcopy(demo["lc"]),
        invoice=copy.deepcopy(s1["invoice"]),
        packing_list=copy.deepcopy(s1["packing_list"]),
        invoice_doc_id="doc-inv-1",
        packing_list_doc_id="doc-pl-1",
        lc_doc_id="doc-lc-1",
        confirmed_doc_types={"invoice", "packing_list", "bill_of_lading"},
        today=TODAY,
    )


# ------------------------------------------------------------------ Helpers
def test_helpers() -> None:
    assert norm_name("Sample Apparels Ltd.") == "sample apparels"  # apparel(s) kept, Ltd removed
    assert norm_name("স্যাম্পল গার্মেন্টস লিমিটেড") == "স্যাম্পল গার্মেন্টস লিমিটেড"
    assert name_score("Northwind Retail GmbH", "Northwind Retail Ltd.") >= 90
    assert ports_match("Port of Chattogram, Bangladesh", "Chattogram") is True
    assert norm_port("Port of Hamburg, Germany") == "hamburg"
    # P1: old, new and UN/LOCODE names resolve to one port
    assert ports_match("Chittagong", "Chattogram") is True
    assert ports_match("Chittagong Port, Bangladesh", "BDCGP") is True
    assert ports_match("Any port in Bangladesh", "Mongla") is True
    assert ports_match("Any port in Bangladesh", "Hamburg") is False
    assert ports_match("Chattogram", "Mongla") is False
    assert qty_to_pcs(500, "DOZ") == Decimal("6000")
    assert qty_to_pcs(6000, "PCS") == Decimal("6000")
    assert qty_to_pcs(10, "CTN") is None
    assert money_close(100.00, 100.04) is True
    assert money_close(100.00, 100.10) is False


# ------------------------------------------------------------------ R01-R11 & R23
def test_r01_currency_mismatch() -> None:
    ctx = _base_ctx()
    assert r01_currency_mismatch(ctx) == []
    ctx.invoice["currency"] = "EUR"
    assert r01_currency_mismatch(ctx)[0].rule_id == "R01"
    ctx.invoice["currency"] = None
    assert r01_currency_mismatch(ctx) == []


def test_r02_invoice_amount_above_lc() -> None:
    ctx = _base_ctx()
    assert r02_invoice_amount_above_lc(ctx) == []
    ctx.invoice["total_amount"] = 124000
    assert r02_invoice_amount_above_lc(ctx)[0].severity == "warning"
    ctx.invoice["total_amount"] = 130000
    assert r02_invoice_amount_above_lc(ctx)[0].severity == "error"
    ctx.invoice["total_amount"] = None
    assert r02_invoice_amount_above_lc(ctx) == []


def test_r03_cumulative_lc_use() -> None:
    ctx = _base_ctx()
    ctx.other_invoices_on_lc = [{"currency": "USD", "total_amount": 30000}]
    assert r03_cumulative_lc_use(ctx) == []
    ctx.other_invoices_on_lc = [{"currency": "USD", "total_amount": 45000}]  # 123k in tolerance
    assert r03_cumulative_lc_use(ctx)[0].severity == "warning"
    ctx.other_invoices_on_lc = [{"currency": "USD", "total_amount": 55000}]  # 133k > 126k
    assert r03_cumulative_lc_use(ctx)[0].severity == "error"
    ctx.lc["amount"] = None
    assert r03_cumulative_lc_use(ctx) == []


def test_r04_invoice_after_lc_expiry() -> None:
    ctx = _base_ctx()
    assert r04_invoice_after_lc_expiry(ctx) == []
    ctx.invoice["invoice_date"] = "2027-02-05"
    assert r04_invoice_after_lc_expiry(ctx)[0].severity == "error"
    ctx.lc["expiry_date"] = None
    assert r04_invoice_after_lc_expiry(ctx) == []


def test_r05_after_latest_shipment_date() -> None:
    ctx = _base_ctx()
    assert r05_after_latest_shipment_date(ctx) == []
    ctx.shipment["planned_ship_date"] = "2027-01-05"
    f = r05_after_latest_shipment_date(ctx)[0]
    assert f.severity == "error"
    assert "Planned ship date" in f.detail
    ctx.lc["latest_shipment_date"] = None
    assert r05_after_latest_shipment_date(ctx) == []


def test_r06_invoice_before_lc_issue() -> None:
    ctx = _base_ctx()
    assert r06_invoice_before_lc_issue(ctx) == []
    ctx.invoice["invoice_date"] = "2026-10-01"
    assert r06_invoice_before_lc_issue(ctx)[0].severity == "info"  # UCP 600 14(i)
    ctx.lc["issue_date"] = None
    assert r06_invoice_before_lc_issue(ctx) == []


def test_r07_beneficiary_vs_seller() -> None:
    ctx = _base_ctx()
    assert r07_beneficiary_vs_seller(ctx) == []
    ctx.invoice["seller_name"] = "Completely Different Factory"
    assert r07_beneficiary_vs_seller(ctx)[0].severity == "error"
    ctx.invoice["seller_name"] = None
    assert r07_beneficiary_vs_seller(ctx) == []


def test_r08_applicant_vs_buyer() -> None:
    ctx = _base_ctx()
    assert r08_applicant_vs_buyer(ctx) == []
    ctx.invoice["buyer_name"] = "Other Buyer Corp"
    assert r08_applicant_vs_buyer(ctx)[0].severity == "error"
    ctx.lc["applicant_name"] = None
    assert r08_applicant_vs_buyer(ctx) == []


def test_r09_lc_number_mismatch() -> None:
    ctx = _base_ctx()
    assert r09_lc_number_mismatch(ctx) == []
    ctx.invoice["lc_number"] = "LC-WRONG-999"
    assert r09_lc_number_mismatch(ctx)[0].severity == "error"
    ctx.invoice["lc_number"] = None
    assert r09_lc_number_mismatch(ctx)[0].severity == "warning"
    ctx.lc["lc_number"] = None
    assert r09_lc_number_mismatch(ctx) == []


def test_r10_incoterm_mismatch() -> None:
    ctx = _base_ctx()
    assert r10_incoterm_mismatch(ctx) == []
    ctx.invoice["incoterm"] = "CIF Hamburg"
    assert r10_incoterm_mismatch(ctx)[0].severity == "warning"
    ctx.invoice["incoterm"] = None
    assert r10_incoterm_mismatch(ctx) == []


def test_r11_port_mismatch() -> None:
    ctx = _base_ctx()
    assert r11_port_mismatch(ctx) == []
    ctx.invoice["port_of_discharge"] = "Rotterdam"
    assert r11_port_mismatch(ctx)[0].severity == "warning"
    ctx.invoice["port_of_loading"] = None
    ctx.invoice["port_of_discharge"] = None
    assert r11_port_mismatch(ctx) == []


def test_r23_partial_shipment() -> None:
    ctx = _base_ctx()
    assert r23_partial_shipment(ctx) == []
    ctx.lc["partial_allowed"] = False
    assert r23_partial_shipment(ctx)[0].severity == "warning"
    ctx.invoice["total_amount"] = None
    assert r23_partial_shipment(ctx) == []


# ------------------------------------------------------------------ R12-R15
def test_r12_invoice_number_mismatch() -> None:
    ctx = _base_ctx()
    assert r12_invoice_number_mismatch(ctx) == []
    ctx.packing_list["invoice_number"] = "INV-2026/999"
    assert r12_invoice_number_mismatch(ctx)[0].severity == "error"
    ctx.packing_list["invoice_number"] = None
    assert r12_invoice_number_mismatch(ctx) == []


def test_r13_quantity_mismatch() -> None:
    ctx = _base_ctx()
    assert r13_quantity_mismatch(ctx) == []
    ctx.packing_list["total_quantity"] = 500
    ctx.packing_list["quantity_unit"] = "DOZ"  # 500 DOZ == 6000 PCS
    assert r13_quantity_mismatch(ctx) == []
    ctx.packing_list["quantity_unit"] = "PCS"
    assert r13_quantity_mismatch(ctx)[0].severity == "error"
    ctx.packing_list["quantity_unit"] = "BALES"
    assert r13_quantity_mismatch(ctx)[0].severity == "warning"
    ctx.packing_list["total_quantity"] = None
    assert r13_quantity_mismatch(ctx) == []


def test_r14_po_numbers_differ() -> None:
    ctx = _base_ctx()
    assert r14_po_numbers_differ(ctx) == []
    ctx.invoice["po_numbers"] = ["4471", "4472"]
    ctx.packing_list["po_numbers"] = ["4471"]
    f = r14_po_numbers_differ(ctx)[0]
    assert f.severity == "warning"
    assert "4472" in f.detail
    ctx.packing_list["po_numbers"] = []
    assert r14_po_numbers_differ(ctx) == []


def test_r15_consignee_vs_buyer() -> None:
    ctx = _base_ctx()
    assert r15_consignee_vs_buyer(ctx) == []
    ctx.packing_list["consignee_name"] = "Unrelated Imports LLC"
    assert r15_consignee_vs_buyer(ctx)[0].severity == "warning"
    ctx.packing_list["consignee_name"] = None
    assert r15_consignee_vs_buyer(ctx) == []


# ------------------------------------------------------------------ R16-R20
def test_r16_invoice_lines_sum() -> None:
    ctx = _base_ctx()
    assert r16_invoice_lines_sum(ctx) == []
    ctx.invoice["line_items"][0]["amount"] = 70000
    assert r16_invoice_lines_sum(ctx)[0].severity == "error"
    ctx.invoice["total_amount"] = None
    assert r16_invoice_lines_sum(ctx) == []


def test_r17_line_arithmetic() -> None:
    ctx = _base_ctx()
    assert r17_line_arithmetic(ctx) == []
    ctx.invoice["line_items"][0]["unit_price"] = 14.0
    assert r17_line_arithmetic(ctx)[0].severity == "warning"
    ctx.invoice["line_items"] = []
    assert r17_line_arithmetic(ctx) == []


def test_r18_line_quantities_sum() -> None:
    ctx = _base_ctx()
    assert r18_line_quantities_sum(ctx) == []
    ctx.invoice["line_items"][0]["quantity"] = 5800
    assert r18_line_quantities_sum(ctx)[0].severity == "error"
    ctx.invoice["total_quantity"] = None
    assert r18_line_quantities_sum(ctx) == []


def test_r19_packing_totals() -> None:
    ctx = _base_ctx()
    assert r19_packing_totals(ctx) == []
    ctx.packing_list["carton_lines"][0]["quantity_pcs"] = 5900
    ctx.packing_list["carton_lines"][0]["gross_weight_kg"] = 1890
    findings = r19_packing_totals(ctx)
    assert any(f.severity == "error" for f in findings)
    assert any(f.severity == "warning" for f in findings)
    ctx.packing_list["carton_lines"] = []
    assert r19_packing_totals(ctx) == []


def test_r20_gross_below_net_weight() -> None:
    ctx = _base_ctx()
    assert r20_gross_below_net_weight(ctx) == []
    ctx.packing_list["gross_weight_kg"] = 1600
    assert r20_gross_below_net_weight(ctx)[0].severity == "error"
    ctx.packing_list["net_weight_kg"] = None
    assert r20_gross_below_net_weight(ctx) == []


# ------------------------------------------------------------------ R21-R22
def test_r21_missing_required_documents() -> None:
    ctx = _base_ctx()
    assert r21_missing_required_documents(ctx) == []
    ctx.confirmed_doc_types = {"invoice"}
    assert [f.value_a for f in r21_missing_required_documents(ctx)] == ["packing_list", "bill_of_lading"]
    assert r21_missing_required_documents(ctx)[0].severity == "warning"
    ctx.shipment["planned_ship_date"] = "2026-12-06"  # within 7 days
    assert r21_missing_required_documents(ctx)[0].severity == "error"
    ctx.shipment["status"] = "shipped"
    assert r21_missing_required_documents(ctx) == []


def test_r22_date_sanity() -> None:
    ctx = _base_ctx()
    assert r22_date_sanity(ctx) == []
    ctx.invoice["invoice_date"] = "2026-12-20"  # > 7 days in future
    assert r22_date_sanity(ctx)[0].severity == "warning"
    ctx.invoice["invoice_date"] = "2026-12-01"
    ctx.lc["expiry_date"] = "2026-11-30"  # expired
    assert r22_date_sanity(ctx)[0].severity == "error"
    ctx.invoice = None
    ctx.lc = None
    assert r22_date_sanity(ctx) == []


# ------------------------------------------------------------------ E2E Scenarios (Section 8.4 & Appendix B)
def test_e2e_scenario_a_clean_shipment_zero_findings() -> None:
    ctx = _base_ctx()
    findings = evaluate_shipment(ctx)
    assert findings == []
    assert compute_shipment_status("in_progress", ctx.confirmed_doc_types, ctx.lc, 0) == "ready_to_ship"


def test_e2e_scenario_b_appendix_b_demo_exact_two_errors_one_warning() -> None:
    demo = _load_demo()
    s1 = demo["shipment_1_clean"]
    s2 = demo["shipment_2_demo"]

    ctx = RuleContext(
        shipment=copy.deepcopy(s2["shipment"]),
        lc=copy.deepcopy(demo["lc"]),
        invoice=copy.deepcopy(s2["invoice"]),
        packing_list=copy.deepcopy(s2["packing_list"]),
        invoice_doc_id="doc-inv-2",
        packing_list_doc_id="doc-pl-2",
        lc_doc_id="doc-lc-1",
        other_invoices_on_lc=[copy.deepcopy(s1["invoice"])],
        confirmed_doc_types={"invoice", "packing_list", "bill_of_lading"},
        today=TODAY,
    )

    findings = evaluate_shipment(ctx)
    errors = [f for f in findings if f.severity == "error"]
    warnings = [f for f in findings if f.severity == "warning"]

    assert {f.rule_id for f in errors} == {"R03", "R13"}
    assert {f.rule_id for f in warnings} == {"R09"}
    assert len(errors) == 2
    assert len(warnings) == 1
    assert compute_shipment_status("in_progress", ctx.confirmed_doc_types, ctx.lc, len(errors)) == "in_progress"


def test_e2e_scenario_c_bengali_party_names_match() -> None:
    ctx = _base_ctx()
    ctx.lc["beneficiary_name"] = "স্যাম্পল গার্মেন্টস লিমিটেড"
    ctx.invoice["seller_name"] = "স্যাম্পল গার্মেন্টস লিমিটেড"
    ctx.lc["applicant_name"] = "নর্থউইন্ড রিটেইল"
    ctx.invoice["buyer_name"] = "নর্থউইন্ড রিটেইল"
    ctx.invoice["consignee_name"] = "নর্থউইন্ড রিটেইল"
    ctx.packing_list["consignee_name"] = "নর্থউইন্ড রিটেইল"

    findings = evaluate_shipment(ctx)
    assert findings == []


def test_rule_context_today_uses_dhaka_date(monkeypatch: pytest.MonkeyPatch) -> None:
    """P10: 20:30 UTC on 31 Dec is already 1 Jan in Dhaka (UTC+6)."""
    from datetime import datetime as real_datetime, timezone

    import app.rules.helpers as helpers

    class FrozenDatetime(real_datetime):
        @classmethod
        def now(cls, tz=None):  # type: ignore[override]
            return real_datetime(2026, 12, 31, 20, 30, tzinfo=timezone.utc).astimezone(tz)

    monkeypatch.setattr(helpers, "datetime", FrozenDatetime)
    assert helpers.dhaka_today().isoformat() == "2027-01-01"


# ------------------------------------------------------------------ Security review P3 / P4 / P10
def test_classify_required_document_shared_cases() -> None:
    cases = json.loads((Path(__file__).parent / "fixtures" / "required_docs_cases.json").read_text("utf-8"))
    for case in cases:
        assert classify_required_document(case["label"]) == case["types"], case["label"]


def test_r21_covers_every_lc_document() -> None:
    ctx = _base_ctx()
    ctx.lc["required_documents"] = [{"document": "Commercial Invoice"}, {"document": "Certificate of Origin"}]
    found = r21_missing_required_documents(ctx)
    assert [f.value_a for f in found] == ["Certificate of Origin"]
    # The waiver (acknowledgement) must survive other documents being confirmed later
    ctx.confirmed_doc_types = {"invoice", "packing_list", "utilization_declaration"}
    assert r21_missing_required_documents(ctx)[0].fingerprint == found[0].fingerprint
    ctx.shipment["manual_checklist"] = {"Certificate of Origin": True}
    assert r21_missing_required_documents(ctx) == []


def test_r21_warns_when_lc_documents_were_not_recorded() -> None:
    ctx = _base_ctx()
    ctx.lc["required_documents"] = []
    assert [f.title for f in r21_missing_required_documents(ctx)] == ["LC required documents are not recorded"]


def test_r22_presentation_deadline() -> None:
    ctx = _base_ctx()
    ctx.shipment["status"] = "shipped"
    ctx.lc["expiry_date"] = "2027-12-31"
    ctx.lc["presentation_days"] = None  # UCP default: 21 days
    ctx.bill_of_lading = {"on_board_date": (TODAY - timedelta(days=10)).isoformat()}
    assert r22_date_sanity(ctx) == []
    ctx.bill_of_lading["on_board_date"] = (TODAY - timedelta(days=21)).isoformat()
    due = r22_date_sanity(ctx)
    assert [f.severity for f in due] == ["warning"]  # last day is still in time
    ctx.bill_of_lading["on_board_date"] = (TODAY - timedelta(days=22)).isoformat()
    assert [f.severity for f in r22_date_sanity(ctx)] == ["error"]
    # LC expiry caps the period
    ctx.bill_of_lading["on_board_date"] = (TODAY - timedelta(days=2)).isoformat()
    ctx.lc["expiry_date"] = (TODAY - timedelta(days=1)).isoformat()
    assert [f.severity for f in r22_date_sanity(ctx)] == ["error"]
    ctx.shipment["status"] = "closed"
    assert r22_date_sanity(ctx) == []


def test_status_not_ready_while_a_warning_is_open() -> None:
    ctx = _base_ctx()
    assert compute_shipment_status("in_progress", ctx.confirmed_doc_types, ctx.lc, 0, 1) == "in_progress"


@pytest.mark.parametrize(("days", "shipped"), [(-5, "2026-12-01"), (10**12, "2026-12-01"), (21, "9999-12-30")])
def test_r22_unusable_presentation_values_are_reported_not_skipped(days: int, shipped: str) -> None:
    ctx = _base_ctx()
    ctx.lc["presentation_days"] = days
    ctx.bill_of_lading = {"on_board_date": shipped}
    assert [f.title for f in r22_date_sanity(ctx)] == ["Presentation deadline cannot be calculated"]
