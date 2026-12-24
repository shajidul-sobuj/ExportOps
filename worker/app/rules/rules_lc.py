"""Invoice vs LC discrepancy rules (R01-R11 and R23) per Section 8.3."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from app.rules.helpers import (
    Finding,
    RuleContext,
    fmt_money,
    name_score,
    norm_id,
    parse_iso_date,
    ports_match,
    to_decimal,
)


def r01_currency_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_curr = ctx.invoice.get("currency")
    lc_curr = ctx.lc.get("currency")
    if not inv_curr or not lc_curr:
        return []
    if str(inv_curr).upper() != str(lc_curr).upper():
        return [
            Finding(
                rule_id="R01",
                severity="error",
                title="Invoice currency differs from LC",
                detail=f"Invoice currency {inv_curr} does not match LC currency {lc_curr}.",
                doc_a=ctx.invoice_doc_id,
                field_a="currency",
                value_a=str(inv_curr),
                doc_b=ctx.lc_doc_id,
                field_b="currency",
                value_b=str(lc_curr),
            )
        ]
    return []


def r02_invoice_amount_above_lc(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_amt = to_decimal(ctx.invoice.get("total_amount"))
    lc_amt = to_decimal(ctx.lc.get("amount"))
    if inv_amt is None or lc_amt is None:
        return []
    tol_plus = to_decimal(ctx.lc.get("tol_plus")) or Decimal("0")
    max_amt = lc_amt * (Decimal("1") + tol_plus / Decimal("100"))
    curr = ctx.lc.get("currency") or ctx.invoice.get("currency")

    if inv_amt > max_amt:
        return [
            Finding(
                rule_id="R02",
                severity="error",
                title="Invoice amount exceeds LC limit",
                detail=(
                    f"Invoice total {fmt_money(inv_amt, curr)} exceeds LC amount "
                    f"{fmt_money(lc_amt, curr)} (+{tol_plus}% tolerance = {fmt_money(max_amt, curr)})."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_amount",
                value_a=fmt_money(inv_amt, curr),
                doc_b=ctx.lc_doc_id,
                field_b="amount",
                value_b=fmt_money(max_amt, curr),
            )
        ]
    if inv_amt > lc_amt:
        return [
            Finding(
                rule_id="R02",
                severity="warning",
                title="Invoice uses LC tolerance",
                detail=(
                    f"Invoice total {fmt_money(inv_amt, curr)} is above base LC amount "
                    f"{fmt_money(lc_amt, curr)} but within +{tol_plus}% tolerance ({fmt_money(max_amt, curr)})."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_amount",
                value_a=fmt_money(inv_amt, curr),
                doc_b=ctx.lc_doc_id,
                field_b="amount",
                value_b=fmt_money(lc_amt, curr),
            )
        ]
    return []


def r03_cumulative_lc_use(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_amt = to_decimal(ctx.invoice.get("total_amount"))
    lc_amt = to_decimal(ctx.lc.get("amount"))
    lc_curr = ctx.lc.get("currency")
    inv_curr = ctx.invoice.get("currency")
    if inv_amt is None or lc_amt is None:
        return []
    if lc_curr and inv_curr and str(lc_curr).upper() != str(inv_curr).upper():
        return []

    others_sum = Decimal("0")
    for other in ctx.other_invoices_on_lc:
        other_curr = other.get("currency")
        if lc_curr and other_curr and str(other_curr).upper() != str(lc_curr).upper():
            continue
        amt = to_decimal(other.get("total_amount"))
        if amt is not None:
            others_sum += amt

    # Only emit R03 when cumulative usage includes other invoices, or if total > limit even on single invoice when others exist
    cumulative = others_sum + inv_amt
    if others_sum == Decimal("0"):
        return []

    tol_plus = to_decimal(ctx.lc.get("tol_plus")) or Decimal("0")
    max_amt = lc_amt * (Decimal("1") + tol_plus / Decimal("100"))
    remaining_with_tol = max_amt - cumulative
    curr = lc_curr or inv_curr

    if cumulative > max_amt:
        return [
            Finding(
                rule_id="R03",
                severity="error",
                title="Cumulative LC use exceeds limit",
                detail=(
                    f"Cumulative invoices {fmt_money(cumulative, curr)} exceed LC limit "
                    f"{fmt_money(max_amt, curr)} (remaining balance: {fmt_money(remaining_with_tol, curr)})."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_amount",
                value_a=fmt_money(cumulative, curr),
                doc_b=ctx.lc_doc_id,
                field_b="amount",
                value_b=fmt_money(max_amt, curr),
            )
        ]
    if cumulative > lc_amt:
        return [
            Finding(
                rule_id="R03",
                severity="warning",
                title="Cumulative LC use enters tolerance band",
                detail=(
                    f"Cumulative invoices {fmt_money(cumulative, curr)} exceed base LC amount "
                    f"{fmt_money(lc_amt, curr)} (remaining incl. tolerance: {fmt_money(remaining_with_tol, curr)})."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_amount",
                value_a=fmt_money(cumulative, curr),
                doc_b=ctx.lc_doc_id,
                field_b="amount",
                value_b=fmt_money(lc_amt, curr),
            )
        ]
    return []


def r04_invoice_after_lc_expiry(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_date = parse_iso_date(ctx.invoice.get("invoice_date"))
    exp_date = parse_iso_date(ctx.lc.get("expiry_date"))
    if not inv_date or not exp_date:
        return []
    if inv_date > exp_date:
        return [
            Finding(
                rule_id="R04",
                severity="error",
                title="Invoice date is after LC expiry",
                detail=f"Invoice date {inv_date.isoformat()} is after LC expiry date {exp_date.isoformat()}.",
                doc_a=ctx.invoice_doc_id,
                field_a="invoice_date",
                value_a=inv_date.isoformat(),
                doc_b=ctx.lc_doc_id,
                field_b="expiry_date",
                value_b=exp_date.isoformat(),
            )
        ]
    return []


def r05_after_latest_shipment_date(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc:
        return []
    latest_ship = parse_iso_date(ctx.lc.get("latest_shipment_date"))
    if not latest_ship:
        return []

    inv_date = parse_iso_date(ctx.invoice.get("invoice_date")) if ctx.invoice else None
    planned_date = parse_iso_date(ctx.shipment.get("planned_ship_date"))

    candidates: list[tuple[str, str, date]] = []
    if inv_date:
        candidates.append(("invoice_date", "Invoice date", inv_date))
    if planned_date:
        candidates.append(("planned_ship_date", "Planned ship date", planned_date))
    if not candidates:
        return []

    trigger_field, trigger_label, max_date = max(candidates, key=lambda c: c[2])
    if max_date > latest_ship:
        return [
            Finding(
                rule_id="R05",
                severity="error",
                title="Shipment date exceeds LC latest shipment date",
                detail=(
                    f"{trigger_label} ({max_date.isoformat()}) is after LC latest shipment date "
                    f"({latest_ship.isoformat()})."
                ),
                doc_a=ctx.invoice_doc_id if trigger_field == "invoice_date" else None,
                field_a=trigger_field,
                value_a=max_date.isoformat(),
                doc_b=ctx.lc_doc_id,
                field_b="latest_shipment_date",
                value_b=latest_ship.isoformat(),
            )
        ]
    return []


def r06_invoice_before_lc_issue(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_date = parse_iso_date(ctx.invoice.get("invoice_date"))
    issue_date = parse_iso_date(ctx.lc.get("issue_date"))
    if not inv_date or not issue_date:
        return []
    if inv_date < issue_date:
        # UCP 600 Art. 14(i): a document may be dated before the LC issue date, so this is
        # information only (P2). Banks refuse it only when the LC terms forbid it.
        return [
            Finding(
                rule_id="R06",
                severity="info",
                title="Invoice date is before LC issue date",
                detail=(
                    f"Invoice date {inv_date.isoformat()} predates LC issue date {issue_date.isoformat()}. "
                    "UCP 600 Art. 14(i) allows this unless the LC terms forbid it; check the LC conditions."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="invoice_date",
                value_a=inv_date.isoformat(),
                doc_b=ctx.lc_doc_id,
                field_b="issue_date",
                value_b=issue_date.isoformat(),
            )
        ]
    return []


def r07_beneficiary_vs_seller(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    beneficiary = ctx.lc.get("beneficiary_name")
    seller = ctx.invoice.get("seller_name")
    if not beneficiary or not seller:
        return []
    score = name_score(str(beneficiary), str(seller))
    if score >= 90.0:
        return []
    sev = "error" if score < 80.0 else "warning"
    return [
        Finding(
            rule_id="R07",
            severity=sev,
            title="Seller name differs from LC beneficiary",
            detail=f"Invoice seller '{seller}' vs LC beneficiary '{beneficiary}' (similarity {score:.0f}%).",
            doc_a=ctx.invoice_doc_id,
            field_a="seller_name",
            value_a=str(seller),
            doc_b=ctx.lc_doc_id,
            field_b="beneficiary_name",
            value_b=str(beneficiary),
        )
    ]


def r08_applicant_vs_buyer(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    applicant = ctx.lc.get("applicant_name")
    buyer = ctx.invoice.get("buyer_name")
    if not applicant or not buyer:
        return []
    score = name_score(str(applicant), str(buyer))
    if score >= 90.0:
        return []
    sev = "error" if score < 80.0 else "warning"
    return [
        Finding(
            rule_id="R08",
            severity=sev,
            title="Buyer name differs from LC applicant",
            detail=f"Invoice buyer '{buyer}' vs LC applicant '{applicant}' (similarity {score:.0f}%).",
            doc_a=ctx.invoice_doc_id,
            field_a="buyer_name",
            value_a=str(buyer),
            doc_b=ctx.lc_doc_id,
            field_b="applicant_name",
            value_b=str(applicant),
        )
    ]


def r09_lc_number_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    lc_num = ctx.lc.get("lc_number")
    if not lc_num:
        return []
    inv_lc_num = ctx.invoice.get("lc_number")
    if not inv_lc_num or not str(inv_lc_num).strip():
        return [
            Finding(
                rule_id="R09",
                severity="warning",
                title="Invoice does not quote the LC number",
                detail=f"Invoice is missing the LC reference number ({lc_num}).",
                doc_a=ctx.invoice_doc_id,
                field_a="lc_number",
                value_a="null",
                doc_b=ctx.lc_doc_id,
                field_b="lc_number",
                value_b=str(lc_num),
            )
        ]
    if norm_id(str(inv_lc_num)) != norm_id(str(lc_num)):
        return [
            Finding(
                rule_id="R09",
                severity="error",
                title="Invoice LC number differs from linked LC",
                detail=f"Invoice quotes LC '{inv_lc_num}', expected '{lc_num}'.",
                doc_a=ctx.invoice_doc_id,
                field_a="lc_number",
                value_a=str(inv_lc_num),
                doc_b=ctx.lc_doc_id,
                field_b="lc_number",
                value_b=str(lc_num),
            )
        ]
    return []


def r10_incoterm_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    inv_term = ctx.invoice.get("incoterm")
    lc_term = ctx.lc.get("incoterm")
    if not inv_term or not lc_term:
        return []
    inv_tok = str(inv_term).strip().split()[0].upper()
    lc_tok = str(lc_term).strip().split()[0].upper()
    if inv_tok != lc_tok:
        return [
            Finding(
                rule_id="R10",
                severity="warning",
                title="Incoterm differs from LC",
                detail=f"Invoice incoterm '{inv_term}' differs from LC incoterm '{lc_term}'.",
                doc_a=ctx.invoice_doc_id,
                field_a="incoterm",
                value_a=str(inv_term),
                doc_b=ctx.lc_doc_id,
                field_b="incoterm",
                value_b=str(lc_term),
            )
        ]
    return []


def r11_port_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    findings: list[Finding] = []
    for field_name, label in (
        ("port_of_loading", "Port of loading"),
        ("port_of_discharge", "Port of discharge"),
    ):
        inv_port = ctx.invoice.get(field_name)
        lc_port = ctx.lc.get(field_name)
        if not inv_port or not lc_port:
            continue
        if not ports_match(str(inv_port), str(lc_port)):
            findings.append(
                Finding(
                    rule_id="R11",
                    severity="warning",
                    title=f"{label} differs from LC",
                    detail=f"Invoice {label.lower()} '{inv_port}' differs from LC '{lc_port}'.",
                    doc_a=ctx.invoice_doc_id,
                    field_a=field_name,
                    value_a=str(inv_port),
                    doc_b=ctx.lc_doc_id,
                    field_b=field_name,
                    value_b=str(lc_port),
                )
            )
    return findings


def r23_partial_shipment(ctx: RuleContext) -> list[Finding]:
    if not ctx.lc or not ctx.invoice:
        return []
    if ctx.lc.get("partial_allowed") is not False:
        return []
    inv_amt = to_decimal(ctx.invoice.get("total_amount"))
    lc_amt = to_decimal(ctx.lc.get("amount"))
    if inv_amt is None or lc_amt is None:
        return []
    tol_minus = to_decimal(ctx.lc.get("tol_minus")) or Decimal("0")
    min_amt = lc_amt * (Decimal("1") - tol_minus / Decimal("100"))
    curr = ctx.lc.get("currency") or ctx.invoice.get("currency")

    if inv_amt < min_amt:
        return [
            Finding(
                rule_id="R23",
                severity="warning",
                title="Possible partial shipment when prohibited by LC",
                detail=(
                    f"Partial shipments are prohibited on LC, but invoice total "
                    f"{fmt_money(inv_amt, curr)} is below minimum {fmt_money(min_amt, curr)}."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_amount",
                value_a=fmt_money(inv_amt, curr),
                doc_b=ctx.lc_doc_id,
                field_b="partial_allowed",
                value_b="false",
            )
        ]
    return []
