---
name: typography-and-font-system
description: >-
  Enforces the ExportOps typography, self-hosted next/font loading, modular type
  scale, tabular numeric formatting, and English+Bengali font pairing rules. Use
  whenever designing, auditing, or editing headings, body copy, KPIs, tables,
  forms, or Bengali UI text in `web/`.
---

# ExportOps Typography & Font System

## 1. Font Stack (Self-Hosted via `@fontsource-variable/*`)
Never load Google Fonts via external CSS `@import url(...)` or network-dependent build loaders. All fonts are locally bundled WOFF2 variable fonts imported in `web/app/layout.tsx` and bound as CSS variables in `web/app/globals.css`:
- **Display (`--font-display` / `font-display`)**: `'Plus Jakarta Sans Variable'` (`@fontsource-variable/plus-jakarta-sans`) with `'Noto Sans Bengali Variable'` fallback — used for `h1`, `h2`, `h3`, hero headlines, and modal titles.
- **UI Body (`--font-sans` / `font-sans`)**: `'Inter Variable'` (`@fontsource-variable/inter`) with `'Noto Sans Bengali Variable'` fallback — used for paragraphs, navigation, forms, labels, and tables.
- **Monospace (`--font-mono` / `font-mono`)**: `'JetBrains Mono Variable'` (`@fontsource-variable/jetbrains-mono`) — used for LC numbers, shipment references, HS codes, BIN/VAT numbers, timestamps, and currency figures.
- **Bengali (`--font-bengali` / `font-bengali`)**: `'Noto Sans Bengali Variable'` (`@fontsource-variable/noto-sans-bengali`) — always applied to Bengali UI labels and Bangla party/buyer names with `leading-relaxed` (`1.65`) and `letter-spacing: 0` so Bengali matra and vowel signs never clip.

## 2. Modular Type Scale & Rhythm
- **Hero Headline (Landing)**: `text-4xl sm:text-5xl lg:text-[3.5rem] font-bold font-display tracking-[-0.03em] leading-[1.08]`
- **Workspace Page `h1`**: `text-2xl font-bold font-display tracking-[-0.025em] leading-tight text-ink-1`
- **Section `h2`**: `text-sm sm:text-base font-semibold font-display tracking-[-0.015em] text-ink-1`
- **Card / Drawer `h3`**: `text-sm font-semibold text-ink-1`
- **Body / Subtitle**: `text-sm text-ink-2 leading-relaxed` (helper/secondary captions: `text-xs text-ink-3`)
- **Table Header**: `text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3`
- **Minimum Readable Size**: Avoid `< 11px` (`text-[11px]`) for prose; reserve `text-[10px]` strictly for uppercase mono badges/pills with `tracking-wider`.

## 3. Numeric & Financial Discipline
- Every KPI figure, invoice amount, LC balance, weight/carton count, percentage, and date column MUST use `tabular-nums` (or `font-mono tabular-nums`) so vertical columns align cleanly.
- Never truncate critical numbers (amounts, LC numbers, dates) without a `title` attribute or responsive wrap.

## 4. Verification Checklist
1. Confirm zero `@import url('https://fonts.googleapis.com...')` remain in CSS.
2. Confirm every workspace page `h1` uses `font-display text-2xl font-bold text-ink-1`.
3. Confirm Bengali strings render cleanly without vertical clipping (`leading-relaxed`).
4. Confirm all numeric table cells and KPI cards use `tabular-nums`.
