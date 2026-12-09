"""Validate all 20 synthetic bake-off truth documents against schemas and deterministic rules R01-R28."""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from app.rules.engine import evaluate_shipment
from app.rules.helpers import RuleContext
from app.services.schemas import validate_extracted_payload

TRUTH_PATH = Path(__file__).resolve().parents[2] / "docs" / "bakeoff" / "dummy_docs" / "truth" / "_all.json"


def _load_truth() -> dict[str, dict]:
    return json.loads(TRUTH_PATH.read_text(encoding="utf-8"))


def test_all_20_truth_documents_validate_against_json_schemas() -> None:
    truth = _load_truth()
    assert len(truth) == 20
    for doc_id, payload in truth.items():
        if doc_id.startswith("INV-"):
            doc_type = "invoice"
        elif doc_id.startswith("PL-"):
            doc_type = "packing_list"
        else:
            doc_type = "letter_of_credit"
        errors = validate_extracted_payload(doc_type, payload)
        assert errors == [], f"{doc_id} failed schema validation: {errors}"


def test_linked_set_clean_inv01_pl01_lc01_passes_with_zero_errors() -> None:
    truth = _load_truth()
    ctx = RuleContext(
        shipment={
            "status": "in_progress",
            "planned_ship_date": "2026-12-18",
            "port_of_loading": "Chattogram, Bangladesh",
            "port_of_discharge": "Hamburg, Germany",
            "po_numbers": ["4471"],
        },
        lc=truth["LC-01"],
        invoice=truth["INV-01"],
        packing_list=truth["PL-01"],
        confirmed_doc_types={"invoice", "packing_list"},
        today=date(2026, 12, 10),
    )
    findings = evaluate_shipment(ctx)
    errors = [f for f in findings if f.severity == "error"]
    assert errors == []


def test_linked_set_mismatch_inv02_pl02_lc01_catches_r09_and_r13() -> None:
    truth = _load_truth()
    ctx = RuleContext(
        shipment={
            "status": "in_progress",
            "planned_ship_date": "2026-12-18",
            "port_of_loading": "Chattogram, Bangladesh",
            "port_of_discharge": "Hamburg, Germany",
            "po_numbers": ["4471", "4472"],
        },
        lc=truth["LC-01"],
        invoice=truth["INV-02"],
        packing_list=truth["PL-02"],
        confirmed_doc_types={"invoice", "packing_list"},
        today=date(2026, 12, 10),
    )
    findings = evaluate_shipment(ctx)
    rule_ids = {f.rule_id for f in findings}
    assert "R13" in rule_ids  # 6000 PCS vs 5940 PCS quantity mismatch
    assert "R09" in rule_ids  # INV-02 omits LC number


def test_linked_set_bangla_inv05_pl05_lc04_preserves_bengali_and_checks_rules() -> None:
    truth = _load_truth()
    assert "পদ্মা ফ্যাশনস লিমিটেড" in truth["INV-05"]["seller_name"]
    ctx = RuleContext(
        shipment={
            "status": "in_progress",
            "planned_ship_date": "2026-12-20",
            "port_of_loading": "Chattogram, Bangladesh",
            "port_of_discharge": "Felixstowe, United Kingdom",
            "po_numbers": ["EG-9021"],
        },
        lc=truth["LC-04"],
        invoice=truth["INV-05"],
        packing_list=truth["PL-05"],
        confirmed_doc_types={"invoice", "packing_list"},
        today=date(2026, 12, 10),
    )
    findings = evaluate_shipment(ctx)
    # LC-04 beneficiary is Sample Garments Ltd while INV-05 seller is Padma Fashions Ltd (R07)
    rule_ids = {f.rule_id for f in findings}
    assert "R07" in rule_ids
