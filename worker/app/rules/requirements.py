"""Turns the LC's document clause (46A) and conditions (47A) into shipment checklist rows."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

# LC 46A wording -> readable document type. Mirrored in web/lib/shipments/required-docs.ts;
# both sides are tested against worker/tests/fixtures/required_docs_cases.json.
_DOC_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("invoice", re.compile(r"\binvoices?\b")),
    ("packing_list", re.compile(r"\bpacking\b")),
    ("bill_of_lading", re.compile(r"\blading\b|\bb/l\b|\bair ?way ?bills?\b|\bawb\b")),
    ("utilization_declaration", re.compile(r"\butili[sz]ation declaration\b|\bud\b")),
)
# Documents we cannot read. When one of these is named first, any "invoice" or "B/L" after it
# is only a reference (e.g. "Insurance policy for 110% of invoice value").
_UNREADABLE = re.compile(
    r"\bcertificates?\b|\binsurance\b|\bpolicy\b|\bstatement\b|\bdrafts?\b"
    r"|\bbills? of exchange\b|\bshipping advice\b|\bcourier\b"
)
SHIP_STAGE_TYPES = ("invoice", "packing_list")


def classify_required_document(label: str) -> list[str]:
    """Readable doc types named by one LC required-document line ([] = we cannot read it)."""
    text = " ".join(label.casefold().split())
    hits = [(m.start(), doc_type) for doc_type, pat in _DOC_PATTERNS if (m := pat.search(text))]
    if not hits:
        return []
    unreadable = _UNREADABLE.search(text)
    if unreadable and unreadable.start() < min(hits)[0]:
        return []
    return [doc_type for _, doc_type in sorted(hits)]


def requirement_rows(lc: dict[str, Any] | None) -> list[dict[str, Any]]:
    """Checklist rows the LC asks for, unique by (kind, label)."""
    rows: dict[tuple[str, str], dict[str, Any]] = {}
    documents = lc.get("required_documents") if lc else None
    for entry in documents if isinstance(documents, list) else []:
        item = entry if isinstance(entry, dict) else {"document": entry}
        label = str(item.get("document") or "").strip()
        if not label:
            continue
        types: list[str | None] = list(classify_required_document(label)) or [None]
        for doc_type in types:
            row_label = label if len(types) == 1 else f"{label} ({str(doc_type).replace('_', ' ')})"
            rows.setdefault(
                ("document", row_label),
                {
                    "kind": "document",
                    "label": row_label,
                    "stage": "ship" if doc_type in SHIP_STAGE_TYPES else "bank",
                    "doc_type": doc_type,
                    "originals": item.get("originals"),
                    "copies": item.get("copies"),
                },
            )
    conditions = lc.get("additional_conditions") if lc else None
    for entry in conditions if isinstance(conditions, list) else []:
        label = str(entry or "").strip()
        if label:
            rows.setdefault(
                ("condition", label),
                {"kind": "condition", "label": label, "stage": "bank", "doc_type": None, "originals": None, "copies": None},
            )
    return list(rows.values())


def sync_requirements(
    client: Any, company_id: str, shipment_id: str, lc: dict[str, Any] | None, confirmed: dict[str, str]
) -> list[dict[str, Any]]:
    """Bring the stored checklist in line with the LC and the confirmed documents.

    ``confirmed`` maps document id -> doc_type for this shipment. Returns rows with ``done`` set.
    Rows a person added are never removed; a changed LC line comes back as a new, open row.
    """
    table = client.table("shipment_requirements")
    res = table.select("*").eq("company_id", company_id).eq("shipment_id", shipment_id).execute()
    stored = {(r["kind"], r["label"]): r for r in (res.data or [])}
    wanted = {(r["kind"], r["label"]): r for r in requirement_rows(lc)}

    for key, row in list(stored.items()):
        if row.get("source") == "lc" and key not in wanted:
            client.table("shipment_requirements").delete().eq("id", row["id"]).execute()
            del stored[key]

    for key, want in wanted.items():
        have = stored.get(key)
        if have is None:
            new = {**want, "company_id": company_id, "shipment_id": shipment_id, "source": "lc"}
            created = client.table("shipment_requirements").insert(new).execute()
            stored[key] = {**new, **(created.data[0] if created.data else {})}
        elif have.get("source") == "lc" and any(have.get(f) != want[f] for f in ("originals", "copies", "doc_type", "stage")):
            # The LC now asks for something different under the same name: a person must look again.
            patch = {
                **{f: want[f] for f in ("originals", "copies", "doc_type", "stage")},
                "document_id": None, "done_by": None, "done_at": None, "waived_reason": None, "waived_by": None,
            }
            client.table("shipment_requirements").update(patch).eq("id", have["id"]).execute()
            stored[key] = {**have, **patch}

    latest_by_type: dict[str, str] = {}
    for doc_id, doc_type in confirmed.items():  # newest first
        latest_by_type.setdefault(doc_type, doc_id)

    result: list[dict[str, Any]] = []
    for row in stored.values():
        if row["kind"] == "document":
            doc_id = row.get("document_id")
            if row.get("doc_type"):  # readable: always follows the latest confirmed document
                doc_id = latest_by_type.get(str(row["doc_type"]))
            elif doc_id not in confirmed:
                doc_id = None
            done = doc_id is not None
            if doc_id != row.get("document_id") or done != bool(row.get("done_at")):
                patch = {
                    "document_id": doc_id,
                    "done_at": datetime.now(timezone.utc).isoformat() if done else None,
                    "done_by": row.get("done_by") if done else None,
                }
                client.table("shipment_requirements").update(patch).eq("id", row["id"]).execute()
                row = {**row, **patch}
        result.append({**row, "done": bool(row.get("done_at"))})
    return result
