"""Bill of Lading (B/L) and Utilization Declaration (UD) compliance rules (R24-R28)."""

from __future__ import annotations

from decimal import Decimal

from app.rules.helpers import (
    Finding,
    RuleContext,
    norm_id,
    parse_iso_date,
    ports_match,
    to_decimal,
)


def r24_bl_after_latest_shipment(ctx: RuleContext) -> list[Finding]:
    """R24 (error): B/L shipped on-board date (or issue date) exceeds LC latest shipment date."""
    if not ctx.bill_of_lading or not ctx.lc:
        return []
    latest = parse_iso_date(ctx.lc.get("latest_shipment_date"))
    on_board = parse_iso_date(ctx.bill_of_lading.get("on_board_date")) or parse_iso_date(
        ctx.bill_of_lading.get("bl_date")
    )
    if not latest or not on_board:
        return []
    if on_board > latest:
        return [
            Finding(
                rule_id="R24",
                severity="error",
                title="Bill of Lading on-board date is after LC latest shipment date",
                detail=(
                    f"B/L shipped on board {on_board.isoformat()} exceeds LC latest shipment "
                    f"date {latest.isoformat()} (late shipment discrepancy)."
                ),
                doc_a=ctx.bill_of_lading_doc_id,
                field_a="on_board_date",
                value_a=on_board.isoformat(),
                doc_b=ctx.lc_doc_id,
                field_b="latest_shipment_date",
                value_b=latest.isoformat(),
            )
        ]
    return []


def r25_bl_port_mismatch(ctx: RuleContext) -> list[Finding]:
    """R25 (error): B/L port of loading or discharge disagrees with LC ports."""
    if not ctx.bill_of_lading or not ctx.lc:
        return []
    findings: list[Finding] = []
    for field_name, label in (
        ("port_of_loading", "Port of loading"),
        ("port_of_discharge", "Port of discharge"),
    ):
        bl_port = ctx.bill_of_lading.get(field_name)
        lc_port = ctx.lc.get(field_name)
        if bl_port and lc_port and not ports_match(str(bl_port), str(lc_port)):
            findings.append(
                Finding(
                    rule_id="R25",
                    severity="error",
                    title=f"B/L {label.lower()} does not match LC",
                    detail=f"B/L shows {label} '{bl_port}', while LC specifies '{lc_port}'.",
                    doc_a=ctx.bill_of_lading_doc_id,
                    field_a=field_name,
                    value_a=str(bl_port),
                    doc_b=ctx.lc_doc_id,
                    field_b=field_name,
                    value_b=str(lc_port),
                )
            )
    return findings


def r26_bl_vs_packing_list_totals(ctx: RuleContext) -> list[Finding]:
    """R26 (error): B/L total cartons disagree with Packing List, or gross weight differs > 2%."""
    if not ctx.bill_of_lading or not ctx.packing_list:
        return []
    findings: list[Finding] = []

    bl_cartons = to_decimal(ctx.bill_of_lading.get("total_cartons"))
    pl_cartons = to_decimal(ctx.packing_list.get("total_cartons"))
    if bl_cartons is not None and pl_cartons is not None and bl_cartons != pl_cartons:
        findings.append(
            Finding(
                rule_id="R26",
                severity="error",
                title="B/L carton count does not match Packing List",
                detail=(
                    f"Bill of Lading lists {int(bl_cartons)} cartons, whereas Packing List "
                    f"totals {int(pl_cartons)} cartons."
                ),
                doc_a=ctx.bill_of_lading_doc_id,
                field_a="total_cartons",
                value_a=str(int(bl_cartons)),
                doc_b=ctx.packing_list_doc_id,
                field_b="total_cartons",
                value_b=str(int(pl_cartons)),
            )
        )

    bl_weight = to_decimal(ctx.bill_of_lading.get("gross_weight_kg"))
    pl_weight = to_decimal(ctx.packing_list.get("gross_weight_kg"))
    if bl_weight is not None and pl_weight is not None and pl_weight > Decimal("0"):
        diff_ratio = abs(bl_weight - pl_weight) / pl_weight
        if diff_ratio > Decimal("0.02"):
            findings.append(
                Finding(
                    rule_id="R26",
                    severity="error",
                    title="B/L gross weight differs from Packing List by more than 2%",
                    detail=(
                        f"B/L gross weight {bl_weight} kg disagrees with Packing List "
                        f"gross weight {pl_weight} kg."
                    ),
                    doc_a=ctx.bill_of_lading_doc_id,
                    field_a="gross_weight_kg",
                    value_a=f"{bl_weight} kg",
                    doc_b=ctx.packing_list_doc_id,
                    field_b="gross_weight_kg",
                    value_b=f"{pl_weight} kg",
                )
            )
    return findings


def r27_bl_lc_and_clean_status(ctx: RuleContext) -> list[Finding]:
    """R27 (warning): B/L is claused/unclean, or B/L LC number disagrees with linked LC."""
    if not ctx.bill_of_lading:
        return []
    findings: list[Finding] = []

    if ctx.bill_of_lading.get("is_clean_on_board") is False:
        findings.append(
            Finding(
                rule_id="R27",
                severity="warning",
                title="Bill of Lading is not Clean on Board",
                detail=(
                    "Carrier marked a clause or defect on the Bill of Lading; banks reject "
                    "unclean B/Ls under UCP 600 Art. 27 unless expressly accepted."
                ),
                doc_a=ctx.bill_of_lading_doc_id,
                field_a="is_clean_on_board",
                value_a="false",
            )
        )

    if ctx.lc and ctx.lc.get("lc_number"):
        lc_num = str(ctx.lc["lc_number"])
        bl_lc = ctx.bill_of_lading.get("lc_number")
        if bl_lc and norm_id(str(bl_lc)) != norm_id(lc_num):
            findings.append(
                Finding(
                    rule_id="R27",
                    severity="warning",
                    title="B/L LC number does not match linked LC",
                    detail=f"B/L references LC '{bl_lc}', while shipment is linked to '{lc_num}'.",
                    doc_a=ctx.bill_of_lading_doc_id,
                    field_a="lc_number",
                    value_a=str(bl_lc),
                    doc_b=ctx.lc_doc_id,
                    field_b="lc_number",
                    value_b=lc_num,
                )
            )
    return findings


def _fmt_ud_qty(d: Decimal) -> str:
    quantized = d.quantize(Decimal("0.001"))
    s = f"{quantized:f}".rstrip("0").rstrip(".")
    return s or "0"


def r28_ud_validity_and_lc_match(ctx: RuleContext) -> list[Finding]:
    """R28 (warning): UD expired before shipment date/today, UD LC number mismatches linked LC,
    or UD utilisation exceeds allowed balance."""
    findings: list[Finding] = []

    if ctx.utilization_declaration:
        ud_expiry = parse_iso_date(ctx.utilization_declaration.get("expiry_date"))
        planned = parse_iso_date(ctx.shipment.get("planned_ship_date"))
        if ud_expiry:
            compare_date = planned or ctx.today
            if ud_expiry < compare_date:
                findings.append(
                    Finding(
                        rule_id="R28",
                        severity="warning",
                        title="Utilization Declaration (UD) expires before shipment",
                        detail=(
                            f"UD expires on {ud_expiry.isoformat()}, before "
                            f"{'planned ship date ' + planned.isoformat() if planned else 'today ' + ctx.today.isoformat()}."
                        ),
                        doc_a=ctx.ud_doc_id,
                        field_a="expiry_date",
                        value_a=ud_expiry.isoformat(),
                        field_b="planned_ship_date",
                        value_b=compare_date.isoformat(),
                    )
                )

        if ctx.lc and ctx.lc.get("lc_number"):
            lc_num = str(ctx.lc["lc_number"])
            ud_lc = ctx.utilization_declaration.get("lc_number")
            if ud_lc and norm_id(str(ud_lc)) != norm_id(lc_num):
                findings.append(
                    Finding(
                        rule_id="R28",
                        severity="warning",
                        title="UD LC number does not match linked LC",
                        detail=f"UD references LC '{ud_lc}', while shipment is linked to '{lc_num}'.",
                        doc_a=ctx.ud_doc_id,
                        field_a="lc_number",
                        value_a=str(ud_lc),
                        doc_b=ctx.lc_doc_id,
                        field_b="lc_number",
                        value_b=lc_num,
                    )
                )

    for ud_bal in ctx.ud_balances:
        allowed = to_decimal(ud_bal.get("allowed_qty"))
        used = to_decimal(ud_bal.get("used"))
        if allowed is None or used is None or allowed <= Decimal("0"):
            continue
        remaining = allowed - used
        if remaining < Decimal("0"):
            over_by = -remaining
            ref = str(ud_bal.get("reference_no") or "UD")
            unit = str(ud_bal.get("unit") or "KG")
            used_str = _fmt_ud_qty(used)
            allowed_str = _fmt_ud_qty(allowed)
            over_str = _fmt_ud_qty(over_by)
            findings.append(
                Finding(
                    rule_id="R28",
                    severity="warning",
                    title=f"UD {ref} utilization exceeds allowed balance",
                    detail=(
                        f"UD {ref} has {used_str} {unit} utilized against {allowed_str} {unit} "
                        f"allowed (exceeded by {over_str} {unit})."
                    ),
                    doc_a=ctx.ud_doc_id,
                    field_a="bond_utilizations.qty_used",
                    value_a=f"UD {ref}: {used_str} {unit}",
                    doc_b=None,
                    field_b="bond_entries.allowed_qty",
                    value_b=f"{allowed_str} {unit}",
                )
            )

    return findings
