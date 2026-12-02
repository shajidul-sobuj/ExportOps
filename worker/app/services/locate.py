"""Locate extracted scalar fields on OCR word bounding boxes (Section 6.6)."""

from __future__ import annotations

import re
from typing import Any

from rapidfuzz import fuzz

MIN_MATCH_SCORE = 85.0
MAX_WINDOW_WORDS = 8

NUMERIC_FIELDS = frozenset(
    {
        "total_amount",
        "amount",
        "total_quantity",
        "total_cartons",
        "gross_weight_kg",
        "net_weight_kg",
        "total_cbm",
        "tolerance_plus_percent",
        "tolerance_minus_percent",
        "presentation_period_days",
    }
)

SKIP_FIELDS = frozenset(
    {
        "line_items",
        "carton_lines",
        "required_documents",
        "additional_conditions",
        "extraction_warnings",
    }
)


def _digits_only(text: str) -> str:
    return re.sub(r"\D+", "", text)


def _norm_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.casefold()).strip()


def _format_target(field_name: str, value: Any) -> tuple[str, bool]:
    """Return (search_string, is_numeric)."""
    if field_name in NUMERIC_FIELDS or isinstance(value, (int, float)):
        raw = str(value)
        if raw.endswith(".0"):
            raw = raw[:-2]
        return _digits_only(raw), True
    if isinstance(value, list):
        joined = " ".join(str(v) for v in value if v is not None)
        return _norm_text(joined), False
    return _norm_text(str(value)), False


def _merge_boxes(
    words: list[dict[str, Any]],
    page_num: int,
    page_width: float,
    page_height: float,
    score: float,
) -> dict[str, Any]:
    left = min(float(w.get("left", 0)) for w in words)
    top = min(float(w.get("top", 0)) for w in words)
    right = max(float(w.get("left", 0)) + float(w.get("width", 0)) for w in words)
    bottom = max(float(w.get("top", 0)) + float(w.get("height", 0)) for w in words)

    w_denom = max(page_width, 1.0)
    h_denom = max(page_height, 1.0)
    x = max(0.0, min(1.0, left / w_denom))
    y = max(0.0, min(1.0, top / h_denom))
    w = max(0.0, min(1.0 - x, (right - left) / w_denom))
    h = max(0.0, min(1.0 - y, (bottom - top) / h_denom))
    return {
        "page": page_num,
        "x": round(x, 4),
        "y": round(y, 4),
        "w": round(w, 4),
        "h": round(h, 4),
        "score": round(score, 1),
    }


def locate_single_field(
    field_name: str,
    value: Any,
    ocr_pages: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Find the best bounding box for a scalar value across OCR pages (1-8 word sliding window)."""
    if value is None or isinstance(value, bool):
        return None
    target, is_numeric = _format_target(field_name, value)
    if not target:
        return None

    best_score = 0.0
    best_match: dict[str, Any] | None = None

    for page_idx, page in enumerate(ocr_pages, start=1):
        words = page.get("words") or []
        if not words:
            continue
        page_w = float(page.get("width") or 1000)
        page_h = float(page.get("height") or 1400)
        n_words = len(words)

        for start in range(n_words):
            max_end = min(n_words, start + MAX_WINDOW_WORDS)
            for end in range(start + 1, max_end + 1):
                window_words = words[start:end]
                joined = " ".join(str(w.get("text") or "") for w in window_words)
                if is_numeric:
                    cand = _digits_only(joined)
                    if not cand or cand != target:
                        continue
                    score = 100.0
                else:
                    cand = _norm_text(joined)
                    if not cand:
                        continue
                    score = float(fuzz.ratio(target, cand))
                    if score < MIN_MATCH_SCORE:
                        continue

                if score > best_score:
                    best_score = score
                    best_match = _merge_boxes(window_words, page_idx, page_w, page_h, score)
                    if score == 100.0:
                        return best_match

    return best_match


def locate_field_boxes(
    extracted: dict[str, Any],
    ocr_pages: list[dict[str, Any]] | None,
) -> dict[str, dict[str, Any]]:
    """Best-effort locator returning {field_name: {page, x, y, w, h, score}}. Never raises."""
    if not extracted or not ocr_pages:
        return {}

    boxes: dict[str, dict[str, Any]] = {}
    for key, value in extracted.items():
        if key in SKIP_FIELDS or value is None or isinstance(value, (dict, bool)):
            continue
        if isinstance(value, list) and key != "po_numbers":
            continue
        try:
            box = locate_single_field(key, value, ocr_pages)
            if box is not None:
                boxes[key] = box
        except Exception:
            continue
    return boxes
