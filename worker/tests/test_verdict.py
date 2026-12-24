"""LC verdict, checklist sync and issued-version comparison (0021 order-to-payment)."""

from __future__ import annotations

import copy
import json
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from app.rules.engine import compute_shipment_status, sync_discrepancies_for_shipment
from app.rules.requirements import classify_required_document, requirement_rows
from app.rules.verdict import lc_verdict

FIXTURES = Path(__file__).parent / "fixtures"
CASES = json.loads((FIXTURES / "verdict_cases.json").read_text("utf-8"))


def _apply(base: dict[str, Any], changes: dict[str, Any]) -> dict[str, Any]:
    data: Any = copy.deepcopy(base)
    for path, value in changes.items():
        *parents, last = path.split(".")
        node: Any = data
        for key in parents:
            node = node[int(key)] if isinstance(node, list) else node[key]
        node[last] = value
    data["docs"] = {k: v for k, v in data["docs"].items() if v is not None}
    return data


@pytest.mark.parametrize("case", CASES["cases"], ids=lambda c: c["name"])
def test_verdict_shared_cases(case: dict[str, Any]) -> None:
    data = _apply(CASES["base"], case.get("set", {}))
    for stage in ("ship", "bank"):
        v = lc_verdict(stage, data["lc"], data["docs"], data["requirements"], data["findings"], date.fromisoformat(CASES["today"]))
        assert v.result == case[stage], (stage, v.reasons)
        assert bool(v.reasons) == (v.result != "pass")
        if "present_by" in case:
            assert (v.present_by.isoformat() if v.present_by else None) == case["present_by"]


def test_classify_required_document_shared_cases() -> None:
    for case in json.loads((FIXTURES / "required_docs_cases.json").read_text("utf-8")):
        assert classify_required_document(case["label"]) == case["types"], case["label"]


def test_requirement_rows_stages_and_conditions() -> None:
    rows = requirement_rows(
        {
            "required_documents": [
                {"document": "Invoice and packing list", "originals": 3, "copies": 1},
                {"document": "Certificate of Origin"},
                {"document": " "},
            ],
            "additional_conditions": ["All documents must quote the LC number", ""],
        }
    )
    assert [(r["label"], r["stage"], r["doc_type"], r["kind"]) for r in rows] == [
        ("Invoice and packing list (invoice)", "ship", "invoice", "document"),
        ("Invoice and packing list (packing list)", "ship", "packing_list", "document"),
        ("Certificate of Origin", "bank", None, "document"),
        ("All documents must quote the LC number", "bank", None, "condition"),
    ]


# ---------------------------------------------------------------- end to end on an in-memory client
class _Res:
    def __init__(self, data: Any) -> None:
        self.data = data


class _Query:
    def __init__(self, db: dict[str, list[dict[str, Any]]], table: str) -> None:
        self.rows = db.setdefault(table, [])
        self.filters: list[Any] = []
        self.op: tuple[str, Any] = ("select", None)
        self.sort: tuple[str, bool] | None = None
        self.top: int | None = None
        self.one = False
        self.conflict: list[str] = []

    def select(self, *_: Any) -> _Query:
        return self

    def eq(self, c: str, v: Any) -> _Query:
        self.filters.append(lambda r: r.get(c) == v)
        return self

    def neq(self, c: str, v: Any) -> _Query:
        self.filters.append(lambda r: r.get(c) != v)
        return self

    def in_(self, c: str, vs: list[Any]) -> _Query:
        self.filters.append(lambda r: r.get(c) in vs)
        return self

    def order(self, c: str, desc: bool = False) -> _Query:
        self.sort = (c, desc)
        return self

    def limit(self, n: int) -> _Query:
        self.top = n
        return self

    def maybe_single(self) -> _Query:
        self.one = True
        return self

    def insert(self, row: dict[str, Any]) -> _Query:
        self.op = ("insert", row)
        return self

    def update(self, patch: dict[str, Any]) -> _Query:
        self.op = ("update", patch)
        return self

    def delete(self) -> _Query:
        self.op = ("delete", None)
        return self

    def upsert(self, row: dict[str, Any], on_conflict: str, ignore_duplicates: bool) -> _Query:
        assert ignore_duplicates
        self.op, self.conflict = ("upsert", row), on_conflict.split(",")
        return self

    def execute(self) -> _Res:
        op, arg = self.op
        if op == "upsert" and any(all(r.get(c) == arg[c] for c in self.conflict) for r in self.rows):
            return _Res([])
        if op in ("insert", "upsert"):
            row = {"id": len(self.rows) + 1, "created_at": f"{len(self.rows):04}", **arg}
            self.rows.append(row)
            return _Res([dict(row)])
        hits = [r for r in self.rows if all(f(r) for f in self.filters)]
        if op == "update":
            for r in hits:
                r.update(arg)
        elif op == "delete":
            self.rows[:] = [r for r in self.rows if r not in hits]
        if self.sort:
            hits = sorted(hits, key=lambda r: r[self.sort[0]], reverse=self.sort[1])  # type: ignore[index]
        hits = [dict(r) for r in hits[: self.top]]
        return _Res((hits[0] if hits else None) if self.one else hits)


class _Client:
    def __init__(self) -> None:
        demo = _demo()
        s1 = demo["shipment_1_clean"]
        self.db: dict[str, list[dict[str, Any]]] = {
            "shipments": [{**s1["shipment"], "id": "s1", "company_id": "c1", "lc_id": "l1", "reference": "EXP-1"}],
            "lcs": [{**demo["lc"], "id": "l1", "company_id": "c1", "document_id": None, "advising_bank": "BRAC Bank"}],
            "documents": [],
            "extractions": [],
        }
        self.add("invoice", s1["invoice"])
        self.add("packing_list", s1["packing_list"])

    def add(self, doc_type: str, values: dict[str, Any] | None) -> str:
        n = len(self.db["documents"]) + 1
        doc_id = f"d{n}"
        self.db["documents"].append(
            {"id": doc_id, "company_id": "c1", "shipment_id": "s1", "doc_type": doc_type, "status": "confirmed", "created_at": f"{n:04}"}
        )
        self.db["extractions"].append({"document_id": doc_id, "is_current": True, "reviewed_json": values})
        return doc_id

    def table(self, name: str) -> _Query:
        return _Query(self.db, name)

    def run(self) -> dict[str, Any]:
        return sync_discrepancies_for_shipment(self, "s1", "c1", today=date(2026, 12, 2))


def _demo() -> dict[str, Any]:
    from tests.test_rules_all import _load_demo

    return _load_demo()


BL = {"on_board_date": "2026-12-01", "port_of_loading": "Chittagong", "port_of_discharge": "Hamburg", "is_clean_on_board": True}


def test_ship_gate_passes_before_the_bill_of_lading_and_bank_gate_after() -> None:
    c = _Client()
    first = c.run()
    assert (first["ship_gate"], first["bank_gate"], first["shipment_status"]) == ("pass", "fail", "ready_to_ship")
    assert [a["kind"] for a in c.db["alerts"]] == ["ship_gate_pass"]
    assert c.db.get("submissions", []) == []

    bl = c.add("bill_of_lading", {**BL, "port_of_discharge": c.db["lcs"][0]["port_of_discharge"]})
    second = c.run()
    assert second["bank_gate"] == "pass", c.db["lc_verdicts"][-1]["reasons"]
    assert [s["bank_name"] for s in c.db["submissions"]] == ["BRAC Bank"]

    # A corrected invoice updates the tracker until the papers are sent
    c.db["submissions"][0]["status"] = "preparing"
    amount = c.db["extractions"][0]["reviewed_json"]["total_amount"]
    c.db["submissions"][0]["invoice_amount"] = "1"
    c.db["lcs"][0]["advising_bank"] = "Other Bank"
    assert c.run()["bank_gate"] == "pass"
    assert float(c.db["submissions"][0]["invoice_amount"]) == float(amount)
    c.db["submissions"][0].update(status="sent_to_bank", invoice_amount="1")
    c.db["lcs"][0]["advising_bank"] = "BRAC Bank"
    c.run()
    assert c.db["submissions"][0]["invoice_amount"] == "1"

    # Nothing changed: no new verdicts, alerts or tracker rows
    sizes = {t: len(r) for t, r in c.db.items()}
    c.run()
    assert sizes == {t: len(r) for t, r in c.db.items()}

    # Removing a required document withdraws the pass
    c.db["documents"] = [d for d in c.db["documents"] if d["id"] != bl]
    assert c.run()["bank_gate"] == "fail"


def test_failed_side_effect_is_retried_on_the_next_run() -> None:
    c = _Client()
    real = c.table

    def broken(name: str) -> _Query:
        if name == "alerts":
            raise RuntimeError("database unavailable")
        return real(name)

    c.table = broken  # type: ignore[method-assign]
    with pytest.raises(RuntimeError):
        c.run()
    c.table = real  # type: ignore[method-assign]
    assert c.run()["ship_gate"] == "pass"
    assert [a["kind"] for a in c.db["alerts"]] == ["ship_gate_pass"]


def test_no_lc_is_never_ready_and_manual_rows_survive() -> None:
    c = _Client()
    c.run()
    c.db["shipment_requirements"].append(
        {"id": "m1", "company_id": "c1", "shipment_id": "s1", "kind": "document", "label": "Buyer form", "stage": "bank",
         "source": "manual", "doc_type": None, "document_id": None, "done_at": None}
    )
    c.db["shipments"][0]["lc_id"] = None
    out = c.run()
    assert (out["ship_gate"], out["shipment_status"]) == ("cannot_tell", "in_progress")
    assert [r["label"] for r in c.db["shipment_requirements"]] == ["Buyer form"]


def test_unreadable_document_needs_an_attached_confirmed_file() -> None:
    c = _Client()
    c.db["lcs"][0]["required_documents"] = [{"document": "Commercial Invoice"}, {"document": "Certificate of Origin"}]
    c.run()
    row = next(r for r in c.db["shipment_requirements"] if r["label"] == "Certificate of Origin")
    assert row.get("done_at") is None
    row["document_id"] = c.add("other", None)
    c.run()
    assert row["done_at"]
    # The attached file is taken away again
    c.db["documents"].pop()
    c.run()
    assert (row["done_at"], row["document_id"]) == (None, None)


def test_changed_lc_line_reopens_the_row() -> None:
    c = _Client()
    c.db["lcs"][0]["required_documents"] = [{"document": "Commercial Invoice"}, {"document": "Certificate of Origin", "originals": 1}]
    c.run()
    row = next(r for r in c.db["shipment_requirements"] if r["label"] == "Certificate of Origin")
    row["waived_reason"] = "read twice"
    c.db["lcs"][0]["required_documents"][1]["originals"] = 3
    c.run()
    assert (row["waived_reason"], row["originals"]) == (None, 3)


def test_uploaded_copy_is_compared_with_the_issued_version() -> None:
    c = _Client()
    invoice = c.db["extractions"][0]["reviewed_json"]
    c.db["issued_documents"] = [
        {"id": 1, "company_id": "c1", "shipment_id": "s1", "kind": "invoice", "version": 1, "document_id": "d1",
         "frozen_values": dict(invoice), "created_at": "1"}
    ]
    assert c.run()["ship_gate"] == "pass"
    c.add("invoice", {**invoice, "invoice_date": "2026-11-30"})  # signed copy with an edited date
    out = c.run()
    assert out["ship_gate"] == "fail"
    assert any("differs from the issued version: invoice date" in d["title"] for d in c.db["discrepancies"])


def test_status_preserves_shipped_and_closed() -> None:
    assert compute_shipment_status("shipped", {"invoice"}, "fail") == "shipped"
    assert compute_shipment_status("in_progress", set(), "pass") == "draft"
