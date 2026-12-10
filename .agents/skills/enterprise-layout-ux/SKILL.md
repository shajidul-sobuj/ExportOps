---
name: enterprise-layout-ux
description: >-
  Enforces ExportOps layout geometry, spacing rhythm, component proportions,
  responsive mobile behavior, and interactive UX polish across public and
  workspace screens. Use when building or auditing layouts, forms, tables,
  drawers, modals, or responsive grids in `web/`.
---

# ExportOps Enterprise Layout & UX System

## 1. Layout Geometry & Spacing Scale
- **Workspace Container**: `max-w-[1440px] w-full mx-auto` with `p-4 sm:p-6 lg:p-8`, vertical section rhythm `space-y-6`.
- **Public Container**: `max-w-6xl mx-auto px-4 sm:px-6 lg:px-8` with generous section breathing room (`py-16 sm:py-24`).
- **Card Geometry**:
  - Primary panels / tables / sections: `rounded-2xl bg-surface-1 border border-line`
  - Nested cards / KPI tiles / list items: `rounded-xl bg-surface-2/60 border border-line`
  - Standard card padding: `p-5` (compact KPI tile `p-4`, table header toolbar `px-5 py-4`).

## 2. Controls, Forms & Buttons
- **Consistent Control Heights**:
  - Primary/secondary toolbar buttons: `h-9 px-3.5 rounded-xl text-xs font-semibold` (large CTA: `h-11 px-5 rounded-xl text-sm font-semibold`).
  - Inputs & selects: `h-10` (forms) or `h-9` (table filter bars) with `rounded-lg bg-surface-2 border border-line-strong text-ink-1 placeholder:text-ink-3`.
  - Focus ring: `focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 focus:border-[#165144] dark:focus:border-[#41B784]`.
- **Form Clarity**: Labels always above inputs (`space-y-1.5`), clear required markers, inline error banners in `border-[#DD5555]/40 bg-[#DD5555]/10`.

## 3. Tables, Empty States & Drawers
- Every table is wrapped in `overflow-x-auto` with sticky-feeling clean `bg-surface-2/70 border-b border-line` headers, `divide-y divide-line` rows, `hover:bg-surface-2/50`, and right-aligned numeric columns (`text-right font-mono tabular-nums`).
- Every empty state has a centered neutral icon box, clear single-sentence explanation, and a direct next action.
- Slide-over management drawers use `fixed inset-0 z-50 flex justify-end bg-black/55` with sticky header, independently scrollable body, and Escape/Close button.

## 4. Responsive & Mobile Polish
- Never allow horizontal page overflow (`overflow-x-hidden` on body, `min-w-0` on flex children, `truncate` on long IDs/filenames).
- Preserve bottom padding `pb-24 lg:pb-8` on `<main>` so the mobile bottom dock never obscures page actions.
- Keep desktop sidebar unified (single collapsible sidebar — never render two sidebars side-by-side).
