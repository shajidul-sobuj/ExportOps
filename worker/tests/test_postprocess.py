"""Unit tests for Section 6.5 post-processing normalisers and warnings."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from app.services.postprocess import (
    contains_bengali,
    normalize_currency,
    normalize_digits,
    postprocess_extraction,
    to_iso_date,
    to_number,
)


def test_normalize_digits_converts_bengali_numerals() -> None:
    assert normalize_digits("ইনভয়েস-২০২৬/০৪৫") == "ইনভয়েস-2026/045"
    assert normalize_digits("১২৫,০০০.৫০") == "125,000.50"


def test_to_number_strips_symbols_commas_and_bengali_digits() -> None:
    assert to_number("US$ 125,000.50") == Decimal("125000.50")
    assert to_number("€1,200") == Decimal("1200")
    assert to_number("৳৫২,০০০.০০") == Decimal("52000.00")
    assert to_number(6000) == Decimal("6000")
    assert to_number(None) is None
    assert to_number("N/A") is None
    assert to_number(True) is None


def test_to_iso_date_parses_common_and_day_first_dates() -> None:
    assert to_iso_date("2026-12-12") == "2026-12-12"
    assert to_iso_date("12 Dec 2026") == "2026-12-12"
    assert to_iso_date("05/11/2026") == "2026-11-05"  # day-first
    assert to_iso_date("১২/১২/২০২৬") == "2026-12-12"
    assert to_iso_date("2026-02-30") is None  # impossible date
    assert to_iso_date("not a date") is None


def test_normalize_currency() -> None:
    assert normalize_currency("US$") == ("USD", None)
    assert normalize_currency("$") == ("USD", None)
    assert normalize_currency("€") == ("EUR", None)
    assert normalize_currency("£") == ("GBP", None)
    assert normalize_currency("cad") == ("CAD", None)
    code, warn = normalize_currency("DOLLARS")
    assert code is None
    assert warn is not None


def test_postprocess_invoice_normalises_fields_and_adds_warnings() -> None:
    raw = {
        "invoice_number": "INV-২০২৬/০৪৫",
        "invoice_date": "12 Dec 2026",
        "seller_name": "স্যাম্পল গার্মেন্টস লিমিটেড",
        "seller_address": "Gazipur, Bangladesh",
        "buyer_name": "Northwind Retail GmbH",
        "buyer_address": "Hamburg, Germany",
        "consignee_name": None,
        "currency": "US$",
        "total_amount": "125,000.555",
        "incoterm": "FOB Chattogram",
        "payment_terms": "LC at sight",
        "lc_number": None,
        "lc_date": "2020-01-01",
        "po_numbers": ["৪৪৭১", "4472"],
        "port_of_loading": "Chattogram",
        "port_of_discharge": "Hamburg",
        "country_of_origin": "Bangladesh",
        "total_quantity": "৬,০০০",
        "quantity_unit": "PCS",
        "line_items": [
            {
                "description": "Cotton T-Shirt",
                "style_number": "ST-১০১",
                "hs_code": "৬১০৯.১০",
                "quantity": "6,000",
                "unit": "PCS",
                "unit_price": "20.83",
                "amount": "125,000.555",
            }
        ],
        "extraction_warnings": [],
    }

    processed, warnings = postprocess_extraction("invoice", raw, today=date(2026, 12, 2))

    assert processed["invoice_number"] == "INV-2026/045"
    assert processed["invoice_date"] == "2026-12-12"
    assert processed["seller_name"] == "স্যাম্পল গার্মেন্টস লিমিটেড"  # Bengali script preserved
    assert contains_bengali(processed["seller_name"]) is True
    assert processed["currency"] == "USD"
    assert processed["total_amount"] == 125000.555
    assert processed["total_quantity"] == 6000
    assert processed["po_numbers"] == ["4471", "4472"]
    assert processed["line_items"][0]["hs_code"] == "6109.10"

    joined = " | ".join(warnings)
    assert "more than 2 decimal places" in joined
    assert "more than 2 years" in joined
    assert "Expected field 'lc_number' is missing" in joined
    assert "contains Bengali" in joined
