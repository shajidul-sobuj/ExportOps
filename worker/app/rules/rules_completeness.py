"""Completeness and date-sanity rules (R21-R22) per Section 8.3."""

from __future__ import annotations

from datetime import timedelta

from app.rules.helpers import Finding, RuleContext, parse_iso_date


DOC_LABELS: dict[str, str] = {"invoice": "Commercial Invoice", "packing_list": "Packing List"}


def r21_missing_required_documents(ctx: RuleContext) -> list[Finding]:
    """Missing invoice or packing list: every shipment needs both before loading.

    All other LC documents live in shipment_requirements and are judged by the bank gate
    (app/rules/verdict.py), because a B/L or certificate cannot exist before sailing.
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

    return [
        Finding(
            rule_id="R21",
            severity="error" if within_7_days else "warning",
            title=f"Missing required document: {label}",
            detail=(
                f"{label} has not been confirmed yet for this shipment."
                + (f" Planned ship date is {planned.isoformat()}." if planned else "")
            ),
            field_a="required_documents",
            value_a=doc_type,
        )
        for doc_type, label in DOC_LABELS.items()
        if doc_type not in ctx.confirmed_doc_types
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

    return findings
