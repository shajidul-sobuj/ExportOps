# ExportOps — UI/UX Plan (production SaaS pass)

**Status:** approved 15 Dec 2026 · decisions: 1a (off-spec pages kept, moved out of main nav), Radix UI allowed, all phases, plan saved here.
Companion to `IMPLEMENTATION.md` §12 (screens) and the three skills in `.agents/skills/`. Where this plan and §12 differ, §12 wins and this file is corrected.

## 1. Who and what

- **Daily user:** export / documentation officer at a Bangladeshi RMG factory. Works through a queue of shipments, documents and deadlines. Often on a laptop; sometimes on a phone in the factory.
- **Paying user:** owner / finance head. Wants "what is at risk this week" and LC balances at a glance.
- **Activation moment:** within 10 minutes a new user confirms a first document and sees findings ("2 errors, 1 warning") with both values side by side.

## 2. Principles

1. **One job per screen.** One h1, one primary action, one main thing to look at.
2. **Exceptions first.** Lead with errors, deadlines and missing documents; keep "fine" quiet (neutral, not green confetti).
3. **Rules decide, people confirm.** Every finding shows rule id, both values and the documents they came from, with a link to the field.
4. **Calm, institutional look.** Stripe-Dashboard / Linear restraint. No map heroes, no decorative charts, no neon, no gradients.
5. **Numbers are tabular; identifiers are mono; prose is sans.** Dates are `12 Dec 2026` in Asia/Dhaka and use the sans font.
6. **Bengali is first-class.** `font-bengali` + relaxed line height on Bengali values; never mixed into English labels.
7. **Colour is never the only signal.** Every status has an icon and a word.

## 3. Foundations (Phase 0)

- **Tokens** (`app/globals.css`, `tailwind.config.ts`):
  - Surfaces / ink / lines: `canvas`, `app`, `surface-1/2`, `line`, `line-strong`, `ink-1/2/3` — now alpha-capable (`bg-surface-2/60` works).
  - Brand: `brand`, `brand-hover`, `brand-fg`, `brand-soft` (forest `#165144` in light, `#41B784` in dark).
  - Status: `ok`, `warn`, `err`, `info` (AA text colours) and `*-solid` (bars, dots, fills).
  - Radii: `rounded-lg` controls, `rounded-xl` cards/panels, `rounded-full` pills.
- **Primitives** (`components/ui/`): Button (primary / secondary / ghost / danger / link; `asChild`), Badge + Dot, Card (+Header/Body/Footer), PageHeader, StatCard, Table (Th/Td `numeric`), Tabs, Dialog, Drawer, DropdownMenu, Tooltip, Input / Select / Textarea / Checkbox / Field, Skeleton / SkeletonCard, EmptyState, ErrorState, Banner, ProgressBar (solid, optional marker), SegmentedControl, Kbd.
- **Gallery:** `/dev/ui` shows every primitive in light and dark side by side (404 in production unless `ENABLE_DEV_UI=true`).
- **Rule:** new UI uses these primitives and tokens; raw hex classes and `emerald/rose/slate` utilities are legacy and are removed as screens are rebuilt.

## 4. Shell and navigation (Phase 1)

- Sidebar (240 px, collapsible to 60 px and remembered): workspace switcher, **New shipment**, then
  `Dashboard · Shipments · Documents · LCs & Bonds · Notifications`; a quiet **Tools** group (World Ports, Research & OCR); footer `Settings` (+ `Admin` for allow-listed users).
- Top bar: wide search (Ctrl K), notification bell, account menu (settings, theme, language, help, sign out). No duplicate page title: each page owns its h1.
- Mobile: slide-over menu + bottom bar with 4 destinations and **More**. Content keeps `pb-24` so nothing is covered.
- Skip-to-content link; visible focus rings everywhere.

## 5. Core screens (Phase 2)

| Screen | Target layout |
|---|---|
| **Dashboard** (§12.4) | PageHeader (greeting-free title, date, primary *New shipment*) → attention row of 4 StatCards (shipments with errors, LCs ≤14 d, bonds ≤14 d, missing documents) → *Needs review* queue (if any) → at-risk shipments table (≤10) → two columns: deadlines next 30 days · lowest 5 LC balances → recent activity → setup checklist for new companies. Map, timeline grid, charts and the OCR scheduler leave this page. |
| **Shipments** (§12.5) | Table by default: search, status filter chips, "has errors" toggle, sort, 25 per page, CSV. Phones: stacked cards. Map/Vessel/Grid stay available behind a view switch. |
| **Shipment detail** (§12.7) | Compact header: reference, buyer, status chip, error count; one state-driven primary button (*Review document* / *Fix N errors* / *Mark shipped*) + **More** menu (edit, bank pack, excel sheet, validate). Tabs directly below. Overview = summary cards + required-documents checklist (single readiness view) + open findings. |
| **Review Studio** (§7.3, §12.8) | Page viewer left, grouped form right; needs-review banner (§12.12 copy); readable warnings; dates shown `12 Dec 2026` beside the ISO input; sticky footer Confirm / Save draft / Discard / Retry; Ctrl+Enter / Ctrl+S. |
| **Discrepancies** | One FindingCard: severity chip, rule id, title, A vs B values with document links, Acknowledge (note) / Resolve / Re-open. |
| **LCs & Bonds** (§9) | Tabs LCs / Bonds & UDs; table with balance bar (used / limit / tolerance marker) and days-left; detail pages share the same header + balance card layout. |
| **Notifications / Settings** | Same table, filter and form primitives; settings as one page with section nav (Profile, Company, Members, Plan & usage, Data). |

## 6. States, accessibility, polish (Phase 3)

- Loading skeletons (`loading.tsx` per route), empty states with a next action, error boundaries with Retry, plan-limit / read-only banners using §12.12 wording.
- Keyboard focus visible; `aria-current` on nav; Radix for focus-trapped dialogs and menus; reduced-motion respected globally.
- AA contrast in both themes (warn text darkened to `#8A5C00` in light mode).

## 7. Public site and onboarding (Phase 4)

- Landing renders all content without scroll-triggered invisibility (SEO, print, no-JS); sections per §14.1; footer watermark removed.
- Onboarding: two steps (§12.3) then dashboard setup checklist.

## 8. Verification (Phase 5)

- `npx tsc --noEmit`, `npm test`, `npm run build` after every step.
- Playwright visual pass (`e2e/visual.spec.ts`): key screens × light/dark × 1440/390 px, no horizontal overflow, no console errors; axe scan of key screens with zero serious/critical violations.
- Each step logged in `docs/DECISIONS.md`.

## 9. Progress

- [x] Phase 0 — tokens, primitives, `/dev/ui`
- [x] Phase 1 — shell and navigation
- [x] Phase 2 — core screens
- [x] Phase 3 — states and accessibility
- [x] Phase 4 — public site and onboarding
- [x] Phase 5 — verification

Status (2026-12-15): all phases complete. `tsc`, 154 unit tests, `npm run build`, the visual/axe spec (40/40) and the existing e2e specs pass in demo mode. Live-Supabase e2e flows (`E2E_SUPABASE_ENABLED=1`) were not run.
