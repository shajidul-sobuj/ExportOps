"""Deterministic rule-engine helpers and data structures (Section 8.1-8.2)."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Literal
from zoneinfo import ZoneInfo

from rapidfuzz import fuzz

DHAKA_TZ = ZoneInfo("Asia/Dhaka")


def dhaka_today() -> date:
    """Today's date in Asia/Dhaka, so deadline rules do not drift around UTC midnight (P10)."""
    return datetime.now(DHAKA_TZ).date()

Severity = Literal["error", "warning", "info"]

LEGAL_SUFFIXES = frozenset(
    {
        "ltd",
        "limited",
        "inc",
        "incorporated",
        "co",
        "company",
        "corp",
        "corporation",
        "llc",
        "pvt",
        "plc",
        "gmbh",
        "sa",
        "bv",
    }
)

PORT_STOPWORDS = frozenset(
    {
        "port",
        "of",
        "sea",
        "seaport",
        "bangladesh",
        "bd",
        "germany",
        "de",
        "usa",
        "us",
        "united",
        "states",
        "uk",
        "gb",
        "netherlands",
        "nl",
        "spain",
        "es",
        "france",
        "fr",
        "italy",
        "it",
        "belgium",
        "be",
        "canada",
        "ca",
        "japan",
        "jp",
    }
)

PCS_UNITS = frozenset({"pcs", "pc", "piece", "pieces", "pce", "unit", "units"})
DOZ_UNITS = frozenset({"doz", "dz", "dozen", "dozens"})


def norm_name(value: str | None) -> str:
    """Casefold, strip punctuation, remove legal suffixes (keep apparel/apparels and Bengali)."""
    if not value:
        return ""
    s = value.casefold()
    # Replace ASCII punctuation with spaces while preserving Unicode letters & Bengali combining marks
    cleaned_chars: list[str] = []
    for ch in s:
        cat = unicodedata.category(ch)
        if cat.startswith(("P", "S")):
            cleaned_chars.append(" ")
        else:
            cleaned_chars.append(ch)
    tokens = "".join(cleaned_chars).split()
    kept = [tok for tok in tokens if tok not in LEGAL_SUFFIXES]
    return " ".join(kept)


def name_score(a: str | None, b: str | None) -> float:
    na = norm_name(a)
    nb = norm_name(b)
    if not na or not nb:
        return 0.0
    return float(fuzz.token_sort_ratio(na, nb))


def norm_port(value: str | None) -> str:
    if not value:
        return ""
    s = re.sub(r"[,;/\-().]+", " ", value.casefold())
    tokens = [tok for tok in s.split() if tok not in PORT_STOPWORDS]
    return " ".join(tokens)


# Old, new and UN/LOCODE names for the same port, mapped to one canonical key (P1).
# Applied before fuzzy matching so "Chittagong" and "Chattogram" are not a mismatch.
PORT_ALIASES: dict[str, str] = {
    "chattogram": "chattogram",
    "chittagong": "chattogram",
    "ctg": "chattogram",
    "bdcgp": "chattogram",
    "mongla": "mongla",
    "bdmgl": "mongla",
    "dhaka": "dhaka",
    "bddac": "dhaka",
    "hazrat shahjalal international airport": "dhaka",
    "dhaka airport": "dhaka",
    "dhaka icd": "dhaka icd",
    "kamalapur icd": "dhaka icd",
    "icd kamalapur": "dhaka icd",
    "pangaon": "pangaon",
    "benapole": "benapole",
    "bdbnp": "benapole",
    "payra": "payra",
    "bdpyr": "payra",
}
BANGLADESH_PORTS: frozenset[str] = frozenset(PORT_ALIASES.values())
_ANY_BD_PORT = re.compile(r"\bany\s+(?:sea\s*|air\s*)?port\s+(?:in|of)\s+bangladesh\b")


def canonical_port(value: str | None) -> str:
    """Return the alias-resolved, normalised port name ('' when blank)."""
    n = norm_port(value)
    if not n:
        return ""
    if n in PORT_ALIASES:
        return PORT_ALIASES[n]
    compact = n.replace(" ", "")
    if compact in PORT_ALIASES:
        return PORT_ALIASES[compact]
    return " ".join(PORT_ALIASES.get(tok, tok) for tok in n.split())


def ports_match(a: str | None, b: str | None) -> bool:
    if not norm_port(a) or not norm_port(b):
        return True
    for x, y in ((a, b), (b, a)):
        if x and _ANY_BD_PORT.search(x.casefold()) and canonical_port(y) in BANGLADESH_PORTS:
            return True
    ca = canonical_port(a)
    cb = canonical_port(b)
    if ca == cb:
        return True
    return float(fuzz.ratio(ca, cb)) >= 85.0


def norm_id(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"[\s\-/]+", "", value.casefold())


def norm_po(value: str) -> str:
    return re.sub(r"\s+", "", value.casefold())


def to_decimal(value: Any) -> Decimal | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        d = Decimal(str(value))
        return d if d.is_finite() else None
    except InvalidOperation:
        return None


def qty_to_pcs(qty: Any, unit: str | None) -> Decimal | None:
    d = to_decimal(qty)
    if d is None:
        return None
    if not unit:
        return d
    u = re.sub(r"[^a-z]", "", unit.casefold())
    if u in PCS_UNITS:
        return d
    if u in DOZ_UNITS:
        return d * Decimal("12")
    return None


def money_close(a: Any, b: Any, tol: float | Decimal = Decimal("0.05")) -> bool:
    da = to_decimal(a)
    db = to_decimal(b)
    if da is None or db is None:
        return False
    return abs(da - db) <= Decimal(str(tol))


def parse_iso_date(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, date):
        return value
    s = str(value).strip()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        return None
    try:
        return date.fromisoformat(s)
    except ValueError:
        return None


def fmt_money(amount: Decimal | float | int, currency: str | None = None) -> str:
    d = to_decimal(amount) or Decimal("0")
    formatted = f"{d:,.2f}"
    return f"{currency} {formatted}" if currency else formatted


def make_fingerprint(
    rule_id: str,
    doc_a: str | None,
    doc_b: str | None,
    value_a: str | None,
    value_b: str | None,
) -> str:
    raw = f"{rule_id}|{doc_a or ''}|{doc_b or ''}|{value_a or ''}|{value_b or ''}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class Finding:
    rule_id: str
    severity: Severity
    title: str
    detail: str
    doc_a: str | None = None
    field_a: str | None = None
    value_a: str | None = None
    doc_b: str | None = None
    field_b: str | None = None
    value_b: str | None = None

    @property
    def fingerprint(self) -> str:
        return make_fingerprint(self.rule_id, self.doc_a, self.doc_b, self.value_a, self.value_b)

    def to_db_row(self, company_id: str, shipment_id: str) -> dict[str, Any]:
        return {
            "company_id": company_id,
            "shipment_id": shipment_id,
            "rule_id": self.rule_id,
            "severity": self.severity,
            "title": self.title,
            "detail": self.detail,
            "doc_a": self.doc_a,
            "field_a": self.field_a,
            "value_a": self.value_a,
            "doc_b": self.doc_b,
            "field_b": self.field_b,
            "value_b": self.value_b,
            "fingerprint": self.fingerprint,
        }


@dataclass
class RuleContext:
    shipment: dict[str, Any]
    lc: dict[str, Any] | None = None
    invoice: dict[str, Any] | None = None
    packing_list: dict[str, Any] | None = None
    bill_of_lading: dict[str, Any] | None = None
    utilization_declaration: dict[str, Any] | None = None
    invoice_doc_id: str | None = None
    packing_list_doc_id: str | None = None
    bill_of_lading_doc_id: str | None = None
    ud_doc_id: str | None = None
    lc_doc_id: str | None = None
    other_invoices_on_lc: list[dict[str, Any]] = field(default_factory=list)
    ud_balances: list[dict[str, Any]] = field(default_factory=list)
    confirmed_doc_types: set[str] = field(default_factory=set)
    today: date = field(default_factory=dhaka_today)
