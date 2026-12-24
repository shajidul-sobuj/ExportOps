# ExportOps — catch LC errors before the bank does

ExportOps is a pre-shipment compliance control tower for Bangladesh RMG (garment) exporters.
It reads the five export documents (Commercial Invoice, Packing List, Letter of Credit,
Bill of Lading and Utilization Declaration) in English and **বাংলা**. A deterministic rule
engine then cross-checks every figure, and the app keeps LC, UD and bond balances up to date.

**AI reads, rules judge, you decide.** Every extracted value is a draft until a person confirms
it next to the original page. Only confirmed values reach the rule engine.

## What it does

| Step | What happens |
|---|---|
| **Upload** | PDF, scan or phone photo (PDF/JPEG/PNG/WebP, up to 10 MB and 10 pages). |
| **Extract** | OCR (Tesseract `eng+ben`) and Gemini structured extraction. Bengali text is kept exactly as printed. |
| **Review** | Review Studio shows each field beside the page, with the region it was read from highlighted. A person confirms or corrects it. |
| **Check** | 28 deterministic cross-document rules (R01–R28) cover amounts vs LC cap and tolerance, dates and expiry, quantities, weights, cartons, parties, B/L and UD. |
| **Track** | BondIQ ledger for LC utilisation, UD quantities and bond balances, with expiry alerts (email digests, WhatsApp Business). |
| **Submit** | Generate the A4 Bank Submission Pack once every rule passes. |

## Architecture

```text
web/        Next.js 15 (App Router, React 19, TypeScript strict, Tailwind, Radix UI)
            UI in English + বাংলা, API routes (Zod-validated), Supabase SSR auth
worker/     Python 3.12 FastAPI service in Docker
            PyMuPDF + Tesseract (eng+ben) + Gemini extraction; rule engine in worker/app/rules/
supabase/   Postgres schema, Row-Level Security per company, private storage, SQL functions
            migrations/0001 … 0018, tests/rls.sql (cross-company isolation test)
docs/       IMPLEMENTATION (engineering note), DECISIONS (decision log), RUNBOOK,
            INCIDENT (security runbook), BN_GLOSSARY (Bangla UI terms), CONCEPT,
            bakeoff/ (sample documents + ground truth used by the extraction tests)
scripts/    seed.ts (staging seed, refuses production), preflight.ts (launch checks)
```

**Safety and privacy**
- Multi-tenant isolation: Postgres RLS on every tenant table (`company_id`), a private storage
  bucket, and ownership checks in both the web app and the worker.
- Real customer documents are processed only on the paid Gemini API tier (`PAID_TIER=true`).
  Company owners can export or permanently delete all files and records.
- Money is stored as `numeric(18,2)`, dates as ISO `date`/`timestamptz`, and times are shown in Asia/Dhaka.

## Run it locally

**1. Database (Supabase).** Apply `supabase/migrations/` in order, then check tenant isolation:
```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

**2. Web app**
```bash
cd web
cp .env.example .env.local      # Supabase, worker URL/secret, Resend, Sentry
npm install
npm run dev                     # http://localhost:3000
```

**3. Worker**
```bash
cd worker
cp .env.example .env            # Supabase service role, Gemini key, WORKER_SECRET
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8080
# or: docker build -t exportops-worker ./worker && docker run --env-file worker/.env -p 8080:8080 exportops-worker
```

A demo workspace with sample Bangladesh RMG shipments opens from the login page, with no setup.
Sample documents are in `web/public/sample-docs/`.

## Tests

```bash
cd web && npx tsc --noEmit && npm test && npm run build    # type check, Vitest unit + API tests, build
cd web && npx playwright test                              # end-to-end, accessibility (axe), visual
cd worker && .venv/bin/pytest -q                           # rules R01–R28, extraction pipeline, API
```

Every API route and every discrepancy rule has a test. CI runs on each push (`.github/workflows/`).
