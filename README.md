# ExportOps — AI Control Tower for Garment Exporters in Bangladesh

ExportOps reads export shipping documents (commercial invoices, packing lists, and letters of credit — in English and বাংলা), highlights extracted fields for human confirmation, runs a deterministic 23-rule cross-document discrepancy engine (R01–R23), and tracks LC, UD, and bond balances and deadlines.

## Architecture (Monorepo)

```text
exportops/
  AGENTS.md                  # AI agent working rules
  docs/
    CONCEPT.md               # Product Concept Note v1.0
    IMPLEMENTATION.md        # Engineering Implementation Note v1.0
    DECISIONS.md             # Running architectural decision log
    INCIDENT.md              # 5-step security/privacy incident runbook
    bakeoff/                 # Extraction pipeline bake-off scoring sheet
  supabase/
    migrations/              # 0001_core.sql .. 0005_checklist.sql
    tests/rls.sql            # Cross-company RLS + Storage isolation test
  web/                       # Next.js 15 App Router (TypeScript strict, Tailwind, Supabase SSR, Resend, Sentry)
  worker/                    # Python 3.12 FastAPI Docker worker (PyMuPDF, Tesseract eng+ben, Gemini, Rules R01-R23)
  scripts/seed.ts            # Staging/dev seed script (refuses production)
```

## Quick Start (Local Development)

### 1. Database (Supabase)
Apply migrations in order (`0001_core.sql` → `0005_checklist.sql`) on your Supabase project, then verify multi-tenant isolation:
```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

### 2. Web App (`web/`)
```bash
cd web
cp .env.example .env.local   # fill Supabase, Worker, Resend, Cron, Sentry values
npm install
npm test                     # Vitest unit + API route tests
npm run build                # Next.js production build
npm run dev                  # http://localhost:3000
```

### 3. Extraction & Rule Worker (`worker/`)
```bash
cd worker
cp .env.example .env         # fill Supabase service role, Gemini key, WORKER_SECRET
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pytest -v          # Unit, pipeline, locator, and R01-R23 tests
```

Or run via Docker (includes `tesseract-ocr`, `tesseract-ocr-eng`, and `tesseract-ocr-ben`):
```bash
docker build -t exportops-worker ./worker
docker run --env-file worker/.env -p 8080:8080 exportops-worker
```

## Key Production Guarantees
- **Human-in-the-loop:** AI suggestions are never treated as final until confirmed by an authorized user.
- **Deterministic compliance:** The AI reads; rules R01–R23 judge with side-by-side values and audit trails.
- **Multi-tenant isolation:** Postgres RLS on every table + private Storage bucket (`documents`) + server and worker ownership checks.
- **Privacy:** Real customer documents require a paid Gemini API tier (`PAID_TIER=true`); company owners can permanently delete all files and records from Settings.
