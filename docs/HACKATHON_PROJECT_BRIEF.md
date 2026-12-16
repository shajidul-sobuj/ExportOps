# ExportOps — Hackathon & Full Project Context Brief

> **Purpose of this file:** Single self-contained reference document for **Team Extokened**, collaborators, and AI assistants (Claude / Antigravity) so anyone can immediately understand the hackathon goals, judging criteria, product vision, live architecture, built features, and strict UI/UX + engineering rules.
>
> **Important:** Never commit secrets, API keys, or passwords into this file or the repo.

---

## 1. Hackathon & Showcase Overview

| Field | Details |
|---|---|
| **Event** | International AI Builders Congress, DIU Ashulia |
| **Showcase Dates** | 25–26 December 2026 |
| **Target Ship Date** | 13 December 2026 (Production-live & deployed) |
| **Team Name** | **Team Extokened** |
| **Product Name** | **ExportOps** *(unifies ExportDesk AI + BondIQ)* |
| **Live Web App** | `https://exportops-extokened.vercel.app` (Next.js 15 on Vercel) |
| **Live OCR & AI Worker** | Azure Container Apps (`koreacentral` / Seoul — Gemini-supported region, ~30ms from Supabase Tokyo) |
| **Live Database & Auth** | Supabase Postgres 15 + RLS + Private Storage + Realtime (`ap-northeast-1` Tokyo) |
| **Repository** | `github.com/shajidul-sobuj/ExportOps` (monorepo: `web/`, `worker/`, `supabase/`, `docs/`) |

### Team & Roles
- **Builder / Engineering Lead (Shajidul Islam):** Backend, database/RLS, AI/OCR pipeline, real-time architecture, cloud deployment (Vercel, Supabase, Azure Container Apps).
- **Product Lead (Ferdowsi Yarin):** Product decisions, UI/UX direction, sample export documents, copy, pricing, demo video, hackathon submission pack.
- **Third Member:** QA, pilot outreach, seed data, documentation.
- **NRB Collaborator:** `[FILL: name & role, or open]`

### Congress Judging Criteria (Public Rubric — 0 to 20 each)
1. **Innovation (0–20):** Hybrid **AI reads + deterministic 23-rule compliance engine judges**, native **English + বাংলা (Bengali)** document reading (including stamps & phone photos), plus integrated **LC & Bond/UD balance tracking**.
2. **Technical Execution (0–20):** Production-deployed multi-tenant SaaS with Postgres Row-Level Security on every table, private Storage bucket, dedicated Python FastAPI Docker OCR worker (`Tesseract eng+ben` + `Gemini`), queue/retry handling, live Supabase Realtime sync, Super Admin portal, and automated test suites (`web`: 25 Vitest suites / 126+ tests; `worker`: 66 Pytest tests).
3. **Business Model & Global Readiness (0–20):** Clear B2B SaaS plans tailored to small/mid-size RMG exporters, low AI unit cost, pilot-first wedge, and document-type/rule-driven architecture ready to expand to Vietnam, Cambodia, Pakistan, and buyer-side compliance teams.

---

## 2. The Problem & Product Vision

### One-Liner
**ExportOps is an AI control tower for garment exporters in Bangladesh.** It reads export shipping documents in English and বাংলা, catches cross-document discrepancies before shipments get rejected at the bank or port, and tracks Letter of Credit (LC), Utilization Declaration (UD), and bond balances & deadlines.

### Core Industry Pain (Bangladesh RMG Exporters)
Every garment export shipment requires a bundle of documents that must strictly agree with each other and with the buyer's Letter of Credit (LC): **Commercial Invoice, Packing List, Letter of Credit, Bill of Lading (B/L), and Utilization Declaration (UD)**.
Small and mid-size exporters still coordinate these using Excel sheets, WhatsApp photos, paper binders, and staff memory, causing three expensive failures:
1. **Late discrepancy discovery:** A single mismatch in buyer/seller name, quantity, weight, amount, port, or date triggers bank document refusal, delayed payment, demurrage, or emergency air freight.
2. **Manual deadline tracking:** LC expiry, latest shipment date, presentation period, and UD/bond validity are missed silently.
3. **Manual balance tracking:** Teams lose track of cumulative LC usage vs tolerance and raw-material bond/UD quotas.

### Target Personas (Inside a Customer Factory)
1. **Export / Documentation Officer (Daily User):** Uploads PDFs/phone photos, reviews highlighted AI extractions, resolves discrepancies, generates bank submission packs & discrepancy amendment emails.
2. **Merchandiser / Shipping Manager:** Monitors which shipments are at risk this week, tracks vessel cut-offs and missing documents.
3. **Owner / Finance Head (Buyer):** Tracks LC exposure, remaining balances, expiring bonds, and reduced bank rejections.
4. **Later Expansion:** C&F / freight forwarding agents (multi-client workspaces), buying houses, and RMG exporters across South/Southeast Asia.

### Core Responsible-AI Principle: "AI Reads, Rules Judge"
- **Human-in-the-loop:** Nothing extracted by AI is ever treated as final until a human reviews and confirms it side-by-side against the original scanned page.
- **No guessing:** Gemini is strictly prompted to output `null` + an `extraction_warning` whenever a field is absent or unreadable.
- **Deterministic compliance (R01–R23):** Cross-document checks are pure, testable, auditable Python rules—never LLM guesses—so every error shows exact side-by-side values a banker can verify.
- **Full traceability:** Every extraction stores pipeline (`P1/P2/P3`), model, raw JSON, OCR pages, word bounding boxes, human-edited JSON, cost, latency, and audit trail.
- **Bengali fidelity:** Bangla script is preserved verbatim in UTF-8 Unicode (never translated/transliterated), displayed with a Bengali-safe font, while numeric values are normalized to Latin digits.

---

## 3. Five-Minute Hackathon Pitch & Live Demo Flow

1. **The Problem Story (30s):** One RMG shipment stuck at the bank over a quantity/LC mismatch.
2. **Live Demo (2 min):**
   - Upload a buyer LC (PDF or phone photo) → OCR + Gemini extracts structured LC terms → human reviews highlighted fields & confirms → LC appears in **BondIQ** with balance bar & expiry countdown.
   - Create a shipment linked to that LC (or use the `/shipments/new` OCR Scanner & Excel Compliance Sheet) → upload Commercial Invoice + Packing List (including English + বাংলা).
   - **Rule Engine (R01–R23)** catches mismatches (e.g., Invoice 6,000 PCS vs Packing List 5,940 PCS; invoice amount exceeding LC tolerance) → side-by-side values + one-click **Draft Amendment Email**.
   - Fix & re-upload → errors clear → shipment becomes **Ready to Ship** + printable **Bank Submission Pack (PDF)**.
3. **Why Hybrid AI + Rules & Bengali Support (45s):** Explain P3 pipeline (Tesseract `eng+ben` + Gemini structured output) + deterministic rules + human confirmation.
4. **Unit Cost & Technical Depth (45s):** Multi-tenant RLS, Azure OCR worker in Seoul, sub-10s extraction, tiny per-document AI cost.
5. **Business Model & Global Expansion (60s):** Free 30-day Pilot → Starter (~USD 49/mo) → Growth (~USD 129/mo) → Enterprise; 50-company USD 5k MRR milestone; expansion to Vietnam/Cambodia/Pakistan.
*(Always keep a backup recorded demo video ready for venue Wi-Fi outages.)*

---

## 4. Production Architecture & Tech Stack

```text
Browser (Next.js 15 App Router on Vercel — exportops-extokened.vercel.app)
   ├── Supabase Auth (JWT) + Multi-Tenant Company Switcher
   ├── Supabase Realtime (WebSocket live sync across 13 tables)
   ├── Next.js API Routes (Zod validation, rate limits, magic-byte check, maxDuration=60s)
   └── HTTPS + X-Worker-Secret ──► Azure Container Apps Worker (FastAPI, Python 3.12, koreacentral)
                                      ├── PyMuPDF (PDF → JPEG pages, max 10 pages / 10 MB)
                                      ├── Tesseract OCR (eng + ben, single-pass preprocessed)
                                      ├── Google Gemini API (gemini-3.5-flash-lite, P1/P2/P3)
                                      ├── RapidFuzz word-box field locator
                                      └── Deterministic Compliance Engine (Rules R01–R23)

Supabase (Postgres 15, ap-northeast-1 Tokyo)
   ├── Migrations 0001_core.sql .. 0009_notification_reads.sql (all applied live)
   ├── Row-Level Security (RLS) enforced on every tenant table
   └── Private Storage Bucket ('documents') with short-lived signed URLs
```

### Stack Details
- **Web (`web/`):** Next.js 15.5 (App Router), React 19, TypeScript (strict), Tailwind CSS, Radix UI primitives (`web/components/ui/`), `@supabase/ssr`, `@supabase/supabase-js`, Zod, TanStack Query, Lucide icons, Vitest.
- **Worker (`worker/`):** Python 3.12, FastAPI, Uvicorn, `google-genai` (`gemini-3.5-flash-lite`), PyMuPDF, Pillow, `pytesseract` (`tesseract-ocr-eng` + `tesseract-ocr-ben`), RapidFuzz, `supabase-py`, Pytest.
- **CI/CD:** GitHub Actions (`.github/workflows/build-worker-image.yml`) builds `linux/amd64` Docker image → `ghcr.io/shajidul-sobuj/exportops-worker:latest`; Vercel auto-deploys `web/` from `main`.
- **Important Deployment Fact:** Azure worker MUST stay in a Gemini-supported region (currently `koreacentral` / Seoul). Do NOT use `eastasia` (Hong Kong), as Google Gemini API geoblocks Hong Kong (`400 FAILED_PRECONDITION`).

---

## 5. Complete Feature & Route Map (Built & Live)

### Public & Auth Routes
- `/` — Landing page (hero, supported docs, before/after comparison, interactive product tour, R01–R23 rule explorer, intro video player, pricing teaser, FAQ).
- `/pricing`, `/help`, `/terms`, `/privacy` — Plans, documentation, legal & data privacy disclosures.
- `/login`, `/signup`, `/forgot-password`, `/reset-password` — Email/password + magic link auth (session-aware redirect to `/dashboard` or `/admin` if already signed in).
- `/onboarding` — Blank workspace default (optional synthetic sample data loader).
- `/invite/[token]` — Team member invitation acceptance flow.

### Authenticated Workspace Routes (`web/app/(workspace)/`)
- `/dashboard` — **Control Tower:** "What is at risk this week?" prioritized action queue, compliance health & LC exposure overview, expiring deadlines, recent activity.
- `/shipments` — Table-first shipments hub with search, filters, sorting, pagination, status badges, and formula-safe CSV export.
- `/shipments/new` — New shipment creator + integrated **OCR Document Scanner** (`POST /api/ocr`), live **Excel-style Compliance Matrix** (`ShipmentExcelSheet`), and shipment milestone scheduler.
- `/shipments/[id]` — Shipment workspace: 6-stage milestone stepper, drag-and-drop document upload, required-docs checklist, R01–R23 discrepancy cards with side-by-side values & **Draft Amendment Email modal**, inline edit, and linked LC.
- `/shipments/[id]/report` — Printable A4 / PDF **Bank Submission Compliance Pack**.
- `/documents` — Central Document Hub with status filters and quick upload modal.
- `/documents/[id]/review` — **Review Studio:** Split-screen original scanned page (`PageViewer` with zoom/rotate & word-box highlight) beside structured editable form (`ReviewForm`) with field completion progress, "Next flagged field" jump, `Ctrl+S` draft / `Ctrl+Enter` confirm shortcuts, and live 2.5s auto-sync while OCR/AI runs.
- `/bonds` — **BondIQ:** LC tracker (balance bars, tolerance calculations, expiry countdowns, CSV export) + Bond/UD register.
- `/bonds/lc/[id]` & `/bonds/entry/[id]` — Detailed LC & Bond/UD pages with inline term editing, utilization logging, and close controls.
- `/ports` — **World Ports Explorer:** Interactive maritime port directory & route intelligence (`WorldPortsExplorer`, `ExportRouteMap`).
- `/research` — **Trade Research & Standalone OCR Lab:** English + বাংলা Tesseract OCR workbench + trade compliance web search.
- `/notifications` — **Real-Time Notification Center:** Chronological time buckets (`Today / Yesterday / This Week / Earlier` in `Asia/Dhaka` BST), clickable KPI strip, search/severity/type filters, auto-mark-read on click, persistent per-user read/unread (`notification_reads`), and OS desktop notifications.
- `/settings` & `/settings/invoices/[id]` — Profile, company BIN/VAT & billing settings, alert channels (Resend digest + WhatsApp prefs), plan usage bars, proforma invoices, team members with copyable invite links & revoke, JSON company export, and permanent company data deletion.
- `/admin` — **Super Admin Control Portal** (gated by `ADMIN_EMAILS`, supports company-less admin mode): Overview & live `/api/health` + 8-service readiness matrix, Customer Companies + slide-over editor, Users & Access governance drawer, Billing & Upgrade Requests approval, OCR Jobs retry & Shipments override, isolated Testing & Sandbox tab, and Global Audit Log CSV export.
- `/dev/ui` — Internal UI primitives & design-token gallery.

---

## 6. Design System, Typography & Strict UI Rules (MUST FOLLOW)

> Claude / any UI designer working on `web/` MUST follow `web/AGENTS.md` and the three skills under `.agents/skills/`:
> - `.agents/skills/typography-and-font-system/SKILL.md`
> - `.agents/skills/frontend-color-grading/SKILL.md`
> - `.agents/skills/enterprise-layout-ux/SKILL.md`

### 6.1 Brand & Dual-Theme Color Palette (Crisp Light + Matte Forest-Obsidian Dark)
| Token / Role | Light Mode (`:root`) | Dark Mode (`.dark`) | Usage |
|---|---|---|---|
| **Primary Brand** | `#165144` (hover `#103d33`) | `#41B784` (hover `#52C693`, fg `#0B1612`) | Primary CTAs, active nav, verified links (`bg-brand`, `text-brand`) |
| **Warm Sage Soft** | `#D2E3AA` | `#165144` | Soft highlight tint, unread accent, icon rail (`bg-brand-soft`) |
| **Canvas / App** | `#F6F8F7` / `#F1F4F2` | `#111413` / `#0E1110` | Page background (`bg-canvas`, `bg-app`) |
| **Surface 1 / 2** | `#FFFFFF` / `#F2F5F3` | `#181C1B` / `#212624` | Cards, inputs, modals (`bg-surface-1`, `bg-surface-2`) |
| **Borders** | `#E2E7E4` / `#C6D0CB` | `rgba(236,244,240,0.085)` / `0.16` | Hairline separators (`border-line`, `border-line-strong`) |
| **Ink 1 / 2 / 3** | `#141A17` / `#3D4843` / `#5A6661` | `#F2F6F4` / `#C2CCC7` / `#8D9A94` | Headings, body, muted metadata (`text-ink-1/2/3`, WCAG AA ≥ 4.8:1) |
| **Semantic Status** | Ok `#165144`, Warn `#8A5C00`, Err `#B02A2A` | Ok `#41B784`, Warn `#EFC352`, Err `#FCA5A5` (solid `#DD5555`) | Badges, alerts, progress bars (`text-ok/warn/err`, `bg-ok-solid`) |

### 6.2 Self-Hosted Typography (CRITICAL BUILD CONSTRAINT)
- **Fonts are self-hosted via `@fontsource-variable/*`** in `web/app/layout.tsx` (`plus-jakarta-sans`, `inter`, `jetbrains-mono`, `noto-sans-bengali`).
- **NEVER use `next/font/google` or external Google Fonts `@import`** — `next/font/google` crashes on Vercel `iad1` with Next.js 15.5.29 (`loader.js:122`).
- **Type roles:**
  - `font-display` (Plus Jakarta Sans + Noto Sans Bengali) → page/section headings
  - `font-sans` (Inter + Noto Sans Bengali) → body, forms, tables
  - `font-mono` (JetBrains Mono) → LC numbers, shipment refs, HS codes, amounts, timestamps (`tabular-nums` mandatory!)
  - `font-bengali leading-relaxed` → Bengali copy & party names (zero negative tracking so matra never clips).

### 6.3 Shared UI Primitives (`web/components/ui/`)
Reuse the Radix-based primitives already in `web/components/ui/` instead of hand-rolling raw styles:
`badge.tsx`, `button.tsx`, `card.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `feedback.tsx`, `form.tsx`, `page-header.tsx`, `segmented.tsx`, `stat-card.tsx`, `table.tsx`, `tabs.tsx`, `tooltip.tsx` (previewed at `/dev/ui`).

### 6.4 Strict Visual & Product Anti-Patterns (DO NOT VIOLATE)
1. **Zero dark-only Tailwind leaks:** Never use `bg-white/[0.04]`, `border-white/10`, bare `text-emerald-300/400`, `text-rose-200/300`, `text-amber-200/300`, or `text-slate-300/400` on dual-theme surfaces. Always use semantic tokens (`bg-surface-2`, `border-line`, `text-brand`, `text-ok`, `text-warn`, `text-err`).
2. **Zero AI visual clichés:** No `Sparkles` or `Wand2` icons, no neon glow shadows, no `blur-[120px]` blobs, no gradient progress bars, no rainbow pastel circles, no bouncy hover lifts (`translateY`).
3. **Intentional dark canvases** (maps, page viewer, vessel view, video stage) MUST carry class `dark-stage`.
4. **Honest product copy:** Never add fake customer logos, fake testimonials, SOC2/ISO badges, or invented accuracy claims. Keep `[FILL: ...]` placeholders intact until the team provides verified numbers.
5. **Layout rules:** Single unified collapsible desktop sidebar, `max-w-[1440px]` workspace container, `overflow-x-hidden` on body, `pb-24 lg:pb-8` on mobile `<main>`, `tabular-nums` on every numeric KPI/table cell, right-aligned numeric columns.

---

## 7. Engineering Conventions & Verification Commands

- **Conventions:** TypeScript strict (`web/`), Python 3.12 with type hints (`worker/`), UTF-8 everywhere, ISO `date`/`timestamptz`, money as `numeric(18,2)`, user-facing dates/times in `Asia/Dhaka` (BST).
- **Every API route and discrepancy rule requires a test.**
- **Verify `web/` before committing:**
  ```bash
  cd web && npx tsc --noEmit && npm test && npm run build
  ```
- **Verify `worker/` before committing:**
  ```bash
  cd worker && .venv/bin/pytest -q
  ```

---

## 8. Remaining Pre-Submission Checklist (`[FILL]` Items for Team Extokened)

- [ ] Fill 2–3 cited Bangladesh RMG industry facts in `docs/CONCEPT.md` §2 (with source name + year).
- [ ] Record final extraction bake-off winner & measured per-document cost in `docs/CONCEPT.md` §7 & §10 (`docs/bakeoff/`).
- [ ] Confirm final Starter / Growth BDT & USD pricing, custom domain, support email, and legal/trading name.
- [ ] Capture 2–3 pilot exporter results (discrepancies caught, minutes saved per shipment) for the pitch deck.
- [ ] Record a 2-minute backup live-demo video (LC → Shipment → Discrepancy → Fix → Ready to Ship → Bank Pack PDF) in case venue Wi-Fi drops at DIU Ashulia.
