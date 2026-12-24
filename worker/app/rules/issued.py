"""Compares an uploaded invoice or packing list with the version issued from the order."""

from __future__ import annotations

from typing import Any

from app.rules.helpers import Finding, money_close, norm_id, to_decimal

# field -> how to compare it. Reported under the existing rules for that document pair.
_FIELDS: dict[str, tuple[str, tuple[tuple[str, str], ...]]] = {
    "invoice": (
        "R12",
        (
            ("invoice_number", "id"),
            ("invoice_date", "id"),
            ("lc_number", "id"),
            ("currency", "id"),
            ("total_amount", "number"),
            ("total_quantity", "number"),
        ),
    ),
    "packing_list": (
        "R19",
        (
            ("total_quantity", "number"),
            ("total_cartons", "number"),
            ("net_weight_kg", "number"),
            ("gross_weight_kg", "number"),
        ),
    ),
}


def _same(kind: str, a: Any, b: Any) -> bool:
    if kind == "number":
        return to_decimal(a) is not None and to_decimal(b) is not None and money_close(a, b, 0.01)
    return norm_id(str(a or "")) == norm_id(str(b or ""))


def compare_with_issued(
    client: Any,
    company_id: str,
    shipment_id: str,
    current: dict[str, tuple[dict[str, Any] | None, dict[str, Any] | None]],
) -> list[Finding]:
    """Errors for each value that differs from the latest issued version of the same document."""
    res = (
        client.table("issued_documents")
        .select("kind, version, document_id, frozen_values")
        .eq("company_id", company_id)
        .eq("shipment_id", shipment_id)
        .order("created_at", desc=True)
        .execute()
    )
    findings: list[Finding] = []
    seen: set[str] = set()
    for issued in res.data or []:
        kind = str(issued["kind"])
        doc, values = current.get(kind, (None, None))
        if kind in seen or not doc or not values:
            continue
        seen.add(kind)
        if str(doc["id"]) == str(issued.get("document_id")):
            continue  # the issued version itself is the one being checked
        rule_id, fields = _FIELDS[kind]
        for field, how in fields:
            ours = issued["frozen_values"].get(field)
            theirs = values.get(field)
            if ours in (None, "") or _same(how, ours, theirs):
                continue
            label = kind.replace("_", " ")
            findings.append(
                Finding(
                    rule_id=rule_id,
                    severity="error",
                    title=f"Uploaded {label} differs from the issued version: {field.replace('_', ' ')}",
                    detail=f"Version {issued['version']} was issued with {ours}, but the uploaded copy shows {theirs if theirs not in (None, '') else 'nothing'}.",
                    doc_a=str(doc["id"]),
                    field_a=field,
                    value_a=None if theirs is None else str(theirs),
                    doc_b=str(issued["document_id"]) if issued.get("document_id") else None,
                    field_b=field,
                    value_b=str(ours),
                )
            )
    return findings
