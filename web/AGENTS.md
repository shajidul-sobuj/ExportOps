# ExportOps Frontend (`web/`) — Design, Typography & UI/UX Rules

When editing any file under `web/app/` or `web/components/`:

1. **Follow the three installed workspace design skills** (`.agents/skills/typography-and-font-system/SKILL.md`, `.agents/skills/frontend-color-grading/SKILL.md`, `.agents/skills/enterprise-layout-ux/SKILL.md`).
2. **Self-hosted typography only:** Use locally bundled `@fontsource-variable/*` fonts imported in `web/app/layout.tsx` (`--font-display`, `--font-sans`, `--font-mono`, `--font-bengali` in `web/app/globals.css`). Never add external CSS `@import url('https://fonts.googleapis.com...')` or network-dependent `next/font/google` calls.
3. **Dual-theme color discipline:** Always pair Light and Dark mode colors using semantic tokens (`bg-canvas`, `bg-surface-1`, `bg-surface-2`, `border-line`, `border-line-strong`, `text-ink-1`, `text-ink-2`, `text-ink-3`) and ExportOps brand tones (`#165144` / `#41B784`, `#D2E3AA`, `#EFC352`, `#DD5555`). Never introduce dark-only washes (`bg-white/[0.04]`, `text-emerald-300`, `text-rose-300`, `text-slate-300`) on standard dual-theme surfaces.
4. **Numeric alignment & Bengali safety:** Apply `tabular-nums` to all KPIs, prices, balances, weights, counts, and table numbers; apply `font-bengali leading-relaxed` to Bengali UI copy and party names.
5. **Institutional restraint:** Zero `Sparkles`/`Wand2` icons, zero neon glows, zero gradient progress bars, zero bouncy hover lifts.
6. **Verify before shipping:** Run `npx tsc --noEmit`, `npm test`, and `npm run build` in `web/` after UI changes.
