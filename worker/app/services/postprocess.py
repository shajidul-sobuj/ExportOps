"""Pure post-processing normalisers and warning checks (Section 6.5)."""

from __future__ import annotations

import copy
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any

BENGALI_DIGIT_MAP = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
BENGALI_SCRIPT_RE = re.compile(r"[\u0980-\u09FF]")

CURRENCY_ALIASES: dict[str, str] = {
    "$": "USD",
    "US$": "USD",
    "USD": "USD",
    "US DOLLAR": "USD",
    "US DOLLARS": "USD",
    "€": "EUR",
    "EUR": "EUR",
    "EURO": "EUR",
    "£": "GBP",
    "GBP": "GBP",
    "৳": "BDT",
    "TK": "BDT",
    "BDT": "BDT",
    "TAKA": "BDT",
}

DATE_FORMATS = (
    "%Y-%m-%d",
    "%d %b %Y",
    "%d %B %Y",
    "%d-%b-%Y",
    "%d-%B-%Y",
    "%d/%m/%Y",
    "%d-%m-%Y",
    "%d.%m.%Y",
    "%d/%m/%y",
    "%d-%m-%y",
    "%Y/%m/%d",
    "%b %d, %Y",
    "%B %d, %Y",
)

EXPECTED_FIELDS: dict[str, tuple[str, ...]] = {
    "invoice": ("invoice_number", "invoice_date", "total_amount", "currency", "lc_number"),
    "packing_list": ("invoice_number", "total_quantity", "total_cartons"),
    "letter_of_credit": ("lc_number", "amount", "currency", "expiry_date", "latest_shipment_date"),
    "bill_of_lading": ("bl_number", "on_board_date", "port_of_loading", "port_of_discharge"),
    "utilization_declaration": ("ud_number", "issuer", "lc_number", "allowed_qty"),
}


def normalize_digits(value: str) -> str:
    """Convert Bengali digits (০-৯) to Latin digits (0-9)."""
    return value.translate(BENGALI_DIGIT_MAP)


def contains_bengali(value: str) -> bool:
    """Return True if the string contains any Bengali Unicode characters."""
    return bool(BENGALI_SCRIPT_RE.search(value))


def to_number(value: Any) -> Decimal | None:
    """Strip currency symbols and thousand separators, returning Decimal or None."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, Decimal):
        return value if value.is_finite() else None
    if isinstance(value, (int, float)):
        try:
            d = Decimal(str(value))
            return d if d.is_finite() else None
        except InvalidOperation:
            return None

    text = normalize_digits(str(value)).strip()
    if not text:
        return None

    # Strip known currency prefixes/symbols, commas, and spaces
    cleaned = re.sub(r"(?i)US\$", "", text)
    cleaned = re.sub(r"(?i)\b(?:USD|EUR|GBP|BDT|TK)\b", "", cleaned)
    cleaned = cleaned.replace("$", "").replace("€", "").replace("£", "").replace("৳", "")
    cleaned = cleaned.replace(",", "").replace(" ", "").strip()
    if not cleaned:
        return None

    try:
        d = Decimal(cleaned)
        return d if d.is_finite() else None
    except InvalidOperation:
        return None


def to_iso_date(value: Any) -> str | None:
    """Parse ISO or common printed dates (day-first) into YYYY-MM-DD; reject impossible dates."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()

    raw = normalize_digits(str(value)).strip()
    if not raw:
        return None

    # Remove ordinal suffixes like 12th, 1st, 2nd, 3rd
    cleaned = re.sub(r"\b(\d{1,2})(?:st|nd|rd|th)\b", r"\1", raw, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    for fmt in DATE_FORMATS:
        try:
            parsed = datetime.strptime(cleaned, fmt).date()
            return parsed.isoformat()
        except ValueError:
            continue
    return None


def normalize_currency(value: Any) -> tuple[str | None, str | None]:
    """Normalise currency symbol/name to 3-letter ISO 4217 code, or (None, warning)."""
    if value is None:
        return None, None
    raw = str(value).strip()
    if not raw:
        return None, None

    upper = raw.upper()
    if upper in CURRENCY_ALIASES:
        return CURRENCY_ALIASES[upper], None
    if re.fullmatch(r"[A-Z]{3}", upper):
        return upper, None
    return None, f"Unrecognized currency value '{raw}'"


def _decimal_places(num: Decimal) -> int:
    exp = num.normalize().as_tuple().exponent
    if isinstance(exp, int) and exp < 0:
        return -exp
    return 0


def _decimal_to_json_number(num: Decimal | None) -> float | int | None:
    if num is None:
        return None
    if num == num.to_integral_value():
        return int(num)
    return float(num)


def _check_date_range(field: str, iso_date: str | None, today: date, warnings: list[str]) -> None:
    if not iso_date:
        return
    parsed = date.fromisoformat(iso_date)
    if abs((parsed - today).days) > 730:
        warnings.append(f"Field '{field}' date {iso_date} is more than 2 years from today; please verify")


def _scan_bengali_warnings(obj: Any, prefix: str, warnings: list[str]) -> None:
    if isinstance(obj, str):
        if contains_bengali(obj):
            warnings.append(f"Field '{prefix}' contains Bengali, please verify")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if k == "extraction_warnings":
                continue
            child = f"{prefix}.{k}" if prefix else k
            _scan_bengali_warnings(v, child, warnings)
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            _scan_bengali_warnings(item, f"{prefix}[{idx}]", warnings)


def postprocess_extraction(
    doc_type: str,
    raw: dict[str, Any],
    today: date | None = None,
) -> tuple[dict[str, Any], list[str]]:
    """Normalise extracted JSON values and compute field-level warnings."""
    ref_today = today or date.today()
    data = copy.deepcopy(raw)
    warnings: list[str] = [
        str(w) for w in (data.get("extraction_warnings") or []) if isinstance(w, str) and w.strip()
    ]

    # Normalise currency when present in schema
    if "currency" in data:
        norm_curr, curr_warn = normalize_currency(data.get("currency"))
        data["currency"] = norm_curr
        if curr_warn:
            warnings.append(curr_warn)

    # Normalise ID fields (convert Bengali digits -> Latin digits)
    for id_field in ("invoice_number", "lc_number", "packing_list_number", "bl_number", "ud_number"):
        if isinstance(data.get(id_field), str):
            data[id_field] = normalize_digits(data[id_field]).strip() or None

    for list_field in ("po_numbers", "container_numbers"):
        if isinstance(data.get(list_field), list):
            data[list_field] = [
                normalize_digits(str(item)).strip() for item in data[list_field] if str(item).strip()
            ]

    # Normalise dates
    for date_field in (
        "invoice_date",
        "lc_date",
        "packing_list_date",
        "issue_date",
        "expiry_date",
        "latest_shipment_date",
        "bl_date",
        "on_board_date",
    ):
        if date_field in data and data[date_field] is not None:
            iso = to_iso_date(data[date_field])
            if iso is None:
                warnings.append(f"Field '{date_field}' had unreadable date '{data[date_field]}'")
            data[date_field] = iso
            _check_date_range(date_field, iso, ref_today, warnings)

    # Normalise money fields and check > 2 decimals
    for money_field in ("total_amount", "amount"):
        if money_field in data and data[money_field] is not None:
            dec = to_number(data[money_field])
            if dec is None:
                warnings.append(f"Field '{money_field}' could not be parsed as a number")
                data[money_field] = None
            else:
                if _decimal_places(dec) > 2:
                    warnings.append(f"Field '{money_field}' has more than 2 decimal places")
                data[money_field] = _decimal_to_json_number(dec)

    # Normalise other numeric fields
    for num_field in (
        "total_quantity",
        "gross_weight_kg",
        "net_weight_kg",
        "total_cbm",
        "tolerance_plus_percent",
        "tolerance_minus_percent",
        "allowed_qty",
        "garment_qty",
    ):
        if num_field in data and data[num_field] is not None:
            dec = to_number(data[num_field])
            data[num_field] = _decimal_to_json_number(dec)

    for int_field in ("total_cartons", "presentation_period_days"):
        if int_field in data and data[int_field] is not None:
            dec = to_number(data[int_field])
            data[int_field] = int(dec) if dec is not None else None

    # Normalise invoice line items
    if isinstance(data.get("line_items"), list):
        for idx, line in enumerate(data["line_items"]):
            if not isinstance(line, dict):
                continue
            if isinstance(line.get("hs_code"), str):
                line["hs_code"] = normalize_digits(line["hs_code"]).strip() or None
            if isinstance(line.get("style_number"), str):
                line["style_number"] = normalize_digits(line["style_number"]).strip() or None
            for field in ("quantity", "unit_price", "amount"):
                if line.get(field) is not None:
                    dec = to_number(line[field])
                    if field in ("unit_price", "amount") and dec is not None and _decimal_places(dec) > 2:
                        warnings.append(f"line_items[{idx}].{field} has more than 2 decimal places")
                    line[field] = _decimal_to_json_number(dec)

    # Normalise packing list carton lines
    if isinstance(data.get("carton_lines"), list):
        for line in data["carton_lines"]:
            if not isinstance(line, dict):
                continue
            for int_k in ("carton_from", "carton_to"):
                if line.get(int_k) is not None:
                    dec = to_number(line[int_k])
                    line[int_k] = int(dec) if dec is not None else None
            for num_k in ("quantity_pcs", "gross_weight_kg", "net_weight_kg"):
                if line.get(num_k) is not None:
                    line[num_k] = _decimal_to_json_number(to_number(line[num_k]))

    # Missing expected fields warning
    for expected in EXPECTED_FIELDS.get(doc_type, ()):
        if data.get(expected) is None:
            warnings.append(f"Expected field '{expected}' is missing or null")

    # Bengali script verification warning
    _scan_bengali_warnings(data, "", warnings)

    # Deduplicate warnings while preserving order
    deduped = list(dict.fromkeys(warnings))
    data["extraction_warnings"] = deduped
    return data, deduped
