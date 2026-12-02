"""Internal consistency rules (R16-R20) per Section 8.3."""

from __future__ import annotations

from decimal import Decimal

from app.rules.helpers import Finding, RuleContext, fmt_money, money_close, qty_to_pcs, to_decimal


def r16_invoice_lines_sum(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice:
        return []
    total = to_decimal(ctx.invoice.get("total_amount"))
    lines = ctx.invoice.get("line_items") or []
    if total is None or not lines:
        return []
    amounts = [to_decimal(line.get("amount")) for line in lines if isinstance(line, dict)]
    if any(a is None for a in amounts):
        return []
    line_sum = sum((a for a in amounts if a is not None), Decimal("0"))
    if not money_close(line_sum, total, Decimal("0.05")):
        curr = ctx.invoice.get("currency")
        return [
            Finding(
                rule_id="R16",
                severity="error",
                title="Invoice line items do not sum to total amount",
                detail=(
                    f"Sum of line item amounts ({fmt_money(line_sum, curr)}) does not equal "
                    f"invoice total ({fmt_money(total, curr)})."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="line_items",
                value_a=fmt_money(line_sum, curr),
                doc_b=ctx.invoice_doc_id,
                field_b="total_amount",
                value_b=fmt_money(total, curr),
            )
        ]
    return []


def r17_line_arithmetic(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice:
        return []
    lines = ctx.invoice.get("line_items") or []
    if not lines:
        return []
    bad: list[str] = []
    for idx, line in enumerate(lines, start=1):
        if not isinstance(line, dict):
            continue
        qty = to_decimal(line.get("quantity"))
        price = to_decimal(line.get("unit_price"))
        amt = to_decimal(line.get("amount"))
        if qty is None or price is None or amt is None:
            continue
        expected = qty * price
        if not money_close(expected, amt, Decimal("0.05")):
            label = line.get("style_number") or f"Line {idx}"
            bad.append(f"{label} ({qty:g} x {price:g} = {expected:.2f}, got {amt:.2f})")
            if len(bad) == 5:
                break
    if not bad:
        return []
    return [
        Finding(
            rule_id="R17",
            severity="warning",
            title="Invoice line item arithmetic mismatch",
            detail="Quantity x unit price does not equal line amount for: " + "; ".join(bad) + ".",
            doc_a=ctx.invoice_doc_id,
            field_a="line_items",
            value_a=bad[0],
        )
    ]


def r18_line_quantities_sum(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice:
        return []
    total_qty = ctx.invoice.get("total_quantity")
    total_unit = ctx.invoice.get("quantity_unit")
    lines = ctx.invoice.get("line_items") or []
    if total_qty is None or not lines:
        return []

    total_pcs = qty_to_pcs(total_qty, total_unit)
    if total_pcs is None:
        return []

    # Same-unit (or convertible) lines only
    line_pcs_values: list[Decimal] = []
    for line in lines:
        if not isinstance(line, dict) or line.get("quantity") is None:
            return []
        u = line.get("unit") or total_unit
        if total_unit and u and str(u).strip().casefold() != str(total_unit).strip().casefold():
            return []
        pcs = qty_to_pcs(line.get("quantity"), u)
        if pcs is None:
            return []
        line_pcs_values.append(pcs)

    line_sum = sum(line_pcs_values, Decimal("0"))
    if line_sum != total_pcs:
        return [
            Finding(
                rule_id="R18",
                severity="error",
                title="Invoice line quantities do not sum to total quantity",
                detail=f"Sum of line item quantities ({line_sum:g} PCS) differs from total quantity ({total_pcs:g} PCS).",
                doc_a=ctx.invoice_doc_id,
                field_a="line_items",
                value_a=f"{line_sum:g} PCS",
                doc_b=ctx.invoice_doc_id,
                field_b="total_quantity",
                value_b=f"{total_pcs:g} PCS",
            )
        ]
    return []


def r19_packing_totals(ctx: RuleContext) -> list[Finding]:
    if not ctx.packing_list:
        return []
    lines = ctx.packing_list.get("carton_lines") or []
    if not lines:
        return []

    findings: list[Finding] = []

    total_qty = to_decimal(ctx.packing_list.get("total_quantity"))
    line_qtys = [to_decimal(line.get("quantity_pcs")) for line in lines if isinstance(line, dict)]
    if total_qty is not None and line_qtys and all(q is not None for q in line_qtys):
        qty_sum = sum((q for q in line_qtys if q is not None), Decimal("0"))
        if qty_sum != total_qty:
            findings.append(
                Finding(
                    rule_id="R19",
                    severity="error",
                    title="Packing list carton quantities do not sum to total",
                    detail=f"Carton rows sum to {qty_sum:g} PCS, while packing list total is {total_qty:g} PCS.",
                    doc_a=ctx.packing_list_doc_id,
                    field_a="carton_lines",
                    value_a=f"{qty_sum:g}",
                    doc_b=ctx.packing_list_doc_id,
                    field_b="total_quantity",
                    value_b=f"{total_qty:g}",
                )
            )

    for weight_field, label in (("gross_weight_kg", "Gross weight"), ("net_weight_kg", "Net weight")):
        total_w = to_decimal(ctx.packing_list.get(weight_field))
        line_ws = [to_decimal(line.get(weight_field)) for line in lines if isinstance(line, dict)]
        if total_w is not None and line_ws and all(w is not None for w in line_ws):
            w_sum = sum((w for w in line_ws if w is not None), Decimal("0"))
            if abs(w_sum - total_w) > Decimal("0.5"):
                findings.append(
                    Finding(
                        rule_id="R19",
                        severity="warning",
                        title=f"Packing list carton {label.lower()} does not match total",
                        detail=f"Carton rows sum to {w_sum:.2f} kg vs header total {total_w:.2f} kg.",
                        doc_a=ctx.packing_list_doc_id,
                        field_a="carton_lines",
                        value_a=f"{w_sum:.2f} kg",
                        doc_b=ctx.packing_list_doc_id,
                        field_b=weight_field,
                        value_b=f"{total_w:.2f} kg",
                    )
                )

    return findings


def r20_gross_below_net_weight(ctx: RuleContext) -> list[Finding]:
    if not ctx.packing_list:
        return []
    gross = to_decimal(ctx.packing_list.get("gross_weight_kg"))
    net = to_decimal(ctx.packing_list.get("net_weight_kg"))
    if gross is None or net is None:
        return []
    if gross < net:
        return [
            Finding(
                rule_id="R20",
                severity="error",
                title="Gross weight is below net weight",
                detail=f"Gross weight ({gross:.2f} kg) cannot be lower than net weight ({net:.2f} kg).",
                doc_a=ctx.packing_list_doc_id,
                field_a="gross_weight_kg",
                value_a=f"{gross:.2f} kg",
                doc_b=ctx.packing_list_doc_id,
                field_b="net_weight_kg",
                value_b=f"{net:.2f} kg",
            )
        ]
    return []
