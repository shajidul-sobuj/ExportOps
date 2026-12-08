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

## 2026-12-02 — Day 1: Auth, Tenancy, Roles, Invites & RLS Tests

- **v1 routes coexist with legacy prototype routes:** Removed legacy permanent redirects for `/dashboard`, `/shipments`, and `/shipments/:id` in `web/next.config.mjs` so v1 authenticated routes under `web/app/(workspace)/` operate at their spec paths while `/app/*` prototype pages remain untouched.
- **Email delivery via Resend REST API:** Implemented `web/lib/email/resend.ts` using native `fetch` against `https://api.resend.com/emails` (HTML + plain text) with graceful skip when `RESEND_API_KEY` is unset in local development.
- **Member profile names under RLS:** Since `profiles` RLS only permits users to read their own profile (`id = auth.uid()`), `GET /api/members` fetches `memberships` under RLS and enriches `full_name` via the server-only admin client scoped strictly to those verified company member IDs (gracefully falling back to `null` if `SUPABASE_SERVICE_ROLE_KEY` is unset).
- **Playwright E2E:** Added `web/playwright.config.ts` and `web/e2e/auth-onboarding.spec.ts`; live signup-to-dashboard test runs when `E2E_SUPABASE_ENABLED=1` with configured Supabase staging env vars.

## 2026-12-02 — Day 2: Document Upload Flow & Extraction Worker

- **Dual-layer magic-byte validation:** Both `POST /api/documents/[id]/process` (before queueing) and `worker/app/services/render.py` (before rendering) verify magic bytes (PDF, JPEG, PNG, WebP) so spoofed extensions are rejected consistently.
- **Worker schema fallback & retries:** Ported `to_legacy_schema`, `render_pages`, OCR adapters (`tesseract`, `ocrspace`, `combined`), `build_parts`, and `GeminiExtractor` from `worker/reference/bakeoff_runner.py`. Schema fallback does not consume transient retry slots; 429/5xx/invalid-JSON retries back off `10s, 20s, 40s` with a process-level semaphore of 3 concurrent Gemini calls.
- **Field boxes placeholder:** `extractions.field_boxes` is stored as `{}` in Day 2 and populated by the sliding-window OCR matcher in Day 3.

## 2026-12-02 — Day 3: Field-Box Locator & Review/Confirm Flow

- **OCR field-box locator (`worker/app/services/locate.py`):** Best-effort 1–8 word sliding window matcher using `rapidfuzz.fuzz.ratio >= 85` (exact digit sequence for numbers), producing normalized `{page, x, y, w, h, score}` boxes; also exposed via `POST /v1/locate`.
- **Confirm flow (`POST /api/documents/[id]/confirm`):** Validates with strict Zod schemas + required-field gates per document type, records `changed_fields[]` in `audit_log` for live human-edit accuracy telemetry, upserts LCs (logging `lc.updated` amendments), auto-fills empty shipment buyer/ports/POs, and triggers worker `/v1/validate-shipment`.

## 2026-12-02 — Day 4: Deterministic Rule Engine (R01–R23) & Discrepancy UI

- **Migration `0005_checklist.sql`:** Added `shipments.manual_checklist jsonb not null default '{}'` and `profiles.terms_accepted_at timestamptz` (updating `handle_new_user()` trigger).
- **Rule catalogue R01–R23:** Implemented as pure, null-safe functions in `worker/app/rules/` with SHA-1 fingerprinting, discrepancy sync (upsert/auto-resolve/preserve acknowledged/reopen resolved), and shipment status computation (`draft`, `in_progress`, `ready_to_ship`). Verified with 48 worker tests including Appendix B exact 2-errors + 1-warning demo scenario and Bengali party name matching.

## 2026-12-02 — Day 5: BondIQ LC Tracker & Bond / UD Register

- **Views & balance math (`web/lib/format.ts`):** All dates/countdowns computed in `Asia/Dhaka` (`12 Dec 2026`); LC rows highlight red when expired or negative remaining incl. tolerance, amber within 14 days or < 10% remaining.
- **Bond utilization override:** `POST /api/bonds/[id]/utilizations` checks `bond_balances` and returns `409` (`exceeds_balance`, `over_by`) unless `override: true` is confirmed; overrides are logged as `bond.utilization_override` in `audit_log`.

## 2026-12-02 — Day 6: Control Tower Dashboard & 4-Tab Shipment Workspace

- **Live Control Tower (`/dashboard`):** Queries live Supabase data for all 6 sections (attention cards, at-risk shipments, 30-day deadlines, lowest 5 LC balances, recent activity, setup checklist) with responsive mobile cards and empty state.
- **Complete Shipment detail (`/shipments/[id]`):** Four tabs (Overview with required-documents & manual checklist, Documents with Realtime/camera capture, Discrepancies, Timeline) plus server-side stuck-job reaper (`> 10 min` -> `failed/timeout`).

## 2026-12-02 — Day 7: Alerts, Daily Cron, Resend Digests & Notifications

- **Alert thresholds & dedupe (`web/lib/alerts/compute.ts`):** Pure calculation supporting injectable `today` with exact dedupe keys (`lc_expiry`, `latest_shipment`, `bond_expiry`, `bond_low`, `doc_missing`, `errors_open`) across 14/7/3/1/0 day buckets.
- **Daily cron (`web/app/api/cron/daily/route.ts` + `web/vercel.json`):** Scheduled at `0 3 * * *` (09:00 Asia/Dhaka), protected by constant-time `CRON_SECRET`, marks expired LCs/bonds, reaps stuck jobs, inserts alerts, and emails one Resend HTML+text digest per company inside per-company error isolation.

## 2026-12-02 — Day 8: Plans, Admin Console, Sample Data & Clean Production Public Site

- **Retired legacy mock prototype:** Removed old mock `/app/*` routes, hardcoded `web/data/*.json`, and mock `/api/extract` & `/api/dispatch-alert` routes so the entire application runs 100% on real Supabase + FastAPI worker pipelines with zero fake/mock screens.
- **Public site (`/` `/pricing` `/terms` `/privacy` `/help`):** Built per Section 14 with exact hero copy, honest security/privacy statements, 6 help articles, and visible `[FILL]` markers in legal and pricing pages for team values.
- **Admin console (`/admin`) & Sample Data (`/api/sample-data`):** Server-gated on `ADMIN_EMAILS`, displays `PAID_TIER` warning banner in production when false, and allows loading/removing `SAMPLE-*` records without incrementing plan usage counters.

## 2026-12-02 — Day 9: Security Hardening, Rate Limiting, Company Delete, Incident Runbook & Final Verification

- **HTTP security headers (`web/next.config.mjs`):** Added `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, and `Permissions-Policy`.
- **Rate limiting (`web/lib/security/rate-limit.ts`):** Per-user in-memory sliding window (60/min mutations, 30/min upload & process) enforced on upload, process, shipment creation, and company deletion routes.
- **Delete all company data (`POST /api/company/delete`):** Owner-only with exact company-name confirmation; deletes all Storage objects under `{company_id}/` then deletes the `companies` row (cascading all tenant tables).
- **Worker startup re-queue (`worker/app/main.py`):** Re-queues `queued` documents older than 2 minutes at startup so container restarts never strand pending jobs.
- **Incident response & observability:** Added `docs/INCIDENT.md` (5-step runbook) and `web/instrumentation.ts` (Sentry server init when DSN configured, `sendDefaultPii: false`).
- **Dependency audit (`npm audit --omit=dev`):** Two transitive/major advisories (`next` bundled `postcss` requiring breaking `next@16`, and `zod <4.6.6` requiring breaking `zod@4`). Both are build-time / oversized-collection DoS advisories mitigated by request body & array limits; major version upgrades deferred to post-v1 to preserve Next.js 15 / Zod 3 stability.

## Portal UI/UX & Semantic Iconography Pass (Production Polish)
- **Unified brand identity (`BrandLogo.tsx`):** Replaced generic placeholder `Anchor` mark across public, auth, onboarding, invite, and workspace layouts with a custom hexagonal container + compliance-check SVG brand mark.
- **Accessible semantic status & severity chips (`StatusChip.tsx`):** Paired every document status (`uploaded`, `queued`, `processing`, `needs_review`, `confirmed`, `failed`), shipment status (`draft`, `in_progress`, `ready_to_ship`, `shipped`, `closed`), LC/bond status (`open`, `expired`, `closed`), and severity (`error`, `warning`, `info`) with a distinct `lucide-react` icon so colour is never the sole indicator (Section 12.1).
- **Portal workspace shell & screens:** Added collapsible desktop sidebar with grouped navigation, active emerald indicator rail, contextual top bar, outside-click/Escape dismissible notification bell with per-alert-kind icons, drag-and-drop document upload + original download in Shipments, responsive mobile cards for LCs in BondIQ, studio toolbar + field locator badges in Review Studio, password visibility toggles & ambient backdrops in Auth/Onboarding/Invite, and responsive mobile nav in PublicHeader. All real API contracts, RLS boundaries, and Section 12.12 microcopy remain intact.

## Competitor-Benchmarked Landing & Portal UX Upgrades
- **Benchmarked against:** Traydstream, Conpend (TradeAI), Bolero, essDOCS, Rossum, Nanonets, Docsumo, and Flexport — adopting real operational UX patterns while strictly omitting fake customer logos, testimonials, SOC2/ISO badges, or unverified accuracy claims per `IMPLEMENTATION.md` §14.1.
- **Landing page upgrades:** Added Supported Documents strip, Before-vs-After comparison table, interactive 4-tab Product Tour (`ProductTour.tsx` using Appendix B sample data clearly labelled as a preview), 4 RMG role personas, 4 architectural security cards, and 3-tier pricing teaser cards.
- **Portal UX upgrades:** Added global `⌘K` / `Ctrl+K` Command Palette (`CommandPalette.tsx`) backed by tenant-isolated `GET /api/search` (tested in `web/tests/search-api.test.ts`), Flexport-style "Needs your action" prioritized queue on `/dashboard`, 6-stage Shipment Milestone Stepper (`milestones.ts` + `ShipmentMilestoneStepper.tsx`, tested in `web/tests/milestones.test.ts`), accessible `Breadcrumbs` on detail & review pages, and Review Studio field-completion progress bar with a "Next flagged field" navigator.

## Gated Demo Testing Login (`/api/auth/demo`)
- Added a testing credential (`demo@exportops.app` / `ExportOps2026!`) backed by an isolated Appendix B in-memory sandbox client (`web/lib/auth/demo-client.ts`) so the full portal can be tested end-to-end before Supabase env vars are provisioned (or in staging when `ENABLE_DEMO_LOGIN=true` is explicitly set).
- **Production safety:** Automatically disabled (`403 demo_disabled`) whenever `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured unless `ENABLE_DEMO_LOGIN=true` is explicitly opted in; never touches live customer tables or bypasses RLS; displays a clear "Demo testing mode" banner with an Exit demo button. Tested in `web/tests/demo-auth.test.ts`.

## Enterprise Light+Dark Theme, Dashboard Charts & Full Portal Feature Pass
- **Theme system (`globals.css`, `layout.tsx`, `ThemeToggle.tsx`):** Upgraded to a Crisp Enterprise Light Mode default (Stripe/Flexport aesthetic with `#f8fafc` canvas, `#ffffff` elevated cards, `#e2e8f0` borders, deep `#0f172a` ink) with instant zero-flash Obsidian Dark Mode toggle in both `PublicHeader` and `WorkspaceShell`, plus WCAG AA contrast harmonization across every semantic badge/surface.
- **Wide operational command center + Analytics (`DashboardCharts.tsx`):** Widened workspace `<main>` to `max-w-[1440px]` and added pure-SVG Compliance Health donut ring, LC Portfolio Exposure bar, and Shipment Pipeline distribution card on `/dashboard`.
- **Completed core portal workflows:** Added dedicated Document Hub (`/documents` + Quick Upload modal), formula-safe CSV exports (`sanitizeCsvCell`) on `/shipments` and `/bonds`, inline Edit Shipment modal on `/shipments/[id]`, inline Edit LC Terms modal (`LcEditModalButton.tsx`) on `/bonds/lc/[id]`, and stateful interactive mutations in the Demo Sandbox (`resetDemoTables()` on sign-out).

## Production Readiness Feature Pass
- **Printable / PDF Bank Submission Pack (`/shipments/[id]/report`):** Added an A4 print-ready compliance pack (`PrintReportToolbar.tsx` + `report/page.tsx`) linked via `"Bank Pack (PDF)"` from Shipment Detail, summarizing shipment metadata, linked LC & remaining balance, attached documents, R01–R23 findings, and a preparation/approval sign-off block with Bengali UTF-8 font support and `print:hidden` workspace chrome.
- **Company Data Export & Admin Document Delete UI:** Added `GET /api/company/export` (owner/admin only, rate-limited, RLS + `company_id` scoped, audit-logged `company.export`, downloadable JSON archive) with a Settings export button, and wired `canDelete` (owner/admin) 2-step delete controls calling `DELETE /api/documents/[id]` in both `ShipmentDocumentsPanel` and `DocumentsHubClient`. Tested in `web/tests/company-export.test.ts`.
- **Bilingual `EN | বাংলা` UI Switcher (`web/lib/i18n/translations.ts`, `LanguageContext.tsx`):** Added client-side locale persistence (`localStorage` key `exportops-locale`) defaulting to `'en'` (preserving E2E selectors), accessible from both the workspace top bar and Settings.
- **Production Preflight CLI & Admin Live Health Panel:** Added `scripts/preflight.ts` to validate required env vars (without printing secrets), check `ENABLE_DEMO_LOGIN`, scan public pages for remaining `[FILL` placeholders, and probe `/api/health`; added a Live System Health card in `/admin` (`AdminConsoleClient.tsx`) polling `/api/health`.
- **`[FILL]` business/legal placeholders preserved:** Per user request, `[FILL]` markers in `pricing/page.tsx`, `terms/page.tsx`, `privacy/page.tsx`, and `(public)/layout.tsx` were intentionally kept untouched so the operator can fill in their own company/pricing/legal details before launch.

## Business-Ready v1.1 Feature Upgrade
- **Migration `0006_business_ready.sql`:** Extended `doc_type` enum with `'bill_of_lading'` and `'utilization_declaration'`; added company operational preferences (`preferred_locale`, `whatsapp_phone`, `whatsapp_alerts_enabled`, `email_digest_enabled`, `billing_email`, `bin_vat_number`); added RLS-protected `billing_invoices` table for subscription/proforma tracking.
- **Bill of Lading (B/L) & UD AI Extraction + Rules R24–R28:** Added JSON extraction schemas (`worker/schemas/extraction_schemas.json`), post-processing normalization (`postprocess.py`), Zod validation + Review Studio forms (`extraction.ts`, `ReviewForm.tsx`), auto-UD upsert into `bond_entries` upon confirmation (`/api/documents/[id]/confirm`), and 5 new deterministic rules (`worker/app/rules/rules_shipping_ud.py`: R24 late B/L on-board date, R25 B/L port mismatch, R26 B/L vs Packing List carton/weight mismatch, R27 unclean B/L & LC reference check, R28 UD expiry & LC reference check), tested in `worker/tests/test_rules_bl_ud.py`. Preserved R21 core extractable requirement (`invoice`, `packing_list`) so Appendix B acceptance criteria remain unchanged.
- **Multi-Channel Alerts (WhatsApp Business Cloud API + Bengali Digest Emails):** Added Meta WhatsApp Cloud API adapter (`web/lib/alerts/whatsapp.ts`) with BD phone normalization (`01X` -> `8801X`), Bengali (`bn`) daily digest templates in `web/lib/email/resend.ts`, company preference dispatch in `/api/cron/daily`, and admin test endpoint `POST /api/alerts/test-whatsapp` (tested in `web/tests/alerts-channels.test.ts`).
- **Self-Serve Billing & Printable Proforma/Tax Invoices:** Added `GET /api/billing/invoices`, `POST /api/billing/checkout` (supports SSLCommerz hosted gateway when configured, with automatic fallback to tracked Bank Transfer / bKash proforma invoices), `POST /api/billing/sslcommerz/callback` (server-to-server SSLCommerz Validation API verification before upgrading plan), and A4 printable invoice page `/settings/invoices/[id]` (tested in `web/tests/billing-api.test.ts`).
- **Multi-Company Workspace Switcher & E2E Expansion:** Added a sidebar Company / Multi-Factory Switcher in `WorkspaceShell.tsx` backed by `POST /api/company/active`, expanded `EN | বাংলা` strings, and added `web/e2e/business-flows.spec.ts`.

## Production B2B SaaS Redesign — Step 1: Public Landing, Pricing & Help
- **Enterprise Trade-FinTech aesthetic:** Refined `PublicHeader`, `PublicLayout`, `LandingPage`, `HeroSimulator`, `ProductTour`, `RuleCatalogueExplorer`, `PricingPage`, and `HelpPage` to a crisp Stripe × Flexport B2B SaaS visual system (light-first high-contrast surfaces, hairline borders, zero dark-only traps like `#0d1422`, restrained primary emerald CTA, clean multi-column SaaS footer).
- **100% synced with v1.1 capabilities:** Updated all public copy and interactive previews to reflect all 5 live document types (Invoice, Packing List, LC, B/L, UD), all 28 deterministic rules (`R01–R28` incl. new B/L & UD tab in `RuleCatalogueExplorer`), WhatsApp + Bengali daily digests, printable Bank Submission Pack PDF, multi-factory workspace switcher, and SSLCommerz / Proforma Invoice billing while preserving `[FILL]` placeholders.

## Signature Brand System & Full Portal Visual Redesign (Steps 1–5)
- **Typography & Color System (`globals.css`, `tailwind.config.ts`, `BrandLogo.tsx`):** Adopted `Work Sans` (+ `Noto Sans Bengali`) with signature Deep Forest Green (`#165144`), Warm Sage (`#D2E3AA`), Crisp White (`#FFFFFF` / `#F5F6F5`), Matte Dark (`#141517` / `#1C1D20`), and semantic `#41B784` / `#EFC352` / `#DD5555` status accents.
- **Dual-Rail WorkspaceShell & Sage NotificationBell:** Added branded `#165144` far-left slim icon rail with white active pill + collapsible secondary sidebar + sage-tinted unread notification dropdown with direct Settings shortcut.
- **Control Tower Dashboard (`/dashboard`):** Built `ControlTowerTimeline.tsx` (live horizontal schedule with `Today` vertical dashed guide and clickable colored status pills), 6-tile pastel circular KPI strip, executive 3-column analytics (`DashboardCharts.tsx`: thin horizontal LC headroom bars, dotted-line audit trail, multi-segment Shipment Pipeline bar + dual circular readiness rings), and `Next steps (• Do first)` warm highlight card.
- **Shipment Detail (`/shipments/[id]`) & BondIQ (`/bonds/lc/[id]`, `/bonds/entry/[id]`):** Upgraded Shipment Detail to a 3-column layout with a 2-column metadata property grid, persistent desktop right-hand Activities & Timelines rail (searchable & filterable), and a clickable 28-tile numbered `R01–R28` rule status matrix (`ShipmentDiscrepanciesPanel.tsx`); added reusable `CircularRing.tsx` for LC/UD utilization and expiry countdown rings.
- **Global Export Route Map & Split-View Shipment Tracking (`/shipments`):** Built pure-SVG `ExportRouteMap.tsx` (zero external map API keys, plots real Bangladesh export ports `CGP/MGL/DAC` to global RMG buyer ports `HAM/RTM/FXT/LAX/NYC/DXB/TYO` with curved trade arc, live cargo marker, and origin/destination pills) paired with a split-pane Tracking List + live Selected Shipment Overview card and a 1-click `Map View | Table` toggle (`ShipmentsListClient.tsx`).
- **Waypoint Editorial Maritime Landing Page (`/`):** Upgraded landing page with custom generated editorial maritime visuals (`web/public/images/hero-vessel.jpg`, `cargo-terminal.jpg`), white-to-ocean hero with 4 frosted glass pills, 2×2 visual module bento, dark global corridor showcase (`ExportRouteMap`), split dark FAQ band, cinematic final CTA, pill-centered `PublicHeader`, and oversized `EXPORTOPS` footer watermark.
- **MarineX Control Tower Hero, Fleet Grid & Mobile Thumb Dock:** Upgraded `/dashboard` with a 3-panel hero command grid (`2×3` KPI cluster + embedded live `ExportRouteMap` + actionable 2-button `Alerts` card) and a `Current Operations` table featuring dotted origin-destination routes and `High / Medium / Low` risk dot indicators; added a responsive `Grid` card mode (`Map View | Grid | Table`) in `ShipmentsListClient.tsx`; and added a floating `< lg` mobile bottom thumb dock in `WorkspaceShell.tsx`.
- **Deep-Teal Vessel Deck Telemetry & Tick-Mark Readiness Schedule (`VesselTelemetryView.tsx`, `CargoBayBoard.tsx`, `ShipmentsListClient.tsx`, `/`):** Added deep-teal graded container vessel backdrop (`web/public/images/vessel-telemetry.jpg`), interactive deck compliance hotspot pins (Invoice/LC, Packing List, BondIQ LC, Vessel Cut-off), glassmorphic floating Shipment Inspector panel, Compliance Signal Spectrum dot matrix, and reusable vertical tick-mark progress meters (`TickProgressBar`); integrated as a `Vessel` view mode (`Map View | Vessel | Grid | Table`) on `/shipments`, upgraded `CargoBayBoard` inside `/shipments/[id]`, and showcased live (Appendix B preview) on the public landing page alongside the deep-teal CTA banner.
- **Natural Earth Cartography (`d3-geo` + `world-atlas` + `topojson-client`), Interactive `Recharts` Analytics & Headless Chromium Visual QA:** Replaced rough continent approximations in `ExportRouteMap.tsx` with authentic Natural Earth `countries-110m.json` vector geometry, `geoNaturalEarth1` projection, `geoGraticule10`, dotted landmass texture, geodesic great-circle arcs (`geoInterpolate`), Haversine distance readouts, and interactive `+`/`-`/reset zoom controls; upgraded `DashboardCharts.tsx` with interactive `Recharts` bar and donut charts; verified every screen visually in headless Chromium across Dark and Light modes before release.
