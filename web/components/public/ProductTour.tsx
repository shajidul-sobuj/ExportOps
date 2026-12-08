'use client';

import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Crosshair,
  Landmark,
  Languages,
  PackageCheck,
  Radar,
  Scale,
  ScanSearch,
  ShieldAlert,
  Ship,
} from 'lucide-react';

type TourTab = 'control_tower' | 'review_studio' | 'discrepancies' | 'bondiq';

const TABS: {
  id: TourTab;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'control_tower',
    label: 'Control Tower',
    shortDesc: 'Weekly risk snapshot, action queue & deadlines',
    icon: Radar,
  },
  {
    id: 'review_studio',
    label: 'Review Studio',
    shortDesc: 'Split-pane scan, highlight boxes & বাংলা check',
    icon: ScanSearch,
  },
  {
    id: 'discrepancies',
    label: 'Discrepancies',
    shortDesc: 'Side-by-side R01–R28 findings with doc links',
    icon: ShieldAlert,
  },
  {
    id: 'bondiq',
    label: 'BondIQ & PDF Pack',
    shortDesc: 'LC ± tolerance balances, UD auto-sync & Bank Pack',
    icon: Landmark,
  },
];

export default function ProductTour() {
  const [active, setActive] = useState<TourTab>('control_tower');

  return (
    <div className="space-y-6">
      {/* Tab switcher */}
      <div
        role="tablist"
        aria-label="ExportOps portal preview tabs"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const isSelected = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(t.id)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'bg-emerald-500/10 border-emerald-500/45 shadow-sm'
                  : 'bg-surface-1 border-line hover:border-line-strong hover:bg-surface-2/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-surface-2 border-line text-ink-3'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span
                  className={`text-sm font-semibold ${isSelected ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink-1'}`}
                >
                  {t.label}
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-3 leading-snug">{t.shortDesc}</p>
            </button>
          );
        })}
      </div>

      {/* Browser-framed Portal Preview */}
      <div className="rounded-2xl border border-line-strong bg-surface-1 overflow-hidden shadow-2xl">
        {/* Window bar */}
        <div className="px-4 py-3 border-b border-line bg-surface-2/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
            </span>
            <span className="ml-2 font-mono text-[11px] text-ink-3">
              app.exportops /{' '}
              {active === 'control_tower'
                ? 'dashboard'
                : active === 'review_studio'
                  ? 'documents/inv-045/review'
                  : active === 'discrepancies'
                    ? 'shipments/SAMPLE-SHIP-002'
                    : 'bonds'}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-surface-1 border border-line text-[10px] font-mono text-ink-3">
            Sample workspace preview (Appendix B fixture)
          </span>
        </div>

        {/* Tab content */}
        <div className="p-5 sm:p-6 bg-app/60">
          {active === 'control_tower' && (
            <div className="space-y-5 animate-fade-in">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Shipments with open errors', val: '1', tone: 'text-rose-400 border-rose-500/35' },
                  { label: 'LCs expiring ≤ 14 days', val: '1', tone: 'text-amber-300 border-amber-500/35' },
                  { label: 'Bonds expiring ≤ 14 days', val: '0', tone: 'text-ink-1 border-line' },
                  { label: 'Missing required docs', val: '1', tone: 'text-amber-300 border-amber-500/35' },
                ].map((k) => (
                  <div key={k.label} className={`rounded-xl bg-surface-1 border p-3.5 ${k.tone}`}>
                    <div className="text-[11px] text-ink-3">{k.label}</div>
                    <div className="mt-1.5 text-2xl font-bold font-mono">{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-3">
                  <div className="text-xs font-semibold text-ink-1 flex items-center gap-2">
                    <Ship className="w-3.5 h-3.5 text-amber-400" />
                    <span>At-risk shipments</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="rounded-lg bg-surface-2/70 border border-line p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-semibold text-emerald-400">
                          SAMPLE-SHIP-002
                        </div>
                        <div className="text-[11px] text-ink-3">
                          Northwind Retail GmbH · LC-2026-0457
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                          2 err
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          1 warn
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface-2/40 border border-line p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-semibold text-emerald-400">
                          SAMPLE-SHIP-001
                        </div>
                        <div className="text-[11px] text-ink-3">
                          Northwind Retail GmbH · USD 78,000.00
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px]">
                        <PackageCheck className="w-3 h-3" />
                        <span>Ready to ship</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-3">
                  <div className="text-xs font-semibold text-ink-1 flex items-center gap-2">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Upcoming deadlines (Asia/Dhaka)</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: 'LC-2026-0457 latest shipment', due: '31 Dec 2026', badge: '12d left', tone: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
                      { label: 'UD SAMPLE-UD-001 (80% used)', due: '18 Jan 2027', badge: '30d left', tone: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25' },
                    ].map((d) => (
                      <div
                        key={d.label}
                        className="rounded-lg bg-surface-2/60 border border-line p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-ink-1 font-medium">{d.label}</div>
                          <div className="text-[11px] text-ink-3">{d.due}</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded border font-mono text-[11px] ${d.tone}`}>
                          {d.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {active === 'review_studio' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
              {/* Simulated page scan with bounding box */}
              <div className="rounded-xl bg-slate-100 dark:bg-slate-950 border border-line p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-ink-3 font-mono border-b border-line pb-2">
                  <span>INV-2026-045.pdf · Page 1/1</span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Crosshair className="w-3 h-3" />
                    <span>Highlighting: seller_name</span>
                  </span>
                </div>
                <div className="rounded-lg bg-surface-1/80 border border-line p-4 font-mono text-xs space-y-2.5 text-ink-2">
                  <div className="flex justify-between">
                    <span className="text-ink-3">COMMERCIAL INVOICE</span>
                    <span className="text-ink-1 font-semibold">INV-2026/045</span>
                  </div>
                  <div className="rounded border-2 border-amber-400 bg-amber-400/15 px-2.5 py-1.5 text-ink-1 font-bengali">
                    Exporter: স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)
                  </div>
                  <div className="flex justify-between text-ink-3">
                    <span>Buyer: Northwind Retail GmbH</span>
                    <span>PO: 4471, 4472</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-line text-ink-1">
                    <span>Total Qty: 6,000 PCS</span>
                    <span className="font-semibold">Total: USD 52,000.00</span>
                  </div>
                </div>
              </div>

              {/* Extracted form */}
              <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink-1">Structured fields</span>
                  <span className="font-mono text-[11px] text-emerald-400">16/19 filled · 1 বাংলা</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-surface-2 border border-line p-2.5">
                    <div className="text-[10px] text-ink-3">Invoice Number</div>
                    <div className="mt-0.5 font-mono text-ink-1">INV-2026/045</div>
                  </div>
                  <div className="rounded-lg bg-surface-2 border border-line p-2.5">
                    <div className="text-[10px] text-ink-3">Total Amount</div>
                    <div className="mt-0.5 font-mono text-ink-1">USD 52,000.00</div>
                  </div>
                  <div className="col-span-2 rounded-lg bg-surface-2 border border-amber-400/40 p-2.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-ink-3">Seller / Exporter</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200 font-bengali">
                        <Languages className="w-2.5 h-2.5" />
                        <span>বাংলা</span>
                      </span>
                    </div>
                    <div className="mt-0.5 text-ink-1 font-bengali">
                      স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                  <span className="text-ink-3">Nothing is final until confirmed</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold px-3 py-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm (Ctrl+Enter)</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {active === 'discrepancies' && (
            <div className="space-y-3 animate-fade-in">
              {[
                {
                  rule: 'R03',
                  sev: 'error' as const,
                  title: 'Cumulative LC utilization exceeds limit (+5% tolerance)',
                  aLabel: 'Confirmed invoices on LC-2026-0457',
                  aVal: 'USD 130,000.00 (78,000 + 52,000)',
                  bLabel: 'LC max incl. +5% tolerance',
                  bVal: 'USD 126,000.00',
                },
                {
                  rule: 'R13',
                  sev: 'error' as const,
                  title: 'Invoice quantity differs from Packing List',
                  aLabel: 'Invoice INV-2026/045',
                  aVal: '6,000 PCS',
                  bLabel: 'Packing List PL-2026/045',
                  bVal: '5,940 PCS (short by 60 PCS)',
                },
                {
                  rule: 'R09',
                  sev: 'warning' as const,
                  title: 'Invoice does not quote the LC number',
                  aLabel: 'Invoice.lc_number',
                  aVal: 'null (missing)',
                  bLabel: 'Linked LC',
                  bVal: 'LC-2026-0457',
                },
              ].map((f) => (
                <div
                  key={f.rule}
                  className={`rounded-xl bg-surface-1 border p-4 space-y-2.5 ${
                    f.sev === 'error' ? 'border-rose-500/35' : 'border-amber-500/35'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono border ${
                        f.sev === 'error'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {f.sev === 'error' ? (
                        <AlertOctagon className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      <span>
                        {f.rule} · {f.sev}
                      </span>
                    </span>
                    <span className="font-semibold text-ink-1">{f.title}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs relative">
                    <div className="rounded-lg bg-surface-2 p-2.5 border border-line">
                      <div className="text-[10px] text-ink-3">{f.aLabel}</div>
                      <div className="font-mono text-ink-1 mt-0.5">{f.aVal}</div>
                    </div>
                    <div className="hidden sm:flex w-5 h-5 rounded-full bg-surface-1 border border-line-strong items-center justify-center text-ink-3 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                      <ArrowLeftRight className="w-2.5 h-2.5" />
                    </div>
                    <div className="rounded-lg bg-surface-2 p-2.5 border border-line">
                      <div className="text-[10px] text-ink-3">{f.bLabel}</div>
                      <div className="font-mono text-ink-1 mt-0.5">{f.bVal}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {active === 'bondiq' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
              <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-emerald-400 flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5" />
                    <span>LC-2026-0457</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono text-[10px]">
                    108% used
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">LC Amount</span>
                    <span>USD 120,000</span>
                  </div>
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">Used</span>
                    <span>USD 130,000</span>
                  </div>
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">Incl. +5% tol</span>
                    <span className="text-rose-400">-USD 4,000</span>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-surface-2 overflow-hidden border border-line">
                  <div className="h-full w-full bg-gradient-to-r from-rose-500 to-rose-400" />
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-line p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-emerald-400 flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5" />
                    <span>SAMPLE-UD-001 (BGMEA)</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                    80% used
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">Allowed</span>
                    <span>10,000 KG</span>
                  </div>
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">Used</span>
                    <span>8,000 KG</span>
                  </div>
                  <div className="rounded-lg bg-surface-2 p-2">
                    <span className="text-[10px] text-ink-3 block font-sans">Remaining</span>
                    <span className="text-emerald-300">2,000 KG</span>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-surface-2 overflow-hidden border border-line">
                  <div className="h-full w-[80%] bg-gradient-to-r from-emerald-500 to-teal-400" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
