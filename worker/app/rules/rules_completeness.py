"""Completeness and date-sanity rules (R21-R22) per Section 8.3."""

from __future__ import annotations

import re
from datetime import timedelta

from app.rules.helpers import Finding, RuleContext, parse_iso_date


# LC field 46A wording -> readable document type. Mirrored in web/lib/shipments/required-docs.ts;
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
DOC_LABELS: dict[str, str] = {
    "invoice": "Commercial Invoice",
    "packing_list": "Packing List",
    "bill_of_lading": "Bill of Lading",
    "utilization_declaration": "Utilization Declaration",
}
DEFAULT_PRESENTATION_DAYS = 21
MAX_PRESENTATION_DAYS = 365
PRESENTATION_WARNING_DAYS = 5


def classify_required_document(label: str) -> list[str]:
    """Readable doc types named by one LC required-document line ([] = a person must confirm it)."""
    text = " ".join(label.casefold().split())
    hits = [(m.start(), doc_type) for doc_type, pat in _DOC_PATTERNS if (m := pat.search(text))]
    if not hits:
        return []
    unreadable = _UNREADABLE.search(text)
    if unreadable and unreadable.start() < min(hits)[0]:
        return []
    return [doc_type for _, doc_type in sorted(hits)]


def required_document_labels(lc: dict[str, object] | None) -> list[str]:
    """Trimmed, non-empty document names from the LC's required_documents."""
    req_docs = lc.get("required_documents") if lc else None
    if not isinstance(req_docs, list):
        return []
    raw = [e.get("document") if isinstance(e, dict) else e for e in req_docs]
    return [name for r in raw if (name := str(r or "").strip())]


def required_extractable_doc_types(lc: dict[str, object] | None) -> list[str]:
    """Core doc types (invoice, packing_list) that must be confirmed and cannot be waived (Section 7.5)."""
    needed: list[str] = []
    for label in required_document_labels(lc):
        for doc_type in classify_required_document(label):
            if doc_type in ("invoice", "packing_list") and doc_type not in needed:
                needed.append(doc_type)
    return needed or ["invoice", "packing_list"]


def r21_missing_required_documents(ctx: RuleContext) -> list[Finding]:
    """One finding per LC document that is neither confirmed nor ticked off by a person.

    Acknowledging a finding (note required) is the waiver, so fingerprints must not depend on
    which other documents are confirmed.
    """
    status = str(ctx.shipment.get("status") or "draft")
    if status in ("shipped", "closed"):
        return []

    planned = parse_iso_date(ctx.shipment.get("planned_ship_date"))
    within_7_days = planned is not None and planned <= ctx.today + timedelta(days=7)

    # Emit when shipment is in_progress (has at least one confirmed doc) OR planned ship date is within 7 days
    has_any_confirmed = bool(ctx.confirmed_doc_types) or status == "in_progress"
    if not has_any_confirmed and not within_7_days:
        return []

    sev = "error" if within_7_days else "warning"
    planned_note = f" Planned ship date is {planned.isoformat()}." if planned else ""
    ticked = ctx.shipment.get("manual_checklist")
    ticked = ticked if isinstance(ticked, dict) else {}

    readable = required_extractable_doc_types(ctx.lc)
    manual: list[str] = []
    for label in required_document_labels(ctx.lc):
        types = classify_required_document(label)
        readable.extend(t for t in types if t not in readable)
        if not types and label not in manual:
            manual.append(label)

    findings: list[Finding] = []
    for doc_type in readable:
        if doc_type not in ctx.confirmed_doc_types:
            findings.append(
                Finding(
                    rule_id="R21",
                    severity=sev,
                    title=f"Missing required document: {DOC_LABELS[doc_type]}",
                    detail=f"{DOC_LABELS[doc_type]} has not been confirmed yet for this shipment.{planned_note}",
                    field_a="required_documents",
                    value_a=doc_type,
                )
            )
    for label in manual:
        if ticked.get(label) is not True:
            findings.append(
                Finding(
                    rule_id="R21",
                    severity=sev,
                    title=f"Required document not checked: {label}",
                    detail=f"The LC asks for this document. Tick it in the checklist once you have it.{planned_note}",
                    field_a="required_documents",
                    value_a=label,
                )
            )
    if ctx.lc and not required_document_labels(ctx.lc):
        findings.append(
            Finding(
                rule_id="R21",
                severity="warning",
                title="LC required documents are not recorded",
                detail="No required documents were captured from the LC, so completeness cannot be checked.",
                field_a="required_documents",
                value_a="not recorded",
                doc_b=ctx.lc_doc_id,
            )
        )
    return findings


def _presentation_deadline(ctx: RuleContext) -> list[Finding]:
    """UCP 600 14(c): present within the LC period (default 21 days) after shipment, and before expiry."""
    if not ctx.lc or not ctx.bill_of_lading or str(ctx.shipment.get("status") or "") == "closed":
        return []
    shipped = parse_iso_date(ctx.bill_of_lading.get("on_board_date")) or parse_iso_date(
        ctx.bill_of_lading.get("bl_date")
    )
    if not shipped:
        return []
    days = ctx.lc.get("presentation_days")
    period = int(days) if days is not None else DEFAULT_PRESENTATION_DAYS
    try:
        if not 0 <= period <= MAX_PRESENTATION_DAYS:
            raise OverflowError
        deadline = shipped + timedelta(days=period)
    except OverflowError:
        # Never skip the check silently, and never let one bad value abort the whole run.
        return [
            Finding(
                rule_id="R22",
                severity="error",
                title="Presentation deadline cannot be calculated",
                detail=f"Check the B/L date ({shipped.isoformat()}) and the LC presentation period ({period} days).",
                doc_a=ctx.bill_of_lading_doc_id,
                field_a="on_board_date",
                value_a=shipped.isoformat(),
                doc_b=ctx.lc_doc_id,
                field_b="presentation_days",
                value_b=str(period),
            )
        ]
    expiry = parse_iso_date(ctx.lc.get("expiry_date"))
    if expiry and expiry < deadline:
        deadline = expiry
    left = (deadline - ctx.today).days
    if left > PRESENTATION_WARNING_DAYS:
        return []
    passed = left < 0
    return [
        Finding(
            rule_id="R22",
            severity="error" if passed else "warning",
            title="Presentation deadline has passed" if passed else "Presentation deadline is close",
            detail=(
                f"Shipped on {shipped.isoformat()}; the last day to present documents is {deadline.isoformat()} "
                f"({period} days after shipment, or LC expiry if earlier)."
            ),
            doc_a=ctx.bill_of_lading_doc_id,
            field_a="on_board_date",
            value_a=shipped.isoformat(),
            doc_b=ctx.lc_doc_id,
            field_b="presentation_deadline",
            value_b=f"{deadline.isoformat()} ({'passed' if passed else 'due soon'})",
        )
    ]


def r22_date_sanity(ctx: RuleContext) -> list[Finding]:
    findings: list[Finding] = []
    status = str(ctx.shipment.get("status") or "draft")

    if ctx.invoice:
        inv_date = parse_iso_date(ctx.invoice.get("invoice_date"))
        if inv_date:
            if inv_date > ctx.today + timedelta(days=7):
                findings.append(
                    Finding(
                        rule_id="R22",
                        severity="warning",
                        title="Invoice date is more than 7 days in the future",
                        detail=f"Invoice date {inv_date.isoformat()} is more than 7 days after today ({ctx.today.isoformat()}).",
                        doc_a=ctx.invoice_doc_id,
                        field_a="invoice_date",
                        value_a=inv_date.isoformat(),
                    )
                )
            elif inv_date < ctx.today - timedelta(days=365):
                findings.append(
                    Finding(
                        rule_id="R22",
                        severity="warning",
                        title="Invoice date is more than 1 year in the past",
                        detail=f"Invoice date {inv_date.isoformat()} is more than 365 days before today ({ctx.today.isoformat()}).",
                        doc_a=ctx.invoice_doc_id,
                        field_a="invoice_date",
                        value_a=inv_date.isoformat(),
                    )
                )

    if ctx.lc and status not in ("shipped", "closed"):
        exp_date = parse_iso_date(ctx.lc.get("expiry_date"))
        if exp_date and exp_date < ctx.today:
            findings.append(
                Finding(
                    rule_id="R22",
                    severity="error",
                    title="LC has expired",
                    detail=f"Linked LC expired on {exp_date.isoformat()} (today is {ctx.today.isoformat()}).",
                    doc_b=ctx.lc_doc_id,
                    field_b="expiry_date",
                    value_b=exp_date.isoformat(),
                )
            )

    findings.extend(_presentation_deadline(ctx))
    return findings
