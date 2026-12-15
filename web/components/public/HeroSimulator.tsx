'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ScanLine,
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
      className="rounded-2xl border border-line-strong bg-surface-1 shadow-xl overflow-hidden text-left"
    >
      {/* Clean SaaS Window Bar */}
      <div className="px-4 py-3 border-b border-line bg-surface-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          </div>
          <span className="ml-1 text-xs font-mono text-ink-2">
            app.exportops / shipments / SAMPLE-SHIP-002
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-surface-1 p-1 border border-line text-xs">
          <button
            type="button"
            onClick={() => setFixed(false)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              !fixed
                ? 'bg-rose-500/12 text-err dark:text-err border border-err-solid/30'
                : 'text-ink-3 hover:text-ink-1'
            }`}
          >
            Before Fix (2 Errors · 1 Warn)
          </button>
          <button
            type="button"
            onClick={() => setFixed(true)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              fixed
                ? 'bg-ok-solid/10 text-brand border border-brand/30'
                : 'text-ink-3 hover:text-ink-1'
            }`}
          >
            After Fix (Bank-Ready)
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
        {/* Left: Crisp Paper Document Preview + Field Highlights */}
        <div className="lg:col-span-5 p-5 bg-surface-2/60 space-y-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-brand font-semibold">
              <ScanLine className="w-3.5 h-3.5" />
              <span>Document OCR + Field Locator</span>
            </span>
            <span className="font-mono text-[11px] text-ink-3">INV-2026/045.pdf</span>
          </div>

          <div className="rounded-xl border border-line-strong bg-surface-1 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                Commercial Invoice
              </span>
              <span className="text-[11px] font-mono text-ink-2">12 Dec 2026</span>
            </div>

            <button
              type="button"
              onMouseEnter={() => setActiveField('seller')}
              onClick={() => setActiveField('seller')}
              className={`w-full text-left rounded-lg p-2.5 border transition-colors ${
                activeField === 'seller'
                  ? 'border-amber-500 bg-warn-solid/15'
                  : 'border-line bg-surface-2/50 hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-medium text-ink-3">
                <span>SELLER / EXPORTER</span>
                <span className="px-1.5 py-0.5 rounded bg-info-solid/10 border border-info-solid/30 text-info font-bengali font-semibold">
                  বাংলা verified
                </span>
              </div>
              <div className="mt-1 text-xs font-semibold text-ink-1 font-bengali">
                স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onMouseEnter={() => setActiveField('amount')}
                onClick={() => setActiveField('amount')}
                className={`text-left rounded-lg p-2.5 border transition-colors ${
                  activeField === 'amount'
                    ? 'border-amber-500 bg-warn-solid/15'
                    : 'border-line bg-surface-2/50 hover:border-line-strong'
                }`}
              >
                <div className="text-[10px] font-medium text-ink-3">TOTAL AMOUNT</div>
                <div className="mt-1 text-xs font-mono font-bold text-ink-1 tabular-nums">
                  {fixed ? 'USD 40,000.00' : 'USD 52,000.00'}
                </div>
              </button>

              <button
                type="button"
                onMouseEnter={() => setActiveField('qty')}
                onClick={() => setActiveField('qty')}
                className={`text-left rounded-lg p-2.5 border transition-colors ${
                  activeField === 'qty'
                    ? 'border-amber-500 bg-warn-solid/15'
                    : 'border-line bg-surface-2/50 hover:border-line-strong'
                }`}
              >
                <div className="text-[10px] font-medium text-ink-3">TOTAL QUANTITY</div>
                <div className="mt-1 text-xs font-mono font-bold text-ink-1 tabular-nums">
                  6,000 PCS <span className="text-[10px] text-ink-3 font-bengali">(৬,০০০)</span>
                </div>
              </button>
            </div>

            <button
              type="button"
              onMouseEnter={() => setActiveField('lc')}
              onClick={() => setActiveField('lc')}
              className={`w-full text-left rounded-lg p-2.5 border transition-colors ${
                activeField === 'lc'
                  ? 'border-amber-500 bg-warn-solid/15'
                  : 'border-line bg-surface-2/50 hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-medium text-ink-3">
                <span>LETTER OF CREDIT REFERENCE</span>
                <span className="font-mono">{fixed ? 'Quoted' : 'Missing'}</span>
              </div>
              <div className="mt-1 text-xs font-mono text-ink-1">
                {fixed ? 'LC-2026-0457' : '— (not printed on invoice)'}
              </div>
            </button>
          </div>

          <p className="text-[11px] text-ink-3">
            Click any field above to inspect extracted values against the source scan.
          </p>
        </div>

        {/* Right: Deterministic Rules (R01-R28) + BondIQ LC Balance */}
        <div className="lg:col-span-7 p-5 space-y-4 bg-surface-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-brand dark:text-brand" />
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-2">
                Deterministic Rule Engine (R01–R28)
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                fixed
                  ? 'bg-ok-solid/10 text-brand border-brand/30'
                  : 'bg-rose-500/12 text-err dark:text-err border-err-solid/30'
              }`}
            >
              {fixed ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Ready to Ship · 0 Errors</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>2 Errors · 1 Warning</span>
                </>
              )}
            </span>
          </div>

          {fixed ? (
            <div className="rounded-xl border border-brand/30 bg-brand/5 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-brand">
                <CheckCircle2 className="w-4 h-4" />
                <span>No problems found. Documents agree with each other and with the LC.</span>
              </div>
              <p className="text-xs text-ink-2">
                All 28 rules (Invoice, Packing List, LC, B/L &amp; UD) passed. Bank Submission Pack PDF is ready for presentation.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-err-solid/30 bg-rose-500/6 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-err-solid/10 text-err dark:text-err">
                      R03
                    </span>
                    <span className="text-xs font-semibold text-ink-1">
                      Cumulative LC utilization exceeds +5% tolerance
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-err dark:text-err font-semibold">
                    Error
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-surface-1 rounded-lg p-2 border border-line">
                  <div>
                    <span className="text-ink-3 block text-[10px]">Cumulative Invoices</span>
                    <span className="text-err dark:text-err font-semibold">USD 130,000.00</span>
                  </div>
                  <div>
                    <span className="text-ink-3 block text-[10px]">LC Max (+5% Tol.)</span>
                    <span className="text-ink-1 font-semibold">USD 126,000.00</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-err-solid/30 bg-rose-500/6 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-err-solid/10 text-err dark:text-err">
                      R13
                    </span>
                    <span className="text-xs font-semibold text-ink-1">
                      Invoice vs Packing List quantity mismatch
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-err dark:text-err font-semibold">
                    Error
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-surface-1 rounded-lg p-2 border border-line">
                  <div>
                    <span className="text-ink-3 block text-[10px]">Commercial Invoice</span>
                    <span className="text-ink-1 font-semibold">6,000 PCS</span>
                  </div>
                  <div>
                    <span className="text-ink-3 block text-[10px]">Packing List</span>
                    <span className="text-err dark:text-err font-semibold">5,940 PCS (-60)</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-warn-solid/40 bg-amber-500/8 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 text-warn dark:text-warn shrink-0" />
                  <span className="font-mono text-[11px] font-bold text-warn dark:text-warn">
                    R09
                  </span>
                  <span className="text-ink-1 font-medium">
                    Invoice does not quote linked LC-2026-0457
                  </span>
                </div>
                <span className="text-[10px] font-mono uppercase text-warn dark:text-warn font-semibold">
                  Warn
                </span>
              </div>
            </div>
          )}

          {/* BondIQ live balance bar */}
          <div className="rounded-xl bg-surface-2/70 border border-line p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-2">
                BondIQ · <span className="font-mono font-semibold text-ink-1">LC-2026-0457</span>
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  lcUsed > lcMaxTol ? 'text-err' : 'text-brand'
                }`}
              >
                USD {lcUsed.toLocaleString()} / {lcBase.toLocaleString()} (+5% = 126k)
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-surface-1 border border-line overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  lcUsed > lcMaxTol ? 'bg-err-solid' : 'bg-ok-solid'
                }`}
                style={{ width: `${barPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-slate-500/70"
                style={{ left: `${baseMarkPct}%` }}
                title="Base LC Limit ($120,000)"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
