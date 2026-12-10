---
name: frontend-color-grading
description: >-
  Enforces the ExportOps dual-theme (Crisp Light + Matte Dark) institutional
  color grading, semantic surface/ink tokens, WCAG AA contrast standards, and
  zero-AI-cliche restraint. Use whenever styling components, badges, alerts,
  buttons, charts, or auditing Light/Dark mode contrast in `web/`.
---

# ExportOps Color Grading & Contrast Standard

## 1. Signature Brand Palette (Institutional Trade-FinTech)
- **Primary Brand Forest**: `#165144` (hover `#103d33`) — Light mode primary CTA, active indicators, brand icon rail.
- **Dark Mode Brand Accent**: `#41B784` (hover `#52C693`, ink on fill `#0B1612`) — Dark mode primary CTA, active indicators, verified status.
- **Warm Sage Accent**: `#D2E3AA` — Soft highlight surface (`bg-[#D2E3AA]/35 dark:bg-[#165144]/30`) and icon-rail accent.
- **Semantic Status**:
  - Success / Ready / Paid: `#165144` (light text) / `#41B784` (dark text & solid bar)
  - Warning / Pending / Review: `#9A6700` (light text) / `#EFC352` (dark text & solid bar)
  - Error / Overdue / Failed: `#B83232` (light text) / `#DD5555` (solid bar & icon) / `#FCA5A5` (dark text)

## 2. Mandatory Semantic Surface & Ink Tokens
Always use semantic Tailwind tokens from `tailwind.config.ts` instead of raw `slate-*`/`gray-*`/`white/[0.0x]` values:
- Canvas: `bg-canvas` / App shell: `bg-app`
- Cards & modals: `bg-surface-1 border border-line`
- Secondary controls / inputs / table headers: `bg-surface-2 border border-line-strong`
- Typography ink: `text-ink-1` (primary), `text-ink-2` (body/secondary), `text-ink-3` (muted metadata — tuned to WCAG AA ≥ 4.8:1 in both themes)

## 3. Strict Anti-Patterns (Fix Immediately When Found)
1. **NEVER use dark-only Tailwind utilities on dual-theme surfaces:**
   - Forbidden: `bg-white/[0.02]`, `bg-white/[0.05]`, `hover:bg-white/[0.06]`, `border-white/10`, `text-emerald-200/300/400` without light-mode pairing, `text-rose-200/300`, `text-amber-200/300`, `text-slate-300/400`.
   - Replace with: `bg-surface-2`, `hover:bg-surface-2`, `border-line`, `text-[#165144] dark:text-[#41B784]`, `text-[#b83232] dark:text-rose-300`, `text-amber-800 dark:text-[#EFC352]`.
2. **ZERO AI visual clichés:**
   - No `Sparkles` or `Wand2` icons.
   - No neon glow shadows (`shadow-emerald-500/25`), no `blur-[120px]` ambient blobs, no gradient progress bars, no rainbow pastel icon circles, no bouncy card hover lifts (`translateY`).
3. **Intentional Dark Stages** (e.g., `ExportRouteMap`, `PageViewer`, maritime hero) MUST carry class `dark-stage` and self-contained high-contrast foreground tokens so light mode never washes them out.

## 4. Verification
- Grep `web/app/` and `web/components/` for `bg-white/\[0\.` and bare `text-emerald-[234]00` / `text-rose-[23]00` / `text-amber-[23]00`.
- Verify both Light and Dark themes preserve ≥ 4.5:1 text contrast and crisp hairline separation.
