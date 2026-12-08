"""Gemini structured extraction client ported from reference/bakeoff_runner.py."""

from __future__ import annotations

import json
import threading
import time
from dataclasses import dataclass
from typing import Any, Callable

from app.config import PipelineMode, Settings
from app.services.ocr import format_ocr_text
from app.services.render import RenderedPage
from app.services.schemas import to_legacy_schema, validate_extracted_payload

# Verbatim system prompt from docs/IMPLEMENTATION.md Section 6.3
SYSTEM_PROMPT = (
    "You extract structured data from export shipping documents (commercial invoices, "
    "packing lists, letters of credit, bills of lading, utilization declarations) for Bangladeshi garment exporters. Rules: copy values "
    "exactly as printed; never guess or infer a value that is not on the document; use null "
    "when a field is absent or unreadable and add a short note to extraction_warnings; dates "
    "must be ISO YYYY-MM-DD; numbers are plain numbers without currency symbols or thousand "
    "separators; currency is a 3-letter ISO code. Documents may contain English and Bengali "
    "(Bangla script), including stamps and handwriting. Copy Bengali text exactly as printed "
    "in its original script; do not translate or transliterate it, and mention in "
    "extraction_warnings when a value is in Bengali. Do not confuse Bengali digits with Latin "
    "digits: report numbers as plain Latin-digit numbers. Return only JSON that matches the schema."
)

# Section 15.3: at most 3 concurrent Gemini calls per worker instance
GEMINI_SEMAPHORE = threading.Semaphore(3)
RETRY_BACKOFFS_SECONDS = (10, 20, 40)


PartSpec = tuple[str, str] | tuple[str, bytes, str]


@dataclass(frozen=True)
class GeminiExtractionResult:
    data: dict[str, Any]
    tokens_in: int
    tokens_out: int
    cost_usd: float


def compute_cost_usd(
    tokens_in: int,
    tokens_out: int,
    price_in_per_m: float,
    price_out_per_m: float,
) -> float:
    return round((tokens_in * price_in_per_m + tokens_out * price_out_per_m) / 1_000_000.0, 6)


def build_parts(
    pipeline: PipelineMode,
    original_bytes: bytes,
    original_mime: str,
    rendered_pages: list[RenderedPage],
    ocr_pages: list[dict[str, Any]],
) -> list[PartSpec]:
    """Construct user prompt parts according to EXTRACTION_PIPELINE (P1, P2, P3)."""
    if pipeline == "P1":
        return [
            ("text", "Extract the document into the schema."),
            ("bytes", original_bytes, original_mime),
        ]

    text = format_ocr_text(ocr_pages)
    if pipeline == "P2":
        return [
            (
                "text",
                "Extract the document into the schema. The text below came from OCR and may contain "
                "errors; do not invent values to repair it.\n\n" + text,
            )
        ]

    # P3: OCR text + rendered page JPEGs
    parts: list[PartSpec] = [
        (
            "text",
            "Extract the document into the schema. The OCR text below may contain errors; when the "
            "page images are provided, trust the image over the OCR text.\n\n" + text,
        )
    ]
    for page in rendered_pages:
        parts.append(("bytes", page.jpeg_bytes, "image/jpeg"))
    return parts


def _is_retryable_error(exc: Exception) -> bool:
    if isinstance(exc, (json.JSONDecodeError, ValueError)):
        return True
    msg = str(exc).upper()
    return any(
        marker in msg
        for marker in ("429", "RESOURCE_EXHAUSTED", "500", "502", "503", "504", "UNAVAILABLE", "INTERNAL", "TIMEOUT")
    )


def _is_schema_rejection(exc: Exception) -> bool:
    msg = str(exc)
    return "schema" in msg.lower() or "INVALID_ARGUMENT" in msg


class GeminiExtractor:
    """Wrapper around google-genai with retries, legacy schema fallback, and cost accounting."""

    def __init__(
        self,
        settings: Settings,
        sleep_fn: Callable[[float], None] = time.sleep,
        client: Any | None = None,
    ) -> None:
        self.settings = settings
        self.sleep_fn = sleep_fn
        self._client = client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self.settings.gemini_api_key:
            raise RuntimeError("GEMINI_API_KEY is not configured.")
        from google import genai
        from google.genai import types

        self._client = genai.Client(
            api_key=self.settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=90_000),
        )
        return self._client

    def _call_once(self, schema: dict[str, Any], parts_spec: list[PartSpec], use_legacy: bool) -> tuple[str, int, int]:
        from google.genai import types

        client = self._get_client()
        parts = [
            types.Part.from_text(text=p[1])
            if p[0] == "text"
            else types.Part.from_bytes(data=p[1], mime_type=p[2])
            for p in parts_spec
        ]
        contents = [types.Content(role="user", parts=parts)]

        cfg: dict[str, Any] = {
            "system_instruction": SYSTEM_PROMPT,
            "temperature": 0,
            "response_mime_type": "application/json",
        }
        if use_legacy:
            cfg["response_schema"] = to_legacy_schema(schema)
        else:
            cfg["response_json_schema"] = schema

        with GEMINI_SEMAPHORE:
            resp = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=contents,
                config=types.GenerateContentConfig(**cfg),
            )
        usage = getattr(resp, "usage_metadata", None)
        tokens_in = int(getattr(usage, "prompt_token_count", 0) or 0)
        tokens_out = int(getattr(usage, "candidates_token_count", 0) or 0)
        return str(resp.text or ""), tokens_in, tokens_out

    def extract(
        self,
        doc_type: str,
        schema: dict[str, Any],
        parts_spec: list[PartSpec],
        max_retries: int = 3,
    ) -> GeminiExtractionResult:
        """Call Gemini, validate against schema, retry up to 3 times on transient/schema errors."""
        use_legacy = False
        retry_count = 0
        last_error: Exception | None = None

        while True:
            try:
                raw_text, tokens_in, tokens_out = self._call_once(schema, parts_spec, use_legacy=use_legacy)
                parsed = json.loads(raw_text)
                schema_errors = validate_extracted_payload(doc_type, parsed)
                if schema_errors:
                    raise ValueError(f"Invalid extraction JSON: {'; '.join(schema_errors[:3])}")
                cost = compute_cost_usd(
                    tokens_in,
                    tokens_out,
                    self.settings.gemini_price_in_per_m,
                    self.settings.gemini_price_out_per_m,
                )
                return GeminiExtractionResult(
                    data=parsed,
                    tokens_in=tokens_in,
                    tokens_out=tokens_out,
                    cost_usd=cost,
                )
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                if _is_schema_rejection(exc) and not use_legacy:
                    use_legacy = True
                    continue
                if retry_count < max_retries and _is_retryable_error(exc):
                    delay = RETRY_BACKOFFS_SECONDS[min(retry_count, len(RETRY_BACKOFFS_SECONDS) - 1)]
                    retry_count += 1
                    self.sleep_fn(delay)
                    continue
                raise

        raise RuntimeError(f"Gemini extraction failed after retries: {last_error}")
