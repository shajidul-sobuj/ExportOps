"""Schema loader and OpenAPI/legacy conversion ported from reference/bakeoff_runner.py."""

from __future__ import annotations

import copy
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

SCHEMA_PATH = Path(__file__).resolve().parents[2] / "schemas" / "extraction_schemas.json"

SUPPORTED_DOC_TYPES = (
    "invoice",
    "packing_list",
    "letter_of_credit",
    "bill_of_lading",
    "utilization_declaration",
)


@lru_cache(maxsize=1)
def load_all_schemas() -> dict[str, Any]:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def get_schema(doc_type: str) -> dict[str, Any]:
    schemas = load_all_schemas()
    if doc_type not in SUPPORTED_DOC_TYPES or doc_type not in schemas:
        raise ValueError(f"Unsupported doc_type for extraction: {doc_type!r}")
    return copy.deepcopy(schemas[doc_type])


def to_legacy_schema(node: Any) -> Any:
    """Fallback for providers that reject JSON-Schema type arrays / additionalProperties."""
    cloned = copy.deepcopy(node)

    def walk(n: Any) -> None:
        if isinstance(n, dict):
            n.pop("additionalProperties", None)
            n.pop("title", None)
            t = n.get("type")
            if isinstance(t, list):
                non_null = [x for x in t if x != "null"]
                n["type"] = non_null[0] if non_null else "string"
                if "null" in t:
                    n["nullable"] = True
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for v in n:
                walk(v)

    walk(cloned)
    return cloned


def validate_extracted_payload(doc_type: str, data: Any) -> list[str]:
    """Validate that Gemini output is a dict containing every required key of the schema."""
    if not isinstance(data, dict):
        return ["Extraction payload must be a JSON object"]

    schema = get_schema(doc_type)
    errors: list[str] = []
    required: list[str] = schema.get("required", [])
    props: dict[str, Any] = schema.get("properties", {})

    for key in required:
        if key not in data:
            errors.append(f"Missing required key: {key}")

    for key, value in data.items():
        if key not in props:
            errors.append(f"Unexpected key: {key}")
            continue
        spec = props[key]
        expected_type = spec.get("type")
        if expected_type == "array" and not isinstance(value, list):
            errors.append(f"Field {key} must be an array")

    return errors
