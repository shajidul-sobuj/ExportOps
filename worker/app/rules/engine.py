"""Rule engine runner, discrepancy sync, and shipment status computation (Section 7.5 & 8)."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, Callable

from app.rules.helpers import Finding, RuleContext, dhaka_today, to_decimal
from app.rules.issued import compare_with_issued
from app.rules.requirements import sync_requirements
from app.rules.verdict import Verdict, inputs_hash, lc_verdict
from app.rules.rules_completeness import (
    r21_missing_required_documents,
    r22_date_sanity,
)
from app.rules.rules_cross import (
    r12_invoice_number_mismatch,
    r13_quantity_mismatch,
    r14_po_numbers_differ,
    r15_consignee_vs_buyer,
)
from app.rules.rules_internal import (
    r16_invoice_lines_sum,
    r17_line_arithmetic,
    r18_line_quantities_sum,
    r19_packing_totals,
    r20_gross_below_net_weight,
)
from app.rules.rules_lc import (
    r01_currency_mismatch,
    r02_invoice_amount_above_lc,
    r03_cumulative_lc_use,
    r04_invoice_after_lc_expiry,
    r05_after_latest_shipment_date,
    r06_invoice_before_lc_issue,
    r07_beneficiary_vs_seller,
    r08_applicant_vs_buyer,
    r09_lc_number_mismatch,
    r10_incoterm_mismatch,
    r11_port_mismatch,
    r23_partial_shipment,
)
from app.rules.rules_shipping_ud import (
    r24_bl_after_latest_shipment,
    r25_bl_port_mismatch,
    r26_bl_vs_packing_list_totals,
    r27_bl_lc_and_clean_status,
    r28_ud_validity_and_lc_match,
)

RuleFn = Callable[[RuleContext], list[Finding]]

ALL_RULES: tuple[RuleFn, ...] = (
    r01_currency_mismatch,
    r02_invoice_amount_above_lc,
    r03_cumulative_lc_use,
    r04_invoice_after_lc_expiry,
    r05_after_latest_shipment_date,
    r06_invoice_before_lc_issue,
    r07_beneficiary_vs_seller,
    r08_applicant_vs_buyer,
    r09_lc_number_mismatch,
    r10_incoterm_mismatch,
    r11_port_mismatch,
    r12_invoice_number_mismatch,
    r13_quantity_mismatch,
    r14_po_numbers_differ,
    r15_consignee_vs_buyer,
    r16_invoice_lines_sum,
    r17_line_arithmetic,
    r18_line_quantities_sum,
    r19_packing_totals,
    r20_gross_below_net_weight,
    r21_missing_required_documents,
    r22_date_sanity,
    r23_partial_shipment,
    r24_bl_after_latest_shipment,
    r25_bl_port_mismatch,
    r26_bl_vs_packing_list_totals,
    r27_bl_lc_and_clean_status,
    r28_ud_validity_and_lc_match,
)


def evaluate_shipment(ctx: RuleContext) -> list[Finding]:
    """Run all deterministic rules R01-R23 and return unique findings by fingerprint."""
    seen: set[str] = set()
    results: list[Finding] = []
    for rule_fn in ALL_RULES:
        for finding in rule_fn(ctx):
            fp = finding.fingerprint
            if fp not in seen:
                seen.add(fp)
                results.append(finding)
    return results


def compute_shipment_status(current_status: str, confirmed_doc_types: set[str], ship_result: str) -> str:
    """Shipment status per Section 7.5 (preserving manual shipped/closed)."""
    if current_status in ("shipped", "closed"):
        return current_status
    if not confirmed_doc_types:
        return "draft"
    return "ready_to_ship" if ship_result == "pass" else "in_progress"


def _latest_verdict(client: Any, company_id: str, shipment_id: str, stage: str) -> dict[str, Any] | None:
    res = (
        client.table("lc_verdicts")
        .select("result, inputs_hash, reasons")
        .eq("company_id", company_id)
        .eq("shipment_id", shipment_id)
        .eq("stage", stage)
        .order("id", desc=True)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


def _open_tracker(
    client: Any, company_id: str, shipment_id: str, lc: dict[str, Any], invoice: dict[str, Any], verdict: Verdict
) -> None:
    """Create the payment tracker row, or refresh it while the papers have not been sent."""
    amount = to_decimal(invoice.get("total_amount"))
    currency = str(invoice["currency"]).strip().upper()
    if amount is None or amount <= 0 or len(currency) != 3:
        return
    values = {
        "currency": currency,
        "invoice_amount": str(amount),
        "present_by": verdict.present_by.isoformat() if verdict.present_by else None,
    }
    client.table("submissions").upsert(
        {
            "company_id": company_id,
            "shipment_id": shipment_id,
            "bank_name": lc.get("advising_bank") or lc.get("issuing_bank"),
            **values,
        },
        on_conflict="shipment_id",
        ignore_duplicates=True,
    ).execute()
    client.table("submissions").update(values).eq("company_id", company_id).eq("shipment_id", shipment_id).eq(
        "status", "preparing"
    ).execute()


def _on_gate_passed(
    client: Any,
    company_id: str,
    shipment: dict[str, Any],
    lc: dict[str, Any],
    invoice: dict[str, Any],
    stage: str,
    verdict: Verdict,
    digest: str,
) -> None:
    """What happens by itself on a pass: tell the team, and open the tracker at the bank gate."""
    ref = shipment.get("reference")
    if stage == "bank":
        _open_tracker(client, company_id, str(shipment["id"]), lc, invoice, verdict)
        message = f"{ref} passed our checks for bank presentation. The bank pack is ready to print."
    else:
        message = f"{ref} passed our checks and is ready to ship."
    client.table("alerts").upsert(
        {
            "company_id": company_id,
            "kind": f"{stage}_gate_pass",
            "severity": "info",
            "shipment_id": shipment["id"],
            "lc_id": lc["id"],
            "message": message,
            "due_date": verdict.present_by.isoformat() if stage == "bank" and verdict.present_by else None,
            "dedupe_key": f"{stage}_gate_pass:{shipment['id']}:{digest[:16]}",
        },
        on_conflict="company_id,dedupe_key",
        ignore_duplicates=True,
    ).execute()


def sync_discrepancies_for_shipment(
    supabase_client: Any,
    shipment_id: str,
    company_id: str,
    today: date | None = None,
) -> dict[str, Any]:
    """Load shipment context from Supabase, run R01-R23, sync discrepancies, and update status."""
    ship_res = (
        supabase_client.table("shipments")
        .select("*")
        .eq("id", shipment_id)
        .eq("company_id", company_id)
        .maybe_single()
        .execute()
    )
    shipment = ship_res.data if ship_res else None
    if not shipment:
        raise LookupError("Shipment not found")

    lc: dict[str, Any] | None = None
    if shipment.get("lc_id"):
        lc_res = (
            supabase_client.table("lcs")
            .select("*")
            .eq("id", shipment["lc_id"])
            .eq("company_id", company_id)
            .maybe_single()
            .execute()
        )
        lc = lc_res.data if lc_res else None

    docs_res = (
        supabase_client.table("documents")
        .select("id, doc_type, status, created_at")
        .eq("company_id", company_id)
        .eq("shipment_id", shipment_id)
        .eq("status", "confirmed")
        .order("created_at", desc=True)
        .execute()
    )
    confirmed_docs = docs_res.data or []
    latest_by_type: dict[str, dict[str, Any]] = {}
    for d in confirmed_docs:
        dt = str(d["doc_type"])
        if dt not in latest_by_type:
            latest_by_type[dt] = d

    def _load_reviewed(doc_row: dict[str, Any] | None) -> dict[str, Any] | None:
        if not doc_row:
            return None
        ext_res = (
            supabase_client.table("extractions")
            .select("reviewed_json")
            .eq("document_id", doc_row["id"])
            .eq("is_current", True)
            .maybe_single()
            .execute()
        )
        return ext_res.data.get("reviewed_json") if (ext_res and ext_res.data) else None

    inv_doc = latest_by_type.get("invoice")
    pl_doc = latest_by_type.get("packing_list")
    bl_doc = latest_by_type.get("bill_of_lading")
    ud_doc = latest_by_type.get("utilization_declaration")
    invoice_json = _load_reviewed(inv_doc)
    pl_json = _load_reviewed(pl_doc)
    bl_json = _load_reviewed(bl_doc)
    ud_json = _load_reviewed(ud_doc)

    # Load other confirmed invoices on other shipments linked to the same LC
    other_invoices: list[dict[str, Any]] = []
    if lc:
        other_ships_res = (
            supabase_client.table("shipments")
            .select("id")
            .eq("company_id", company_id)
            .eq("lc_id", lc["id"])
            .neq("id", shipment_id)
            .execute()
        )
        other_ship_ids = [s["id"] for s in (other_ships_res.data or [])]
        if other_ship_ids:
            other_docs_res = (
                supabase_client.table("documents")
                .select("id, shipment_id, created_at")
                .eq("company_id", company_id)
                .eq("doc_type", "invoice")
                .eq("status", "confirmed")
                .in_("shipment_id", other_ship_ids)
                .order("created_at", desc=True)
                .execute()
            )
            seen_ships: set[str] = set()
            for od in other_docs_res.data or []:
                sid = str(od["shipment_id"])
                if sid in seen_ships:
                    continue
                seen_ships.add(sid)
                rev = _load_reviewed(od)
                if rev:
                    other_invoices.append(rev)

    # Load UD balances utilised by this shipment so R28 preserves over-balance findings
    ud_balances: list[dict[str, Any]] = []
    try:
        util_res = (
            supabase_client.table("bond_utilizations")
            .select("bond_entry_id")
            .eq("company_id", company_id)
            .eq("shipment_id", shipment_id)
            .execute()
        )
        bond_ids = sorted({str(r["bond_entry_id"]) for r in (util_res.data or []) if r.get("bond_entry_id")})
        if bond_ids:
            bal_res = (
                supabase_client.table("bond_balances")
                .select("bond_entry_id, kind, reference_no, allowed_qty, used, remaining, unit")
                .eq("company_id", company_id)
                .in_("bond_entry_id", bond_ids)
                .execute()
            )
            ud_balances = [
                row for row in (bal_res.data or []) if str(row.get("kind") or "") == "ud"
            ]
    except Exception:
        ud_balances = []

    ctx = RuleContext(
        shipment=shipment,
        lc=lc,
        invoice=invoice_json,
        packing_list=pl_json,
        bill_of_lading=bl_json,
        utilization_declaration=ud_json,
        invoice_doc_id=str(inv_doc["id"]) if inv_doc else None,
        packing_list_doc_id=str(pl_doc["id"]) if pl_doc else None,
        bill_of_lading_doc_id=str(bl_doc["id"]) if bl_doc else None,
        ud_doc_id=str(ud_doc["id"]) if ud_doc else None,
        lc_doc_id=str(lc["document_id"]) if (lc and lc.get("document_id")) else None,
        other_invoices_on_lc=other_invoices,
        ud_balances=ud_balances,
        confirmed_doc_types=set(latest_by_type.keys()),
        today=today or dhaka_today(),
    )

    findings = evaluate_shipment(ctx) + compare_with_issued(
        supabase_client,
        company_id,
        shipment_id,
        {"invoice": (inv_doc, invoice_json), "packing_list": (pl_doc, pl_json)},
    )
    new_by_fp = {f.fingerprint: f for f in findings}

    existing_res = (
        supabase_client.table("discrepancies")
        .select("id, fingerprint, status, severity, ack_reason")
        .eq("company_id", company_id)
        .eq("shipment_id", shipment_id)
        .execute()
    )
    existing_by_fp = {str(r["fingerprint"]): r for r in (existing_res.data or [])}
    now_iso = datetime.now(timezone.utc).isoformat()

    # Sync reproduced findings
    open_errors = 0
    open_warnings = 0
    open_infos = 0
    judged: list[dict[str, Any]] = []

    for fp, finding in new_by_fp.items():
        prev = existing_by_fp.get(fp)
        if prev is None:
            row = finding.to_db_row(company_id, shipment_id)
            row["status"] = "open"
            supabase_client.table("discrepancies").insert(row).execute()
            effective_status = "open"
        elif prev["status"] == "resolved":
            supabase_client.table("discrepancies").update(
                {"status": "open", "resolved_by": None, "resolved_at": None, "ack_reason": None, "severity": finding.severity, "detail": finding.detail}
            ).eq("id", prev["id"]).execute()
            effective_status = "open"
        else:
            # Stay 'open' or 'acknowledged' while reproduced
            supabase_client.table("discrepancies").update(
                {"severity": finding.severity, "title": finding.title, "detail": finding.detail}
            ).eq("id", prev["id"]).execute()
            effective_status = str(prev["status"])

        judged.append(
            {
                "title": finding.title,
                "severity": finding.severity,
                "status": effective_status,
                "reason": (prev or {}).get("ack_reason"),
                "fingerprint": fp,
            }
        )
        if effective_status == "open":
            if finding.severity == "error":
                open_errors += 1
            elif finding.severity == "warning":
                open_warnings += 1
            else:
                open_infos += 1

    # Auto-resolve previously open findings no longer reproduced
    for fp, prev in existing_by_fp.items():
        if fp not in new_by_fp and prev["status"] == "open":
            supabase_client.table("discrepancies").update(
                {"status": "resolved", "resolved_by": None, "resolved_at": now_iso}
            ).eq("id", prev["id"]).execute()

    requirements = sync_requirements(
        supabase_client,
        company_id,
        shipment_id,
        lc,
        {str(d["id"]): str(d["doc_type"]) for d in confirmed_docs},
    )
    docs = {
        name: data
        for name, data in (
            ("invoice", invoice_json),
            ("packing_list", pl_json),
            ("bill_of_lading", bl_json),
            ("utilization_declaration", ud_json),
        )
        if data
    }
    digest = inputs_hash(
        lc,
        docs,
        sorted((r["kind"], r["label"], r["done"], r.get("waived_reason")) for r in requirements),
        sorted((j["fingerprint"], j["severity"], j["status"], j["reason"] or "") for j in judged),
    )
    verdicts: dict[str, Verdict] = {}
    for stage in ("ship", "bank"):
        verdict = lc_verdict(stage, lc, docs, requirements, judged, ctx.today)
        verdicts[stage] = verdict
        prev = _latest_verdict(supabase_client, company_id, shipment_id, stage)
        if prev and (prev["result"], prev["inputs_hash"], prev["reasons"]) == (verdict.result, digest, verdict.reasons):
            continue
        # Act first, record second: if this fails, the verdict is not stored and the next run retries.
        if verdict.result == "pass" and lc and invoice_json and str(shipment.get("status")) != "closed":
            if prev is None or prev["result"] != "pass":
                _on_gate_passed(supabase_client, company_id, shipment, lc, invoice_json, stage, verdict, digest)
            elif stage == "bank":
                _open_tracker(supabase_client, company_id, shipment_id, lc, invoice_json, verdict)
        supabase_client.table("lc_verdicts").insert(
            {
                "company_id": company_id,
                "shipment_id": shipment_id,
                "stage": stage,
                "result": verdict.result,
                "reasons": verdict.reasons,
                "present_by": verdict.present_by.isoformat() if verdict.present_by else None,
                "inputs_hash": digest,
            }
        ).execute()

    new_ship_status = compute_shipment_status(
        current_status=str(shipment.get("status") or "draft"),
        confirmed_doc_types=ctx.confirmed_doc_types,
        ship_result=verdicts["ship"].result,
    )
    if new_ship_status != shipment.get("status"):
        supabase_client.table("shipments").update({"status": new_ship_status}).eq("id", shipment_id).eq(
            "company_id", company_id
        ).execute()

    return {
        "errors": open_errors,
        "warnings": open_warnings,
        "infos": open_infos,
        "shipment_status": new_ship_status,
        "ship_gate": verdicts["ship"].result,
        "bank_gate": verdicts["bank"].result,
    }
