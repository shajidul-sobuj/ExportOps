#!/usr/bin/env python3
"""
ExportOps extraction bake-off runner.

Runs every document in a folder through three pipelines and (optionally)
writes the outputs, latency and cost into ExportOps_Extraction_Bakeoff.xlsx.

  P1  Gemini reads the original file (PDF/image) directly
  P2  OCR text -> Gemini (text only)
  P3  OCR text + page images -> Gemini

SETUP
  pip install -r requirements.txt
  export GEMINI_API_KEY=...            # from aistudio.google.com
  export OCR_SPACE_API_KEY=...         # only for --ocr ocrspace / combined (free key by email)
  # Tesseract: install the system binary plus the 'ben' (Bengali) language data
  # Bilingual English+Bengali documents: use --ocr tesseract or --ocr combined (OCR.space engine 2 is Latin-only)

DOCUMENT NAMES
  Name each file after its Doc ID from the workbook: INV-01.pdf, PL-03.jpg, LC-02.png
  INV-* -> invoice schema, PL-* -> packing list schema, LC-* -> letter of credit schema

EXAMPLES
  python bakeoff_runner.py --dry-run --docs ./docs --workbook ExportOps_Extraction_Bakeoff.xlsx
  python bakeoff_runner.py --docs ./docs --ocr ocrspace --workbook ExportOps_Extraction_Bakeoff.xlsx
  python bakeoff_runner.py --docs ./docs --ocr tesseract --pipelines P1,P3 --only INV-01,LC-02

PRIVACY
  Gemini's free tier may use your data to improve Google's products. Use dummy,
  synthetic or fully anonymised documents only. Real customer files need the paid tier.
"""
import argparse, base64, copy, csv, io, json, os, sys, time
from pathlib import Path

SCHEMA_FILE = Path(__file__).with_name("extraction_schemas.json")
PREFIX_TO_SCHEMA = {"INV": "invoice", "PL": "packing_list", "LC": "letter_of_credit"}
PIPELINE_COL = {"P1": 0, "P2": 1, "P3": 2}          # index used in the workbook
MIME = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg", ".webp": "image/webp"}

SYSTEM_PROMPT = (
    "You extract structured data from export shipping documents (commercial invoices, "
    "packing lists, letters of credit) for Bangladeshi garment exporters. "
    "Rules: copy values exactly as printed; never guess or infer a value that is not on the "
    "document; use null when a field is absent or unreadable and add a short note to "
    "extraction_warnings; dates must be ISO YYYY-MM-DD; numbers are plain numbers without "
    "currency symbols or thousand separators; currency is a 3-letter ISO code. "
    "Documents may contain English and Bengali (Bangla script), including stamps and handwriting. Copy Bengali text exactly as printed in its original script; do not translate or transliterate it, "
    "and mention in extraction_warnings when a value is in Bengali. Do not confuse Bengali digits with Latin digits: report numbers as plain Latin-digit numbers. "
    "Return only JSON that matches the schema."
)


# ------------------------------------------------------------------ helpers
def load_schemas():
    return json.loads(SCHEMA_FILE.read_text())


def schema_key_for(doc_id):
    return PREFIX_TO_SCHEMA.get(doc_id.split("-")[0].upper())


def to_legacy_schema(node):
    """Fallback for providers that reject JSON-Schema type arrays / additionalProperties."""
    node = copy.deepcopy(node)

    def walk(n):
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
    walk(node)
    return node


def render_pages(path, dpi=170, max_bytes=950_000):
    """Return a list of JPEG bytes, one per page, each kept under max_bytes (OCR.space free limit ~1MB)."""
    from PIL import Image
    pages = []
    if path.suffix.lower() == ".pdf":
        import pymupdf
        doc = pymupdf.open(path)
        for page in doc:
            pix = page.get_pixmap(dpi=dpi)
            pages.append(Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB"))
    else:
        pages.append(Image.open(path).convert("RGB"))
    out = []
    for img in pages:
        quality, scale = 85, 1.0
        while True:
            buf = io.BytesIO()
            im = img if scale == 1.0 else img.resize((int(img.width * scale), int(img.height * scale)))
            im.save(buf, "JPEG", quality=quality)
            if buf.tell() <= max_bytes or (quality <= 45 and scale <= 0.5):
                out.append(buf.getvalue())
                break
            if quality > 45:
                quality -= 10
            else:
                scale *= 0.8
    return out


# ------------------------------------------------------------------ OCR adapters
def ocr_space(page_jpegs, language="eng"):
    # NOTE: OCREngine=2 reads Latin-script languages only. It will NOT read Bengali.
    # Use --ocr tesseract (eng+ben) or --ocr combined for bilingual documents.
    import requests
    key = os.environ.get("OCR_SPACE_API_KEY")
    if not key:
        sys.exit("Set OCR_SPACE_API_KEY (free key: https://ocr.space/ocrapi/freekey)")
    pages = []
    for jpeg in page_jpegs:
        r = requests.post(
            "https://api.ocr.space/parse/image",
            headers={"apikey": key},
            files={"file": ("page.jpg", jpeg, "image/jpeg")},
            data={"language": language, "isOverlayRequired": "true", "OCREngine": os.environ.get("OCR_SPACE_ENGINE", "2"),
                  "scale": "true", "detectOrientation": "true"},
            timeout=120,
        )
        r.raise_for_status()
        j = r.json()
        if j.get("IsErroredOnProcessing"):
            raise RuntimeError(f"OCR.space error: {j.get('ErrorMessage')}")
        res = (j.get("ParsedResults") or [{}])[0]
        words = []
        for line in (res.get("TextOverlay") or {}).get("Lines", []):
            for w in line.get("Words", []):
                words.append({"text": w.get("WordText"), "left": w.get("Left"), "top": w.get("Top"),
                              "width": w.get("Width"), "height": w.get("Height")})
        pages.append({"text": res.get("ParsedText", ""), "words": words})
    return pages


def ocr_tesseract(page_jpegs, language="eng"):
    import pytesseract
    from PIL import Image
    pages = []
    for jpeg in page_jpegs:
        img = Image.open(io.BytesIO(jpeg))
        text = pytesseract.image_to_string(img, lang=language)
        d = pytesseract.image_to_data(img, lang=language, output_type=pytesseract.Output.DICT)
        words = [{"text": d["text"][i], "left": d["left"][i], "top": d["top"][i],
                  "width": d["width"][i], "height": d["height"][i], "conf": d["conf"][i]}
                 for i in range(len(d["text"])) if d["text"][i].strip()]
        pages.append({"text": text, "words": words})
    return pages


def ocr_combined(page_jpegs, language="eng+ben"):
    """English via OCR.space (engine 2) + English/Bengali via Tesseract; both texts go to the LLM."""
    a = ocr_space(page_jpegs, "eng")
    b = ocr_tesseract(page_jpegs, language)
    pages = []
    for pa, pb in zip(a, b):
        text = (f"[OCR A: OCR.space, English]\n{pa['text']}\n\n"
                f"[OCR B: Tesseract, English+Bengali]\n{pb['text']}")
        pages.append({"text": text, "words": pa["words"]})
    return pages


def ocr_dry(page_jpegs, language="eng"):
    return [{"text": f"[dry-run OCR text page {i + 1}]", "words": []} for i in range(len(page_jpegs))]


OCR_ENGINES = {"ocrspace": ocr_space, "tesseract": ocr_tesseract, "combined": ocr_combined, "dry": ocr_dry}


def run_ocr(doc_path, engine, language, cache_dir):
    cache = cache_dir / f"{doc_path.stem}.{engine}.json"
    if cache.exists():
        return json.loads(cache.read_text())
    t0 = time.time()
    pages = OCR_ENGINES[engine](render_pages(doc_path), language)
    result = {"engine": engine, "latency_s": round(time.time() - t0, 3), "page_count": len(pages), "pages": pages}
    cache.write_text(json.dumps(result, ensure_ascii=False))
    return result


def ocr_text(ocr):
    return "\n\n".join(f"--- page {i + 1} ---\n{p['text']}" for i, p in enumerate(ocr["pages"]))


# ------------------------------------------------------------------ Gemini
class Gemini:
    def __init__(self, model, dry=False):
        self.model, self.dry = model, dry
        if not dry:
            key = os.environ.get("GEMINI_API_KEY")
            if not key:
                sys.exit("Set GEMINI_API_KEY (from https://aistudio.google.com)")
            from google import genai
            self.genai = genai
            from google.genai import types
            self.types = types
            self.client = genai.Client(api_key=key)

    def extract(self, schema, parts_spec, retries=4):
        """parts_spec: list of ('text', str) | ('bytes', data, mime). Returns (dict, in_tokens, out_tokens)."""
        if self.dry:
            return {k: None for k in schema["properties"]}, 0, 0
        t = self.types
        parts = [t.Part.from_text(text=p[1]) if p[0] == "text" else t.Part.from_bytes(data=p[1], mime_type=p[2])
                 for p in parts_spec]
        contents = [t.Content(role="user", parts=parts)]
        use_legacy = False
        for attempt in range(retries):
            try:
                cfg = dict(system_instruction=SYSTEM_PROMPT, temperature=0, response_mime_type="application/json")
                if use_legacy:
                    cfg["response_schema"] = to_legacy_schema(schema)
                else:
                    cfg["response_json_schema"] = schema
                resp = self.client.models.generate_content(
                    model=self.model, contents=contents, config=t.GenerateContentConfig(**cfg))
                usage = resp.usage_metadata
                return (json.loads(resp.text),
                        getattr(usage, "prompt_token_count", 0) or 0,
                        getattr(usage, "candidates_token_count", 0) or 0)
            except Exception as e:  # noqa: BLE001
                msg = str(e)
                if ("schema" in msg.lower() or "INVALID_ARGUMENT" in msg) and not use_legacy:
                    use_legacy = True          # retry once with the nullable/OpenAPI-style schema
                    continue
                if "429" in msg or "RESOURCE_EXHAUSTED" in msg or "503" in msg or "UNAVAILABLE" in msg:
                    time.sleep(10 * (2 ** attempt))
                    continue
                raise
        raise RuntimeError("Gemini call failed after retries")


def build_parts(pipeline, doc_path, ocr):
    mime = MIME[doc_path.suffix.lower()]
    if pipeline == "P1":
        return [("text", "Extract the document into the schema."), ("bytes", doc_path.read_bytes(), mime)]
    text = ocr_text(ocr)
    if pipeline == "P2":
        return [("text", "Extract the document into the schema. The text below came from OCR and may contain "
                         "errors; do not invent values to repair it.\n\n" + text)]
    # P3
    parts = [("text", "Extract the document into the schema. The OCR text below may contain errors; when the "
                      "page images are provided, trust the image over the OCR text.\n\n" + text)]
    for jpeg in render_pages(doc_path):
        parts.append(("bytes", jpeg, "image/jpeg"))
    return parts


# ------------------------------------------------------------------ workbook export
def cell_text(field, data):
    """Turn the extracted JSON into the short text shown in the scoring sheet for one field row."""
    def fmt(v):
        if v is None:
            return "null"
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, (list, dict)):
            return json.dumps(v, ensure_ascii=False)
        return str(v)
    if field.startswith("line_items"):
        rows = data.get("line_items") or []
        return " | ".join(f"{r.get('style_number')}:{r.get('quantity')}x{r.get('unit_price')}={r.get('amount')}" for r in rows) or "null"
    if field.startswith("tolerance"):
        return f"+{fmt(data.get('tolerance_plus_percent'))} / -{fmt(data.get('tolerance_minus_percent'))}"
    if field == "required_documents":
        rows = data.get("required_documents") or []
        return " | ".join(f"{r.get('document')} ({r.get('originals')}+{r.get('copies')})" for r in rows) or "null"
    if field == "po_numbers":
        return ", ".join(data.get("po_numbers") or []) or "null"
    return fmt(data.get(field))


def export_workbook(src, dst, outputs, metrics):
    from openpyxl import load_workbook
    wb = load_workbook(src)
    sc, dc = wb["Scores"], wb["Docs"]
    out_col = {"P1": 7, "P2": 9, "P3": 11}               # G, I, K in Scores
    lat_col = {"P1": 7, "P2": 8, "P3": 9}                # G, H, I in Docs
    cost_col = {"P1": 10, "P2": 11, "P3": 12}            # J, K, L in Docs
    for row in range(2, sc.max_row + 1):
        doc_id, field = sc.cell(row, 1).value, sc.cell(row, 4).value
        if not doc_id or not field:
            continue
        for p, col in out_col.items():
            data = outputs.get((doc_id, p))
            if data is not None:
                sc.cell(row, col, cell_text(field, data))
    for row in range(2, dc.max_row + 1):
        doc_id = dc.cell(row, 1).value
        for p in PIPELINE_COL:
            m = metrics.get((doc_id, p))
            if m:
                dc.cell(row, lat_col[p], m["latency_s"])
                dc.cell(row, cost_col[p], m["cost_usd"])
    wb.save(dst)


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--docs", required=True, help="folder with INV-01.pdf, PL-01.jpg, LC-01.png ...")
    ap.add_argument("--out", default="results", help="output folder (raw JSON, OCR cache, results.csv)")
    ap.add_argument("--workbook", help="path to ExportOps_Extraction_Bakeoff.xlsx to fill in")
    ap.add_argument("--workbook-out", help="where to save the filled workbook (default: <out>/filled_workbook.xlsx)")
    ap.add_argument("--pipelines", default="P1,P2,P3")
    ap.add_argument("--ocr", default="ocrspace", choices=["ocrspace", "tesseract", "combined"])
    ap.add_argument("--ocr-lang", default=None, help="Tesseract language(s); default eng+ben for tesseract/combined, eng for ocrspace")
    ap.add_argument("--model", default=os.environ.get("GEMINI_MODEL", "gemini-3.6-flash"),
                    help="Gemini model id; confirm the current name in AI Studio")
    ap.add_argument("--price-in", type=float, default=0.0, help="USD per 1M input tokens (from the pricing page)")
    ap.add_argument("--price-out", type=float, default=0.0, help="USD per 1M output tokens")
    ap.add_argument("--ocr-price-per-1k-pages", type=float, default=0.0)
    ap.add_argument("--only", default="", help="comma-separated Doc IDs to run")
    ap.add_argument("--sleep", type=float, default=4.0, help="seconds between Gemini calls (free-tier rate limits)")
    ap.add_argument("--dry-run", action="store_true", help="no API calls; tests file handling and workbook export")
    args = ap.parse_args()

    schemas = load_schemas()
    out = Path(args.out); (out / "ocr").mkdir(parents=True, exist_ok=True); (out / "raw").mkdir(exist_ok=True)
    pipelines = [p.strip().upper() for p in args.pipelines.split(",") if p.strip()]
    only = {x.strip().upper() for x in args.only.split(",") if x.strip()}
    ocr_engine = "dry" if args.dry_run else args.ocr
    ocr_lang = args.ocr_lang or ("eng" if args.ocr == "ocrspace" or args.dry_run else "eng+ben")
    gem = Gemini(args.model, dry=args.dry_run)

    docs = sorted(p for p in Path(args.docs).iterdir() if p.suffix.lower() in MIME)
    outputs, metrics, rows = {}, {}, []
    for doc in docs:
        doc_id = doc.stem.upper()
        if only and doc_id not in only:
            continue
        key = schema_key_for(doc_id)
        if not key:
            print(f"skip {doc.name}: name must start with INV-, PL- or LC-"); continue
        schema = schemas[key]
        ocr = None
        for p in pipelines:
            row = {"doc_id": doc_id, "pipeline": p, "ok": False, "latency_s": "", "in_tokens": 0,
                   "out_tokens": 0, "cost_usd": 0.0, "missing_keys": "", "error": ""}
            try:
                t0 = time.time()
                ocr_latency = ocr_cost = 0.0
                if p in ("P2", "P3"):
                    ocr = ocr or run_ocr(doc, ocr_engine, ocr_lang, out / "ocr")
                    ocr_latency = ocr["latency_s"]
                    ocr_cost = ocr["page_count"] * args.ocr_price_per_1k_pages / 1000
                data, tin, tout = gem.extract(schema, build_parts(p, doc, ocr))
                latency = round(time.time() - t0 + ocr_latency, 2)
                cost = round(tin * args.price_in / 1e6 + tout * args.price_out / 1e6 + ocr_cost, 6)
                missing = sorted(set(schema["required"]) - set(data))
                (out / "raw" / f"{doc_id}.{p}.json").write_text(json.dumps(data, indent=2, ensure_ascii=False))
                outputs[(doc_id, p)] = data
                metrics[(doc_id, p)] = {"latency_s": latency, "cost_usd": cost}
                row.update(ok=True, latency_s=latency, in_tokens=tin, out_tokens=tout, cost_usd=cost,
                           missing_keys=";".join(missing))
                print(f"{doc_id} {p}: ok  {latency}s  in={tin} out={tout}  missing_keys={len(missing)}")
            except Exception as e:  # noqa: BLE001
                row["error"] = str(e)[:300]
                print(f"{doc_id} {p}: FAILED  {row['error']}")
            rows.append(row)
            if not args.dry_run:
                time.sleep(args.sleep)

    with open(out / "results.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["doc_id"])
        w.writeheader(); w.writerows(rows)
    print(f"\nwrote {out / 'results.csv'} and {len(outputs)} raw JSON files")

    if args.workbook:
        dst = args.workbook_out or str(out / "filled_workbook.xlsx")
        export_workbook(args.workbook, dst, outputs, metrics)
        print(f"filled workbook saved to {dst}. Now type the Truth column and score each field.")


if __name__ == "__main__":
    main()
