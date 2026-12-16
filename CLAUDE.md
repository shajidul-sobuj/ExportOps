# ExportOps — Claude Code Rules

AI control tower for Bangladesh RMG exporters: reads Invoice, Packing List, LC, B/L and UD
(English + বাংলা), runs deterministic cross-document rules, tracks LC/UD/bond balances.
Principle: **AI reads, rules judge** — extractions are drafts until a human confirms them.

Layout: `web/` (Next.js 15 App Router, React 19, TS strict, Tailwind, Radix, Supabase, Vitest,
Playwright) · `worker/` (FastAPI, Python 3.12, OCR + Gemini, rule engine in `worker/app/rules/`)
· `supabase/migrations/` (schema + RLS) · `docs/` (IMPLEMENTATION, DECISIONS, RUNBOOK).
Source of truth: `AGENTS.md`, `web/AGENTS.md`, `docs/IMPLEMENTATION.md`.

## Communication (token discipline)
- Direct and concise. No filler, no restating the prompt, no pasting unchanged files or raw logs.
- Final reply: at most 6 short bullets — what changed, verification results, next step.
- Ask one precise question instead of guessing when something is genuinely ambiguous.

## Workflow
- Task touches >2 files: state a 3–6 bullet plan before editing.
- `grep -n` first; read only the lines you need (`sed -n a,bp` / Read with offset+limit).
- Minimal, targeted diffs. Reuse existing helpers; never reformat or rewrite untouched code.
- Delegate noisy runs (tsc, Vitest, Pytest, build, Playwright) to the `test-verifier` subagent.
- Small commits, one per milestone step. Never push or open a PR unless asked.
- Never run `next build` while a `next start`/`next dev` server is using `web/.next`.
- Don't run `playwright install`; Playwright is pinned (1.65.2) to the preinstalled browser.

## Architecture & safety (mirrors AGENTS.md)
- TypeScript strict in `web/`; Python 3.12 with type hints in `worker/`.
- UTF-8 everywhere; Bengali kept exactly as printed (never translated or transliterated).
- Dates as ISO `date`/`timestamptz`; money as `numeric(18,2)`; user-facing times in `Asia/Dhaka`.
- Follow `supabase/migrations/` and the rule catalogue (R01–R28: `worker/app/rules/`,
  `web/lib/discrepancies/rule-catalogue.ts`). Every tenant table keeps RLS by `company_id`.
- Every API route and every discrepancy rule needs a test. API bodies go through
  `readJsonBody` (`web/lib/api/read-json.ts`) + Zod.
- Never commit secrets (`web/.env.local` holds real keys). Keep `web/.env.example` and
  `worker/.env.example` current.
- Record architecture/scope decisions in `docs/DECISIONS.md`; don't invent scope.
- UI strings: typed dictionaries in `web/lib/i18n/messages/` (en + bn); follow `docs/BN_GLOSSARY.md`.
- `docs/HACKATHON_PROJECT_BRIEF.md` is the owner's file — read, don't edit.

## Premium UI/UX guardrails (`web/`)
Skills: `typography-and-font-system`, `frontend-color-grading`, `enterprise-layout-ux`,
`concise-saas-craft` (in `.claude/skills/`).
- Reuse `web/components/ui/` Radix primitives (button, card, dialog, table, tabs, badge, form…).
- Semantic dual-theme tokens only: `bg-canvas`, `bg-surface-1/2`, `border-line(-strong)`,
  `text-ink-1/2/3`, `text-ok/warn/err`, `bg-*-solid`; brand `#165144` (light) / `#41B784` (dark),
  sage `#D2E3AA`. No dark-only washes (`bg-white/[0.0x]`, `border-white/10`, `text-emerald-300`).
- Fonts self-hosted via `@fontsource-variable/*`. NEVER `next/font/google` or Google `@import`.
- `tabular-nums` on every number; `font-bengali leading-relaxed` on Bengali copy.
- Zero AI clichés: no `Sparkles`/`Wand2`, neon glows, blur blobs, gradient progress bars,
  bouncy hover lifts, fake logos/testimonials/badges or invented accuracy claims.
- Tone: Stripe/Linear institutional calm. Dark canvases carry `dark-stage`.
- Check 1440px and 390px, Light + Dark, WCAG AA; honour `prefers-reduced-motion`;
  animation must never hide content.

## Verify (before every commit)
```bash
cd web && npx tsc --noEmit && npm test && npm run build
cd worker && .venv/bin/pytest -q
```
E2E (UI changes): build, then `npx next start -p 3124` and
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:3124 npx playwright test --trace off`.
Report real results; if a step was skipped or failed, say so.
