# ExportOps — Decisions Log

Running log of engineering and product choices made during implementation.

---

## 2026-12-02 — Day 0: Monorepo Scaffold & Environment Setup

- **Existing Next.js prototype preserved inside `web/`:** Moved the existing Next.js 15 app (`app/`, `components/`, `data/`, `lib/`, `public/`, `tests/`, `types/`) into `web/` via `git mv` to preserve history and reuse existing UI styling/components as we build the v1.0 production features in Milestones Day 1–9.
- **App directory path inside `web/`:** Kept `web/app/` (instead of moving to `web/src/app/`) for Day 0 to avoid breaking existing imports and Vitest test paths; new v1 modules follow the same `@/*` root alias inside `web/`.
- **`.gitignore` updated:** Removed legacy `/docs/` and `scripts/` ignores from `.gitignore` so project documentation (`docs/`) and seed scripts (`scripts/`) are version-controlled as required by `docs/IMPLEMENTATION.md`.
- **Bake-off workbook format:** The supplied bake-off workbook was provided as CSV text and stored at `docs/bakeoff/ExportOps_Extraction_Bakeoff.csv` (replace or add `.xlsx` when team drops the binary Excel file).
- **Local environment & external keys:** External keys (Supabase, Gemini, Resend, Sentry, worker host) are not yet provisioned. All secrets are documented in `web/.env.example` and `worker/.env.example`. Verification uses local unit/integration tests with mocks until credentials are added.
- **System Tesseract binary:** `tesseract` is not installed on the local dev machine (`OCR_MODE=tesseract` fails startup loudly by design when `ben` is missing). Worker Docker image (`worker/Dockerfile`) installs `tesseract-ocr`, `tesseract-ocr-eng`, and `tesseract-ocr-ben`; local unit tests cover both missing-`ben` failure and mocked `tesseract_langs` success.
- **Upload virus scanning (v1 risk noted per Section 15.1):** No virus scanning in v1; uploads are strictly limited to PDF and images (JPEG, PNG, WebP) with MIME + magic-byte validation, max 10 MB, max 10 pages, and UUID storage paths.
