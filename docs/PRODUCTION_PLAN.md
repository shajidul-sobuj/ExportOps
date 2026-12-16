# ExportOps — Production & Premium SaaS Plan

Status: **confirmed** (2026-12-15). Scope: Phases A → B → C, as much as fits before the showcase. Source of truth for context: `docs/HACKATHON_PROJECT_BRIEF.md`.
Deadline that shapes the order: **showcase at DIU Ashulia, 25–26 Dec 2026 (10 days)**.

## 1. Where the product stands (checked in code, not taken from the brief)

| Area | State |
|---|---|
| Web | Next.js 15 + Radix UI redesign complete (`docs/UI_UX_PLAN.md`). `tsc`, 154 Vitest tests and `npm run build` pass. Visual/axe e2e: 40/40 in demo mode. |
| Worker | 66 Pytest tests pass (rules R01–R28, OCR endpoint, bake-off truth). |
| Database | Migrations 0001–0009, RLS on tenant tables, `supabase/tests/rls.sql`. |
| Ops | Sentry wired (`instrumentation.ts`, `sentry-sdk`), CSP and security headers set, preflight script, admin health panel. |

## 2. Gaps found (each one verified)

**Trust and consistency. A judge or a customer would notice these first.**
1. **Three different prices.**
   - The brief says Starter about USD 49 and Growth about USD 129.
   - `/pricing` shows `[FILL]`, with the proposed USD 49 / 129.
   - **Checkout actually charges** USD 129 / 379 / 999 (BDT 15,000 / 45,000 / 120,000), from `lib/billing/plan-prices.ts`.
   - So a customer could be charged more than the advertised price.
2. **Wrong rule count.** The Bank Submission Pack PDF footer and the brief say "R01–R23", but 28 rules run (R24–R28 cover the B/L and the UD).
3. **Placeholders still live.** There are 20 `[FILL]` markers on public pages: terms, privacy, support email and pricing. The privacy page also lists the OCR host as "[FILL: Render / Railway / Fly.io / Cloud Run]", but it is actually Azure Container Apps in Seoul.
4. **Half-translated interface.** The বাংলা switch only translates about 30 strings (nav and header). Every screen stays in English, so the toggle promises more than it delivers.

**Production engineering**

5. **No CI for code.** The only workflow builds the worker image. Nothing runs `tsc`, the Vitest suite, the build, Pytest or e2e before Vercel deploys `main`.
6. **Rate limiting doesn't hold on Vercel.** `lib/security/rate-limit.ts` keeps its counters in memory, and each serverless instance has its own. Limits on OCR, uploads and auth are not reliably enforced.
7. **AGENTS.md rule broken.** `/api/profile` and `/api/admin/plan-requests/[id]` have no tests.
8. **Monitoring is not proven.** The Sentry DSN is optional and blank in `.env.example`. There is no uptime check on `/api/health`, no alert routing, and no written backup/restore (Supabase PITR) procedure.

## 3. Plan

### Phase A — Showcase-critical: truth and demo reliability (days 1–3)
- **One price source.**
  - `lib/billing/plan-prices.ts` drives the `/pricing` page, the landing teaser, the Settings plan cards, checkout and invoices.
  - Add a test that the advertised price equals the charged price.
- **Rule count fixed everywhere.** R01–R28 in the Bank Pack PDF and the brief. The count comes from one constant, so the copy can't drift again.
- **Fill the placeholders** with team input: legal name, address, support email and prices. The OCR host and data regions (Tokyo DB, Seoul worker) are facts I can fill now.
- **Pitch-path e2e (`e2e/pitch.spec.ts`).** Runs the exact 2-minute demo: LC → review → shipment → invoice/packing list mismatch → draft amendment → fix → Ready to Ship → Bank Pack. It runs in demo mode, so the live demo can't silently break before 25 Dec.
- **Demo-day kit.** A demo reset in one click, an offline-safe demo mode check, and a backup video checklist. The team records the video.

### Phase B — Production hardening (days 2–5)
- **CI on every push and PR:**
  - web: `tsc`, Vitest, build, demo-mode e2e (business flows, visual/axe, pitch)
  - worker: Pytest
  - Branch protection so `main` deploys only when it's green.
- **Shared rate limiter** that works across serverless instances (decision needed, see questions).
- **Tests for the two untested routes.** Also an RLS test that runs in CI against a local Supabase, if the CI runner allows Docker.
- **Monitoring:**
  - Sentry release tagging and source maps in the web and worker builds.
  - An uptime monitor on `/api/health` and the worker `/health`.
  - A short `docs/RUNBOOK.md`: incident steps, worker region rule (never `eastasia`), Supabase backup/restore, key rotation.
- **Security pass:** a `security-review` of auth, uploads and admin routes; check signed-URL lifetimes and the upload magic-byte checks.

### Phase C — Premium polish (days 4–8)
- **Full বাংলা interface** for workspace screens. **Done (2026-12-15):** every workspace screen, tool page and map overlay; see DECISIONS.md, "Phase C: বাংলা interface", for what stays English. Native-speaker review still needed.
- **First-run experience:**
  - A guided checklist on the dashboard (upload LC → create shipment → upload invoice/packing list → resolve findings → Bank Pack), with progress saved per company. **Done (2026-12-16).**
  - Better empty states with a "use sample documents" shortcut.
- **Processing feedback:** clear per-document stages (Uploaded → Reading → Needs review → Confirmed) with time estimates, plus retry guidance on failure. **Done (2026-12-16).**
- **Emails:** consistent branded templates (invite, digest, plan request, password reset) in EN and বাংলা. **Done (2026-12-16);** Supabase templates must be pasted in the dashboard (RUNBOOK §2).
- **Performance:**
  - Lazy-load the maps (`d3-geo`, `world-atlas`) and the intro film. **Done (2026-12-16):** landing first-load JS 273 → 173 kB, `/shipments` 234 → 164 kB.
  - Landing Lighthouse ≥ 90; route JS budget checked in CI.
- **SEO and sharing:** metadata, Open Graph image, `sitemap.xml`, `robots.txt`. **Done (2026-12-15).**
- **Help:** a keyboard-shortcut sheet and inline "why this rule" explanations on each finding, linked to `/help`. **Done (2026-12-16).**

### Phase D — After the showcase (roadmap, not built now)
- Live SSLCommerz payments end to end, invoices with VAT, dunning.
- Granular roles (viewer / reviewer), a customer-facing audit log export, and API/webhooks.
- C&F agent multi-client workspaces, then buyer-side compliance teams.
- Country packs (Vietnam, Cambodia, Pakistan) using the document-type/rule architecture.

## 4. How each phase is verified
- After every step: `tsc`, Vitest, `npm run build` and worker Pytest. In Phase B these move into CI.
- Phase A: pitch spec green 3 runs in a row; zero `[FILL]` on public pages; the price test passes.
- Phase B: CI blocks a deliberately failing PR; a rate-limit test proves limits hold across two instances.
- Phase C: visual/axe spec still 40/40 in both languages; Lighthouse report saved.
- Small commits, one per step. Decisions go in `docs/DECISIONS.md`.

## 5. Decisions (2026-12-15)
- **Prices:** Starter USD 49 / BDT 6,000 per month; Growth USD 129 / BDT 15,500 per month; Enterprise is a custom quote. This matches the pitch and the target market. The Product Lead can change it in `lib/billing/plan-prices.ts` alone.
- **বাংলা UI:** translate all workspace screens. The team should have a native speaker check the copy.
- **Rate limiting:** Supabase Postgres table + SQL function (no new service).

## 6. Needs from the team (cannot be invented)
- Final prices (USD and BDT) for Starter and Growth.
- Legal/trading name, registered address and support email.
- Pilot results and cited industry facts for `docs/CONCEPT.md` (these feed the pitch, not the code).
- The backup demo video.
