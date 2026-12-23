---
name: concise-saas-craft
description: >-
  ExportOps execution standard for any code change: think before editing, minimal targeted
  diffs, premium institutional SaaS polish, zero regressions, mandatory verification. Use when
  implementing features, fixes or UI changes in web/ or worker/.
---

# Concise SaaS Craft

## 1. Think before editing
- Restate the goal to yourself in one line; identify what is out of scope.
- `grep -n` for the symbol/route/string; read only the needed line ranges.
- Find what already exists (helpers in `web/lib/`, primitives in `web/components/ui/`,
  message keys in `web/lib/i18n/messages/`) before writing anything new.
- >2 files: write a 3–6 bullet plan first. Ambiguous product decision: ask, don't guess.

## 2. Minimal, targeted diffs
- Change the fewest lines that solve the problem. No drive-by refactors or reformatting.
- Match surrounding style, naming and patterns. Pure logic goes in `lib/` with a unit test.
- One milestone per commit; record non-obvious choices in `docs/DECISIONS.md`.

## 3. Premium institutional polish
- Stripe/Linear calm: clear hierarchy, generous spacing, hairline borders, one primary action.
- Semantic Light+Dark tokens, brand `#165144` / `#41B784`, WCAG AA, `tabular-nums`,
  `font-bengali leading-relaxed`, self-hosted fonts.
- Every state designed: loading, empty (icon + sentence + next action), error, success.
- Motion is short and purposeful, honours reduced motion, never hides content.
- Honest copy only: no fake logos, testimonials, badges or accuracy claims; no AI clichés.

## 4. Zero regressions
- Preserve tenancy (`company_id` + RLS), auth checks, Zod validation, rate limits.
- Keep money `numeric(18,2)`, dates ISO, display in `Asia/Dhaka`, Bengali verbatim.
- New API route or rule → new test. Bug fix → failing regression test first.
- Never weaken or delete a test to make it pass.

## 5. Mandatory verification
```bash
cd web && npx tsc --noEmit && npm test && npm run build
cd worker && .venv/bin/pytest -q
```
UI changes: Playwright against `next start` (1440/390, Light/Dark, axe).
Delegate noisy runs to `test-verifier`. Report actual results; say what was skipped.

## 6. Report
≤6 short bullets: what changed, verification results, next step. No pasted files or logs.
