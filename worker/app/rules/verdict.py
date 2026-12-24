"""LC verdict: a shipment passes only when everything needed was checked and matched.

Two gates: "ship" (before loading, no bill of lading yet) and "bank" (before presentation, every
LC document). Mirrored for demo mode in web/lib/shipments/verdict.ts; both run
worker/tests/fixtures/verdict_cases.json.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from app.rules.helpers import parse_iso_date

# A blank field means "not checked", which is never a pass.
NEEDED: dict[str, tuple[str, ...]] = {
    "lc": ("lc_number", "amount", "currency", "expiry_date", "latest_shipment_date"),
    "invoice": ("invoice_date", "total_amount", "currency", "lc_number"),
    "packing_list": ("total_quantity",),
    "bill_of_lading": ("on_board_date", "port_of_loading", "port_of_discharge"),
}
DOC_NAMES = {"lc": "LC", "invoice": "invoice", "packing_list": "packing list", "bill_of_lading": "bill of lading"}
DEFAULT_PRESENTATION_DAYS = 21  # UCP 600 14(c)
MAX_PRESENTATION_DAYS = 365


@dataclass
class Verdict:
    result: str  # "pass" | "fail" | "needs_person" | "cannot_tell"
    reasons: list[str]
    present_by: date | None = None


def _present_by(lc: dict[str, Any], bill_of_lading: dict[str, Any] | None) -> tuple[date | None, str | None]:
    """Last day to present, and a problem when the stored values cannot give one."""
    expiry = parse_iso_date(lc.get("expiry_date"))
    on_board = parse_iso_date((bill_of_lading or {}).get("on_board_date"))
    if not on_board or not expiry:
        return expiry, None
    days = lc.get("presentation_days")
    period = DEFAULT_PRESENTATION_DAYS if days is None else int(days)
    try:
        if not 0 <= period <= MAX_PRESENTATION_DAYS:
            raise OverflowError
        return min(on_board + timedelta(days=period), expiry), None
    except OverflowError:
        return expiry, f"Presentation deadline cannot be calculated ({period} days after {on_board.isoformat()})."


def lc_verdict(
    stage: str,
    lc: dict[str, Any] | None,
    docs: dict[str, dict[str, Any]],  # doc_type -> confirmed values
    requirements: list[dict[str, Any]],  # {label, kind, stage, done, waived_reason}
    findings: list[dict[str, Any]],  # {title, severity, status, reason}
    today: date,
) -> Verdict:
    if not lc:
        return Verdict("cannot_tell", ["No LC is linked to this shipment."])

    fail: list[str] = []
    unknown: list[str] = []
    person: list[str] = []

    needed_docs = ["invoice", "packing_list"] + (["bill_of_lading"] if stage == "bank" else [])
    for name in ["lc", *needed_docs]:
        data = lc if name == "lc" else docs.get(name)
        if data is None:
            unknown.append(f"No confirmed {DOC_NAMES[name]}.")
            continue
        for field in NEEDED[name]:
            if data.get(field) in (None, ""):
                unknown.append(f"{DOC_NAMES[name]}: {field.replace('_', ' ')} is blank.")

    # Conditions alone do not make a checklist: the bank examines documents.
    if not any(item.get("kind", "document") == "document" for item in requirements):
        unknown.append("The LC document checklist is empty.")
    for item in requirements:
        if stage == "ship" and item["stage"] == "bank":
            continue
        if not item.get("done") and not item.get("waived_reason"):
            fail.append(f"Missing: {item['label']}")

    for f in findings:
        if f["status"] == "resolved":
            continue
        if f["severity"] == "error":
            fail.append(f["title"])
        elif f["severity"] == "warning" and not (f["status"] == "acknowledged" and f.get("reason")):
            person.append(f["title"])

    present_by, problem = _present_by(lc, docs.get("bill_of_lading"))
    if problem:
        unknown.append(problem)
    if present_by and today > present_by:
        fail.append(f"Last day to present was {present_by.isoformat()}.")

    if fail:
        return Verdict("fail", fail + unknown + person, present_by)
    if unknown:
        return Verdict("cannot_tell", unknown + person, present_by)
    if person:
        return Verdict("needs_person", person, present_by)
    return Verdict("pass", [], present_by)


def inputs_hash(*parts: Any) -> str:
    """Stable fingerprint of everything a verdict was based on."""
    raw = json.dumps(parts, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()
