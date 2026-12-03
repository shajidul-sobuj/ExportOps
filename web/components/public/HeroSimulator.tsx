'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ScanLine,
  Sparkles,
} from 'lucide-react';

type HighlightKey = 'seller' | 'amount' | 'qty' | 'lc';

export default function HeroSimulator() {
  const [fixed, setFixed] = useState(false);
  const [activeField, setActiveField] = useState<HighlightKey>('qty');

  const lcUsed = fixed ? 118000 : 130000;
  const lcBase = 120000;
  const lcMaxTol = 126000;
  const barPct = Math.min(100, (lcUsed / 135000) * 100);
  const baseMarkPct = (lcBase / 135000) * 100;

  return (
    <div
      id="live-demo"
      className="relative rounded-2xl border border-line-strong bg-surface-1/90 shadow-[0_24px_90px_-20px_rgba(16,185,129,0.22)] overflow-hidden text-left"
    >
      {/* Top animated border-beam shimmer */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-px overflow-hidden">
        <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-border-beam" />
      </div>

      {/* Browser / Control Tower header bar */}
      <div className="px-4 py-3 border-b border-line bg-surface-2/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
          </div>
          <span className="ml-2 text-xs font-mono text-ink-3">
            ExportOps Control Tower &middot; SAMPLE-SHIP-002
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg bg-surface-1 p-1 border border-line text-xs">
          <button
            type="button"
            onClick={() => setFixed(false)}
            className={`px-2.5 py-1 rounded-md font-medium transition-all ${
              !fixed
                ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                : 'text-ink-3 hover:text-ink-1'
            }`}
          >
            Before Fix (2 Errors · 1 Warn)
          </button>
          <button
            type="button"
            onClick={() => setFixed(true)}
            className={`px-2.5 py-1 rounded-md font-medium transition-all ${
              fixed
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'text-ink-3 hover:text-ink-1'
            }`}
          >
            After Re-upload (Ready ✓)
          </button>
        </div>
      </div>

      {/* Split Workspace: Left = Document OCR + Highlight Boxes, Right = Deterministic Rules + BondIQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
        {/* Left: Scanned Document Preview with Animated Scan Line */}
        <div className="lg:col-span-5 p-5 bg-slate-100/80 dark:bg-slate-950/60 relative overflow-hidden space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
              <ScanLine className="w-3.5 h-3.5" />
              <span>ExportDesk OCR + Highlight</span>
            </span>
            <span className="font-mono text-[11px] text-ink-3">INV-2026/045.pdf</span>
          </div>

          <div className="relative rounded-xl border border-line-strong bg-[#0d1422] p-4 space-y-3 overflow-hidden">
            {/* Sweeping laser scan beam */}
            <div className="pointer-events-none absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-scan-y" />

            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-ink-3">
                Commercial Invoice
              </span>
              <span className="text-[11px] font-mono text-ink-2">12 Dec 2026</span>
            </div>

            <button
              type="button"
              onMouseEnter={() => setActiveField('seller')}
              onClick={() => setActiveField('seller')}
              className={`w-full text-left rounded-lg p-2 border transition-all ${
                activeField === 'seller'
                  ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_0_2px_rgba(251,191,36,0.18)]'
                  : 'border-line bg-surface-2/40 hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-ink-3">
                <span>SELLER / EXPORTER</span>
                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 font-bengali">
                  বাংলা verified
                </span>
              </div>
              <div className="mt-0.5 text-xs font-medium text-ink-1 font-bengali">
                স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onMouseEnter={() => setActiveField('amount')}
                onClick={() => setActiveField('amount')}
                className={`text-left rounded-lg p-2 border transition-all ${
                  activeField === 'amount'
                    ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_0_2px_rgba(251,191,36,0.18)]'
                    : 'border-line bg-surface-2/40 hover:border-line-strong'
                }`}
              >
                <div className="text-[10px] text-ink-3">TOTAL AMOUNT</div>
                <div className="mt-0.5 text-xs font-mono font-bold text-ink-1">
                  {fixed ? 'USD 40,000.00' : 'USD 52,000.00'}
                </div>
              </button>

              <button
                type="button"
                onMouseEnter={() => setActiveField('qty')}
                onClick={() => setActiveField('qty')}
                className={`text-left rounded-lg p-2 border transition-all ${
                  activeField === 'qty'
                    ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_0_2px_rgba(251,191,36,0.18)]'
                    : 'border-line bg-surface-2/40 hover:border-line-strong'
                }`}
              >
                <div className="text-[10px] text-ink-3">TOTAL QUANTITY</div>
                <div className="mt-0.5 text-xs font-mono font-bold text-ink-1">
                  6,000 PCS <span className="text-[10px] text-ink-3 font-bengali">(৬,০০০)</span>
                </div>
              </button>
            </div>

            <button
              type="button"
              onMouseEnter={() => setActiveField('lc')}
              onClick={() => setActiveField('lc')}
              className={`w-full text-left rounded-lg p-2 border transition-all ${
                activeField === 'lc'
                  ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_0_2px_rgba(251,191,36,0.18)]'
                  : 'border-line bg-surface-2/40 hover:border-line-strong'
              }`}
            >
              <div className="text-[10px] text-ink-3">LC REFERENCE</div>
              <div className="mt-0.5 text-xs font-mono text-ink-1">
                {fixed ? 'LC-2026-0457' : <span className="text-amber-300 italic">null (not printed)</span>}
              </div>
            </button>
          </div>

          <p className="text-[11px] text-ink-3 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Hover or click any field above — ExportOps highlights its source box on the scan.</span>
          </p>
        </div>

        {/* Right: Deterministic Rule Engine Findings + BondIQ LC Balance */}
        <div className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              Deterministic Rule Engine (R01–R23)
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold transition-all duration-300 ${
                fixed
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
              }`}
            >
              {fixed ? (
                <>
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Ready to ship</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Blocked · 2 errors, 1 warning</span>
                </>
              )}
            </span>
          </div>

          {fixed ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-2 animate-fade-in">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="w-5 h-5" />
                <span>No problems found. Documents agree with each other and with the LC.</span>
              </div>
              <p className="text-xs text-emerald-200/80">
                Packing list quantity updated to 6,000 PCS, LC-2026-0457 quoted on invoice, and
                cumulative LC utilization brought within the USD 120,000.00 credit limit.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 animate-fade-in">
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-mono text-[10px]">
                      R13 · ERROR
                    </span>
                    <span className="text-xs font-semibold text-ink-1">
                      Quantity differs between invoice and packing list
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-3">
                    Invoice: <strong className="text-ink-1 font-mono">6,000 PCS</strong> vs Packing
                    List: <strong className="text-rose-300 font-mono">5,940 PCS</strong>
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-mono text-[10px]">
                      R03 · ERROR
                    </span>
                    <span className="text-xs font-semibold text-ink-1">
                      Cumulative LC use exceeds limit (+5% tolerance)
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-3">
                    Cumulative: <strong className="text-rose-300 font-mono">USD 130,000.00</strong>{' '}
                    vs Limit: <strong className="text-ink-1 font-mono">USD 126,000.00</strong>
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-[10px]">
                      R09 · WARNING
                    </span>
                    <span className="text-xs font-semibold text-ink-1">
                      Invoice does not quote the LC number
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-3">
                    Expected <strong className="text-ink-1 font-mono">LC-2026-0457</strong> on
                    commercial invoice header.
                  </p>
                </div>
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 hidden sm:block" />
              </div>
            </div>
          )}

          {/* Live animated BondIQ LC Balance Bar */}
          <div className="rounded-xl bg-surface-2/60 border border-line p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-ink-2">
                BondIQ &middot; LC-2026-0457 (USD 120,000 +5% tol.)
              </span>
              <span
                className={`font-mono font-semibold transition-colors ${
                  fixed ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {fixed ? 'USD 2,000.00 remaining' : 'USD -4,000.00 over tolerance'}
              </span>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-surface-1 overflow-hidden border border-line">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${
                  fixed ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                style={{ width: `${barPct}%` }}
              />
              <div
                title="Base LC amount ($120,000)"
                className="absolute top-0 bottom-0 w-0.5 bg-white/70"
                style={{ left: `${baseMarkPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-ink-3 font-mono">
              <span>Used: USD {lcUsed.toLocaleString()}</span>
              <span>Max incl. tol.: USD {lcMaxTol.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
