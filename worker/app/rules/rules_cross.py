"""Invoice vs Packing List cross-document rules (R12-R15) per Section 8.3."""

from __future__ import annotations

from app.rules.helpers import Finding, RuleContext, name_score, norm_id, norm_po, qty_to_pcs


def r12_invoice_number_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice or not ctx.packing_list:
        return []
    inv_no = ctx.invoice.get("invoice_number")
    pl_inv_no = ctx.packing_list.get("invoice_number")
    if not inv_no or not pl_inv_no:
        return []
    if norm_id(str(inv_no)) != norm_id(str(pl_inv_no)):
        return [
            Finding(
                rule_id="R12",
                severity="error",
                title="Packing list invoice number differs from invoice",
                detail=f"Packing list references invoice '{pl_inv_no}', but commercial invoice is '{inv_no}'.",
                doc_a=ctx.invoice_doc_id,
                field_a="invoice_number",
                value_a=str(inv_no),
                doc_b=ctx.packing_list_doc_id,
                field_b="invoice_number",
                value_b=str(pl_inv_no),
            )
        ]
    return []


def r13_quantity_mismatch(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice or not ctx.packing_list:
        return []
    inv_qty = ctx.invoice.get("total_quantity")
    pl_qty = ctx.packing_list.get("total_quantity")
    if inv_qty is None or pl_qty is None:
        return []

    inv_unit = ctx.invoice.get("quantity_unit")
    pl_unit = ctx.packing_list.get("quantity_unit")
    inv_pcs = qty_to_pcs(inv_qty, inv_unit)
    pl_pcs = qty_to_pcs(pl_qty, pl_unit)

    if inv_pcs is None or pl_pcs is None:
        return [
            Finding(
                rule_id="R13",
                severity="warning",
                title="Invoice and packing list quantity units cannot be compared",
                detail=(
                    f"Invoice unit '{inv_unit}' and packing list unit '{pl_unit}' "
                    "cannot be converted to pieces automatically."
                ),
                doc_a=ctx.invoice_doc_id,
                field_a="total_quantity",
                value_a=f"{inv_qty} {inv_unit or ''}".strip(),
                doc_b=ctx.packing_list_doc_id,
                field_b="total_quantity",
                value_b=f"{pl_qty} {pl_unit or ''}".strip(),
            )
        ]

    if inv_pcs != pl_pcs:
        return [
            Finding(
                rule_id="R13",
                severity="error",
                title="Total quantity differs between invoice and packing list",
                detail=f"Invoice states {inv_pcs:g} PCS, while packing list states {pl_pcs:g} PCS.",
                doc_a=ctx.invoice_doc_id,
                field_a="total_quantity",
                value_a=f"{inv_pcs:g} PCS",
                doc_b=ctx.packing_list_doc_id,
                field_b="total_quantity",
                value_b=f"{pl_pcs:g} PCS",
            )
        ]
    return []


def r14_po_numbers_differ(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice or not ctx.packing_list:
        return []
    inv_pos_raw = ctx.invoice.get("po_numbers")
    pl_pos_raw = ctx.packing_list.get("po_numbers")
    if not inv_pos_raw or not pl_pos_raw:
        return []

    inv_map = {norm_po(str(p)): str(p).strip() for p in inv_pos_raw if str(p).strip()}
    pl_map = {norm_po(str(p)): str(p).strip() for p in pl_pos_raw if str(p).strip()}
    if not inv_map or not pl_map:
        return []

    only_inv = sorted(inv_map[k] for k in set(inv_map) - set(pl_map))
    only_pl = sorted(pl_map[k] for k in set(pl_map) - set(inv_map))
    if not only_inv and not only_pl:
        return []

    parts: list[str] = []
    if only_inv:
        parts.append(f"Only on invoice: {', '.join(only_inv)}")
    if only_pl:
        parts.append(f"Only on packing list: {', '.join(only_pl)}")

    return [
        Finding(
            rule_id="R14",
            severity="warning",
            title="PO numbers differ between invoice and packing list",
            detail="; ".join(parts) + ".",
            doc_a=ctx.invoice_doc_id,
            field_a="po_numbers",
            value_a=", ".join(sorted(inv_map.values())),
            doc_b=ctx.packing_list_doc_id,
            field_b="po_numbers",
            value_b=", ".join(sorted(pl_map.values())),
        )
    ]


def r15_consignee_vs_buyer(ctx: RuleContext) -> list[Finding]:
    if not ctx.invoice or not ctx.packing_list:
        return []
    pl_consignee = ctx.packing_list.get("consignee_name")
    inv_party = ctx.invoice.get("consignee_name") or ctx.invoice.get("buyer_name")
    inv_field = "consignee_name" if ctx.invoice.get("consignee_name") else "buyer_name"
    if not pl_consignee or not inv_party:
        return []
    score = name_score(str(pl_consignee), str(inv_party))
    if score >= 90.0:
        return []
    return [
        Finding(
            rule_id="R15",
            severity="warning",
            title="Packing list consignee differs from invoice buyer/consignee",
            detail=f"Packing list consignee '{pl_consignee}' vs invoice '{inv_party}' (similarity {score:.0f}%).",
            doc_a=ctx.invoice_doc_id,
            field_a=inv_field,
            value_a=str(inv_party),
            doc_b=ctx.packing_list_doc_id,
            field_b="consignee_name",
            value_b=str(pl_consignee),
        )
    ]
