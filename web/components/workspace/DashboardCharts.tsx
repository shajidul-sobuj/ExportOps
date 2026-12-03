import React from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, Landmark, ShieldCheck } from 'lucide-react';
import { formatMoney } from '@/lib/format';

export interface DashboardChartsProps {
  compliance: {
    clearCount: number;
    warningOnlyCount: number;
    errorCount: number;
  };
  lcPortfolio: {
    currency: string;
    totalLimit: number;
    totalLimitWithTol: number;
    totalUsed: number;
    openCount: number;
  };
  pipeline: {
    draft: number;
    inProgress: number;
    readyToShip: number;
    shippedOrClosed: number;
  };
}

export default function DashboardCharts({
  compliance,
  lcPortfolio,
  pipeline,
}: DashboardChartsProps) {
  const totalChecked =
    compliance.clearCount + compliance.warningOnlyCount + compliance.errorCount;
  const clearPct =
    totalChecked > 0 ? Math.round((compliance.clearCount / totalChecked) * 100) : 100;

  // SVG Donut ring geometry (r = 38, circumference = 2 * pi * 38 ≈ 238.76)
  const C = 238.76;
  const clearLen = totalChecked > 0 ? (compliance.clearCount / totalChecked) * C : C;
  const warnLen = totalChecked > 0 ? (compliance.warningOnlyCount / totalChecked) * C : 0;
  const errLen = totalChecked > 0 ? (compliance.errorCount / totalChecked) * C : 0;

  const lcUtilPct =
    lcPortfolio.totalLimit > 0
      ? Math.round((lcPortfolio.totalUsed / lcPortfolio.totalLimit) * 100)
      : 0;
  const lcRemaining = lcPortfolio.totalLimit - lcPortfolio.totalUsed;
  const lcBarPct = Math.min(
    100,
    lcPortfolio.totalLimitWithTol > 0
      ? (lcPortfolio.totalUsed / lcPortfolio.totalLimitWithTol) * 100
      : 0
  );

  const totalShipments =
    pipeline.draft + pipeline.inProgress + pipeline.readyToShip + pipeline.shippedOrClosed;

  const pipeSegments = [
    { key: 'Draft', count: pipeline.draft, color: 'bg-slate-400', dot: 'bg-slate-400' },
    { key: 'In progress', count: pipeline.inProgress, color: 'bg-amber-400', dot: 'bg-amber-500' },
    {
      key: 'Ready to ship',
      count: pipeline.readyToShip,
      color: 'bg-emerald-500',
      dot: 'bg-emerald-500',
    },
    {
      key: 'Shipped / Closed',
      count: pipeline.shippedOrClosed,
      color: 'bg-sky-500',
      dot: 'bg-sky-500',
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* 1. Compliance Health Donut */}
      <section className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span>Compliance Health</span>
          </h2>
          <span className="text-[11px] font-mono text-ink-3">{totalChecked} active</span>
        </div>

        <div className="flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="currentColor"
                strokeWidth="11"
                className="text-slate-200 dark:text-slate-800"
              />
              {clearLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="11"
                  strokeDasharray={`${clearLen} ${C}`}
                  strokeDashoffset="0"
                />
              )}
              {warnLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="11"
                  strokeDasharray={`${warnLen} ${C}`}
                  strokeDashoffset={`${-clearLen}`}
                />
              )}
              {errLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="11"
                  strokeDasharray={`${errLen} ${C}`}
                  strokeDashoffset={`${-(clearLen + warnLen)}`}
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold font-mono text-ink-1 leading-none">
                {clearPct}%
              </span>
              <span className="text-[10px] text-ink-3 mt-0.5">clear</span>
            </div>
          </div>

          <div className="flex-1 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-ink-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Clear of errors</span>
              </span>
              <span className="font-mono font-semibold text-ink-1">{compliance.clearCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-ink-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Warnings only</span>
              </span>
              <span className="font-mono font-semibold text-ink-1">
                {compliance.warningOnlyCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-ink-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>Open errors</span>
              </span>
              <span className="font-mono font-semibold text-rose-500">{compliance.errorCount}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LC Portfolio Exposure */}
      <section className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
              <Landmark className="w-4 h-4" />
            </span>
            <span>LC Portfolio Exposure</span>
          </h2>
          <Link
            href="/bonds"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            <span>BondIQ</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-[11px] text-ink-3">Confirmed invoices drawn</div>
              <div className="text-xl font-bold font-mono text-ink-1">
                {formatMoney(lcPortfolio.totalUsed, lcPortfolio.currency)}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md border text-xs font-mono font-semibold ${
                lcUtilPct > 100
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                  : lcUtilPct >= 85
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              }`}
            >
              {lcUtilPct}% drawn
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden border border-line">
            <div
              className={`h-full rounded-full transition-all ${
                lcPortfolio.totalUsed > lcPortfolio.totalLimitWithTol
                  ? 'bg-rose-500'
                  : lcPortfolio.totalUsed > lcPortfolio.totalLimit
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${lcBarPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="rounded-lg bg-surface-2 border border-line px-2.5 py-1.5">
              <div className="text-[10px] text-ink-3">Open LC Total ({lcPortfolio.openCount})</div>
              <div className="font-mono font-semibold text-ink-1">
                {formatMoney(lcPortfolio.totalLimit, lcPortfolio.currency)}
              </div>
            </div>
            <div className="rounded-lg bg-surface-2 border border-line px-2.5 py-1.5">
              <div className="text-[10px] text-ink-3">Net Remaining</div>
              <div
                className={`font-mono font-semibold ${
                  lcRemaining < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatMoney(lcRemaining, lcPortfolio.currency)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Shipment Pipeline */}
      <section className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-sky-500/12 border border-sky-500/30 flex items-center justify-center text-sky-500">
              <BarChart3 className="w-4 h-4" />
            </span>
            <span>Shipment Pipeline</span>
          </h2>
          <span className="text-[11px] font-mono text-ink-3">{totalShipments} total</span>
        </div>

        <div className="space-y-3">
          <div className="h-3 w-full rounded-full bg-surface-2 overflow-hidden flex border border-line">
            {totalShipments > 0 &&
              pipeSegments.map((seg) =>
                seg.count > 0 ? (
                  <div
                    key={seg.key}
                    title={`${seg.key}: ${seg.count}`}
                    className={`${seg.color} h-full transition-all`}
                    style={{ width: `${(seg.count / totalShipments) * 100}%` }}
                  />
                ) : null
              )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {pipeSegments.map((seg) => (
              <div
                key={seg.key}
                className="flex items-center justify-between rounded-lg bg-surface-2 border border-line px-2.5 py-1.5"
              >
                <span className="inline-flex items-center gap-1.5 text-ink-2 truncate">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${seg.dot}`} />
                  <span className="truncate">{seg.key}</span>
                </span>
                <span className="font-mono font-semibold text-ink-1 ml-1">{seg.count}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
