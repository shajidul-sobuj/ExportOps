"""Tests for Bill of Lading & Utilization Declaration schemas, postprocessing, and rules R24-R28."""

from __future__ import annotations

from datetime import date

from app.rules.engine import evaluate_shipment
from app.rules.helpers import RuleContext
from app.rules.rules_shipping_ud import (
    r24_bl_after_latest_shipment,
    r25_bl_port_mismatch,
    r26_bl_vs_packing_list_totals,
    r27_bl_lc_and_clean_status,
    r28_ud_validity_and_lc_match,
)
from app.services.postprocess import postprocess_extraction
from app.services.schemas import get_schema, validate_extracted_payload


def test_bl_and_ud_schemas_load_and_validate() -> None:
    bl_schema = get_schema("bill_of_lading")
    ud_schema = get_schema("utilization_declaration")
    assert bl_schema["title"] == "BillOfLading"
    assert ud_schema["title"] == "UtilizationDeclaration"

    bl_payload = {
        "bl_number": "MAEU24109876",
        "bl_date": "2026-12-10",
        "on_board_date": "2026-12-10",
        "shipper_name": "Sample Garments Ltd",
        "consignee_name": "TO ORDER OF COMMERZBANK AG",
        "notify_party": "Northwind Retail GmbH",
        "vessel_name": "MV BENGAL STAR",
        "voyage_number": "V2612",
        "port_of_loading": "Chattogram, Bangladesh",
        "port_of_discharge": "Hamburg, Germany",
        "lc_number": "LC-2026-0457",
        "po_numbers": ["4471"],
        "total_cartons": 240,
        "gross_weight_kg": 4200.5,
        "container_numbers": ["MSKU1234567"],
        "freight_terms": "Freight Collect",
        "is_clean_on_board": True,
        "extraction_warnings": [],
    }
    assert validate_extracted_payload("bill_of_lading", bl_payload) == []

    ud_payload = {
        "ud_number": "UD/BGMEA/2026/1045",
        "issue_date": "2026-11-01",
        "expiry_date": "2027-02-28",
        "issuer": "BGMEA",
        "exporter_name": "Sample Garments Ltd",
        "lc_number": "LC-2026-0457",
        "material_description": "100% Cotton Knitted Fabric",
        "allowed_qty": 15000,
        "unit": "KG",
        "garment_qty": 12000,
        "extraction_warnings": [],
    }
    assert validate_extracted_payload("utilization_declaration", ud_payload) == []


def test_postprocess_normalises_bl_and_ud_fields() -> None:
    bl_clean, _ = postprocess_extraction(
        "bill_of_lading",
        {
            "bl_number": "BL-২০২৬-৯৯",
            "on_board_date": "12 Dec 2026",
            "total_cartons": "২৪০",
            "gross_weight_kg": "4,200.5",
            "container_numbers": ["MSKU১২৩৪"],
            "port_of_loading": "Chattogram",
            "port_of_discharge": "Hamburg",
        },
        today=date(2026, 12, 10),
    )
    assert bl_clean["bl_number"] == "BL-2026-99"
    assert bl_clean["on_board_date"] == "2026-12-12"
    assert bl_clean["total_cartons"] == 240
    assert bl_clean["gross_weight_kg"] == 4200.5
    assert bl_clean["container_numbers"] == ["MSKU1234"]

    ud_clean, _ = postprocess_extraction(
        "utilization_declaration",
        {
            "ud_number": "UD-২০২৬-০১",
            "issuer": "BGMEA",
            "lc_number": "LC-2026-0457",
            "allowed_qty": "15,000",
            "expiry_date": "28/02/2027",
        },
        today=date(2026, 12, 10),
    )
    assert ud_clean["ud_number"] == "UD-2026-01"
    assert ud_clean["allowed_qty"] == 15000
    assert ud_clean["expiry_date"] == "2027-02-28"


def test_r24_bl_after_latest_shipment() -> None:
    lc = {"latest_shipment_date": "2026-12-20"}
    assert r24_bl_after_latest_shipment(
        RuleContext(shipment={}, lc=lc, bill_of_lading={"on_board_date": "2026-12-18"})
    ) == []
    assert r24_bl_after_latest_shipment(
        RuleContext(shipment={}, lc=lc, bill_of_lading={"on_board_date": None})
    ) == []
    findings = r24_bl_after_latest_shipment(
        RuleContext(shipment={}, lc=lc, bill_of_lading={"on_board_date": "2026-12-24"})
    )
    assert len(findings) == 1
    assert findings[0].rule_id == "R24"
    assert findings[0].severity == "error"


def test_r25_bl_port_mismatch() -> None:
    lc = {"port_of_loading": "Chattogram, Bangladesh", "port_of_discharge": "Hamburg, Germany"}
    assert r25_bl_port_mismatch(
        RuleContext(
            shipment={},
            lc=lc,
            bill_of_lading={"port_of_loading": "Port of Chattogram", "port_of_discharge": "Hamburg"},
        )
    ) == []
    assert r25_bl_port_mismatch(RuleContext(shipment={}, lc=lc, bill_of_lading={})) == []
    findings = r25_bl_port_mismatch(
        RuleContext(
            shipment={},
            lc=lc,
            bill_of_lading={"port_of_loading": "Mongla", "port_of_discharge": "Rotterdam"},
        )
    )
    assert len(findings) == 2
    assert all(f.rule_id == "R25" and f.severity == "error" for f in findings)


def test_r26_bl_vs_packing_list_totals() -> None:
    pl = {"total_cartons": 240, "gross_weight_kg": 4000}
    assert r26_bl_vs_packing_list_totals(
        RuleContext(shipment={}, packing_list=pl, bill_of_lading={"total_cartons": 240, "gross_weight_kg": 4050})
    ) == []
    assert r26_bl_vs_packing_list_totals(
        RuleContext(shipment={}, packing_list=pl, bill_of_lading={"total_cartons": None, "gross_weight_kg": None})
    ) == []
    findings = r26_bl_vs_packing_list_totals(
        RuleContext(shipment={}, packing_list=pl, bill_of_lading={"total_cartons": 235, "gross_weight_kg": 4300})
    )
    assert len(findings) == 2
    assert all(f.rule_id == "R26" and f.severity == "error" for f in findings)


def test_r27_bl_lc_and_clean_status() -> None:
    lc = {"lc_number": "LC-2026-0457"}
    assert r27_bl_lc_and_clean_status(
        RuleContext(
            shipment={},
            lc=lc,
            bill_of_lading={"is_clean_on_board": True, "lc_number": "LC 2026/0457"},
        )
    ) == []
    findings = r27_bl_lc_and_clean_status(
        RuleContext(
            shipment={},
            lc=lc,
            bill_of_lading={"is_clean_on_board": False, "lc_number": "LC-9999"},
        )
    )
    assert len(findings) == 2
    assert all(f.rule_id == "R27" and f.severity == "warning" for f in findings)


def test_r28_ud_validity_and_lc_match() -> None:
    lc = {"lc_number": "LC-2026-0457"}
    ship = {"planned_ship_date": "2026-12-20"}
    assert r28_ud_validity_and_lc_match(
        RuleContext(
            shipment=ship,
            lc=lc,
            utilization_declaration={"expiry_date": "2027-01-15", "lc_number": "LC-2026-0457"},
        )
    ) == []
    assert r28_ud_validity_and_lc_match(
        RuleContext(shipment=ship, lc=lc, utilization_declaration={"expiry_date": None, "lc_number": None})
    ) == []
    findings = r28_ud_validity_and_lc_match(
        RuleContext(
            shipment=ship,
            lc=lc,
            utilization_declaration={"expiry_date": "2026-12-10", "lc_number": "LC-OTHER"},
        )
    )
    assert len(findings) == 2
    assert all(f.rule_id == "R28" and f.severity == "warning" for f in findings)


def test_r28_ud_over_balance_check() -> None:
    # Passing: within allowed balance
    assert (
        r28_ud_validity_and_lc_match(
            RuleContext(
                shipment={},
                ud_balances=[
                    {"reference_no": "UD-2026-01", "allowed_qty": 1000, "used": 850, "unit": "KG"}
                ],
            )
        )
        == []
    )
    # Null / missing quantities produce no finding
    assert (
        r28_ud_validity_and_lc_match(
            RuleContext(
                shipment={},
                ud_balances=[
                    {"reference_no": "UD-2026-01", "allowed_qty": None, "used": None, "unit": "KG"}
                ],
            )
        )
        == []
    )
    # Failing: exceeded balance produces R28 warning with deterministic fingerprint
    findings = r28_ud_validity_and_lc_match(
        RuleContext(
            shipment={},
            ud_balances=[
                {"reference_no": "UD-2026-01", "allowed_qty": 1000, "used": 1250.5, "unit": "KG"}
            ],
        )
    )
    assert len(findings) == 1
    assert findings[0].rule_id == "R28"
    assert findings[0].severity == "warning"
    assert findings[0].field_a == "bond_utilizations.qty_used"
    assert findings[0].value_a == "UD UD-2026-01: 1250.5 KG"
    assert findings[0].value_b == "1000 KG"
    assert "exceeded by 250.5 KG" in findings[0].detail


def test_evaluate_shipment_includes_r24_to_r28() -> None:
    ctx = RuleContext(
        shipment={"status": "in_progress", "planned_ship_date": "2026-12-25"},
        lc={
            "lc_number": "LC-2026-0457",
            "latest_shipment_date": "2026-12-20",
            "port_of_loading": "Chattogram",
            "port_of_discharge": "Hamburg",
        },
        packing_list={"total_cartons": 100, "gross_weight_kg": 1000},
        bill_of_lading={
            "on_board_date": "2026-12-22",
            "port_of_loading": "Chattogram",
            "port_of_discharge": "Hamburg",
            "total_cartons": 95,
            "gross_weight_kg": 1000,
            "is_clean_on_board": True,
            "lc_number": "LC-2026-0457",
        },
        utilization_declaration={"expiry_date": "2026-12-10", "lc_number": "LC-2026-0457"},
        confirmed_doc_types={"invoice", "packing_list", "bill_of_lading", "utilization_declaration"},
        today=date(2026, 12, 15),
    )
    rule_ids = {f.rule_id for f in evaluate_shipment(ctx)}
    assert {"R24", "R26", "R28"}.issubset(rule_ids)
