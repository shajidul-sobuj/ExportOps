import type React from 'react';
import Link from 'next/link';
import { ArrowRight, BellRing, FileCheck2, Landmark, Languages, ListChecks } from 'lucide-react';

/** Static capabilities bento: বাংলা Review Studio, BondIQ balances, Dhaka-time alerts, rules, Bank Pack. */
export default function CapabilitiesBento() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 sm:gap-5">
      {/* Review Studio — the wide card: a static window showing how review actually works */}
      <article className="md:col-span-2 lg:col-span-4 lg:row-span-2 rounded-2xl border border-line bg-surface-1 p-6 sm:p-7 flex flex-col gap-6">
        <div className="space-y-2 max-w-lg">
          <Languages className="h-5 w-5 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />
          <h3 className="text-lg/[1.3] font-bold font-display tracking-[-0.015em] text-ink-1">
            Review Studio: every value beside its source
          </h3>
          <p className="text-sm text-ink-2 leading-relaxed">
            ExportOps reads the page and drafts each field. Your coordinator checks it against the
            highlighted box, corrects it if needed and confirms. Only then do the rules run.{' '}
            <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span> names stay exactly as printed.
          </p>
        </div>

        <figure
          aria-label="Example: a commercial invoice in Review Studio with five extracted fields, four confirmed and one corrected, and rule R07 passing."
          className="mt-auto flex flex-1 flex-col overflow-hidden rounded-xl border border-line bg-canvas"
        >
          <div aria-hidden="true" className="flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-2.5 text-xs">
            <span className="font-medium text-ink-1">Commercial Invoice · RA/EXP/2026/118</span>
            <span className="tabular-nums text-ink-3">Page 1 of 2</span>
          </div>
          <div aria-hidden="true" className="grid flex-1 grid-cols-1 sm:grid-cols-5">
            {/* Source page with numbered boxes */}
            <div className="sm:col-span-2 flex flex-col justify-center border-b sm:border-b-0 sm:border-r border-line p-4">
              <div className="space-y-3 rounded-lg border border-line bg-surface-1 p-3.5">
                <p lang="bn" className="relative rounded border-2 border-[#165144] dark:border-[#41B784] px-1.5 py-0.5 font-bengali leading-relaxed text-sm text-ink-1">
                  মেসার্স রহমান অ্যাপারেলস লিঃ
                  <Marker n={1} />
                </p>
                <p lang="bn" className="font-bengali leading-relaxed text-xs text-ink-3">আশুলিয়া, সাভার, ঢাকা-১৩৪৯</p>
                <p className="relative rounded border border-line-strong px-1.5 py-0.5 font-mono text-xs text-ink-2">
                  Inv. RA/EXP/2026/118
                  <Marker n={2} />
                </p>
                <div className="h-1.5 w-3/4 rounded bg-line" />
                <p className="relative rounded border-2 border-[#8a5c00] dark:border-[#EFC352] px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-1">
                  Qty 12,040 pcs
                  <Marker n={3} tone="warn" />
                </p>
                <div className="h-1.5 w-1/2 rounded bg-line" />
                <p className="relative rounded border border-line-strong px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-2">
                  USD 117,992.00
                  <Marker n={4} />
                </p>
                <p className="relative rounded border border-line-strong px-1.5 py-0.5 font-mono text-xs text-ink-2">
                  Chattogram → Hamburg
                  <Marker n={5} />
                </p>
              </div>
            </div>

            {/* Extracted fields with review state */}
            <dl className="sm:col-span-3 flex flex-col justify-between divide-y divide-line text-xs">
              <Field n={1} label="Seller" value="মেসার্স রহমান অ্যাপারেলস লিঃ" bengali state="Confirmed" />
              <Field n={2} label="Invoice no." value="RA/EXP/2026/118" mono state="Confirmed" />
              <Field n={3} label="Quantity" value="12,040 pcs" mono state="Corrected" note="AI read 12,400 · fixed by reviewer" />
              <Field n={4} label="Amount" value="USD 117,992.00" mono state="Confirmed" />
              <Field n={5} label="Port route" value="Chattogram → Hamburg" state="Confirmed" />
            </dl>
          </div>
          <div aria-hidden="true" className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-2.5 text-xs">
            <span className="tabular-nums text-ink-2">5 of 5 fields confirmed</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-ok">
              <span className="font-mono">R07</span> Seller matches LC beneficiary · Pass
            </span>
          </div>
        </figure>
      </article>

      <Feature
        icon={Landmark}
        title="BondIQ: LC and UD balances"
        body="Every LC keeps its balance, tolerance band and expiry countdown; BGMEA / BKMEA UDs and bonded fabric use are tracked shipment by shipment."
      >
        <div
          aria-hidden="true"
          className="mt-auto rounded-xl border border-line bg-canvas p-3.5 space-y-3 text-xs"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-ink-1">LC-2026-0457</span>
              <span className="font-mono tabular-nums text-ok">93.6% · ±5%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full w-[93.6%] rounded-full bg-[#165144] dark:bg-[#41B784]" />
            </div>
            <div className="flex items-center justify-between text-[11px] text-ink-3 tabular-nums">
              <span>USD 117,992 used</span>
              <span>USD 8,008 left</span>
            </div>
          </div>
          <div className="border-t border-line pt-2.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono text-ink-2">UD-2026-1183</span>
            <span className="rounded-full border border-line bg-surface-1 px-2 py-0.5 font-mono tabular-nums text-ink-2">
              82% fabric · 14d
            </span>
          </div>
        </div>
      </Feature>

      <Feature
        icon={BellRing}
        title="09:00 Asia/Dhaka digest"
        body="A morning email and live in-app alerts before an LC expires, a latest shipment date passes or a UD runs short."
      >
        <div
          aria-hidden="true"
          className="mt-auto overflow-hidden rounded-xl border border-line bg-canvas divide-y divide-line text-xs"
        >
          <div className="flex items-center justify-between bg-surface-2/70 px-3 py-2 text-[11px] text-ink-3">
            <span className="font-medium text-ink-2">Morning digest</span>
            <span className="font-mono tabular-nums">09:00 BST</span>
          </div>
          <div className="flex items-start gap-2.5 px-3 py-2.5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warn-solid" />
            <div className="min-w-0">
              <p className="truncate font-medium text-ink-1">LC-2026-0457 latest ship</p>
              <p className="text-[11px] text-ink-3 tabular-nums">4 days left · Chattogram</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 px-3 py-2.5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ok-solid" />
            <div className="min-w-0">
              <p className="truncate font-medium text-ink-1">UD-2026-1183 fabric balance</p>
              <p className="text-[11px] text-ink-3 tabular-nums">18% headroom remaining</p>
            </div>
          </div>
        </div>
      </Feature>

      <Feature
        className="lg:col-span-3"
        icon={ListChecks}
        title="R01–R28, in plain code"
        body="Currency, amounts, dates, parties, quantities, cartons and weights. Each finding gives the reason and the fix."
        href="/help#rules"
        linkLabel="Browse the rule catalogue"
      >
        <div
          aria-hidden="true"
          className="mt-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-canvas p-3 text-[11px]"
        >
          {[
            ['R01', 'Currency'],
            ['R04', 'LC expiry'],
            ['R13', 'Qty match'],
            ['R24', 'B/L date'],
            ['R28', 'UD validity'],
          ].map(([id, label]) => (
            <span
              key={id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-1 px-2.5 py-1 text-ink-2"
            >
              <span className="font-mono font-semibold tabular-nums text-[#165144] dark:text-[#41B784]">{id}</span>
              <span>{label}</span>
            </span>
          ))}
          <span className="px-1.5 font-mono text-ink-3">+23 rules</span>
        </div>
      </Feature>

      <Feature
        className="lg:col-span-3"
        icon={FileCheck2}
        title="A4 Bank Pack"
        body="A clean submission summary with LC utilisation for your bank or C&F agent, once every error is cleared."
      >
        <div
          aria-hidden="true"
          className="mt-auto overflow-hidden rounded-xl border border-line bg-canvas divide-y divide-line text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612] font-mono text-[10px] font-bold">
                PDF
              </span>
              <div>
                <p className="font-mono font-semibold text-ink-1">SHIP-2026-0412 · Bank Pack</p>
                <p className="text-[11px] text-ink-3 tabular-nums">5/5 docs confirmed · 0 open findings</p>
              </div>
            </div>
            <span className="rounded-full border border-ok/30 bg-ok/10 px-2.5 py-0.5 text-[11px] font-semibold text-ok">
              Ready
            </span>
          </div>
          <div className="flex items-center justify-between bg-surface-2/60 px-3.5 py-2 text-[11px] text-ink-3 tabular-nums">
            <span>LC utilisation: 93.6% · Tolerance OK</span>
            <span className="font-mono text-ink-2">A4 Print-ready</span>
          </div>
        </div>
      </Feature>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
  className = 'lg:col-span-2',
  href,
  linkLabel,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  className?: string;
  href?: string;
  linkLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <article
      className={`flex flex-col gap-5 rounded-2xl border border-line bg-surface-1 p-6 ${className}`}
    >
      <div className="space-y-3">
        <Icon className="h-5 w-5 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />
        <div className="space-y-1.5">
          <h3 className="text-lg/[1.3] font-bold font-display tracking-[-0.015em] text-ink-1">{title}</h3>
          <p className="text-sm text-ink-2 leading-relaxed">{body}</p>
        </div>
      </div>
      {children}
      {href && linkLabel && (
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
        >
          <span>{linkLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}

function Marker({ n, tone = 'brand' }: { n: number; tone?: 'brand' | 'warn' }) {
  return (
    <span
      className={`absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
        tone === 'warn'
          ? 'bg-[#8a5c00] text-white dark:bg-[#EFC352] dark:text-[#0B1612]'
          : 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612]'
      }`}
    >
      {n}
    </span>
  );
}

function Field({
  n,
  label,
  value,
  state,
  note,
  bengali = false,
  mono = false,
}: {
  n: number;
  label: string;
  value: string;
  state: 'Confirmed' | 'Corrected';
  note?: string;
  bengali?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <dt className="text-[11px] text-ink-3">
          <span className="tabular-nums">{n}.</span> {label}
        </dt>
        <dd
          lang={bengali ? 'bn' : undefined}
          className={`text-sm text-ink-1 ${bengali ? 'font-bengali leading-relaxed' : ''} ${mono ? 'font-mono tabular-nums' : ''}`}
        >
          {value}
        </dd>
        {note && <p className="text-[11px] text-ink-3">{note}</p>}
      </div>
      <span
        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
          state === 'Corrected'
            ? 'border-warn/30 bg-warn/10 text-warn'
            : 'border-ok/30 bg-ok/10 text-ok'
        }`}
      >
        {state}
      </span>
    </div>
  );
}
