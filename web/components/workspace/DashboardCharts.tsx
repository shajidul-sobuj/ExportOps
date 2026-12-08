import React from 'react';
import Link from 'next/link';
import { ArrowRight, Landmark, ShieldCheck, Ship } from 'lucide-react';
import { formatMoney } from '@/lib/format';

export interface DashboardChartsProps {
  totalShipments: number;
  readyCount: number;
  inProgressCount: number;
  draftCount: number;
  shippedCount: number;
  errorShipmentCount: number;
  lcTotalLimit: number;
  lcTotalUsed: number;
  lcCurrency: string;
  openLcCount: number;
  lcTopBars?: {
    id: string;
    lc_number: string;
    pct: number;
    remainingLabel: string;
    overLimit: boolean;
  }[];
  recentActivities?: {
    id: string;
    text: string;
    dateLabel: string;
  }[];
}

export default function DashboardCharts({
  totalShipments,
  readyCount,
  inProgressCount,
  draftCount,
  shippedCount,
  errorShipmentCount,
  lcTotalLimit,
  lcTotalUsed,
  lcCurrency,
  openLcCount,
  lcTopBars = [],
  recentActivities = [],
}: DashboardChartsProps) {
  const activeTotal = Math.max(totalShipments, 1);
  const cleanCount = Math.max(0, totalShipments - errorShipmentCount);
  const compliancePct =
    totalShipments === 0 ? 100 : Math.round((cleanCount / totalShipments) * 100);

  const lcUtilPct =
    lcTotalLimit > 0 ? Math.min(100, Math.round((lcTotalUsed / lcTotalLimit) * 100)) : 0;
  const lcOver = lcTotalLimit > 0 && lcTotalUsed > lcTotalLimit;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const lcDashOffset = circumference * (1 - lcUtilPct / 100);
  const lcRingStroke = lcOver ? '#DD5555' : lcUtilPct >= 85 ? '#EFC352' : '#41B784';

  const compDashOffset = circumference * (1 - compliancePct / 100);
  const compRingStroke =
    compliancePct >= 85 ? '#41B784' : compliancePct >= 60 ? '#EFC352' : '#DD5555';

  const stages = [
    { label: 'Ready to Ship', count: readyCount, color: '#41B784' },
    { label: 'In Progress', count: inProgressCount, color: '#EFC352' },
    { label: 'Draft / New', count: draftCount, color: '#94A3B8' },
    { label: 'Shipped / Closed', count: shippedCount, color: '#165144' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* 1. Performance / LC Utilization Bars (thin horizontal progress bars) */}
      <div className="rounded-3xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink-1">LC Utilization &amp; Headroom</h2>
            <Link
              href="/bonds"
              className="text-xs font-medium text-[#165144] dark:text-[#41B784] hover:underline"
            >
              BondIQ →
            </Link>
          </div>
          <p className="text-[11px] text-ink-3 mt-0.5">
            {openLcCount} open LC{openLcCount === 1 ? '' : 's'} tracked against base + tolerance
          </p>
        </div>

        <div className="space-y-3.5">
          {lcTopBars.length === 0 ? (
            <div className="py-6 text-center text-xs text-ink-3">
              No open LCs yet. Confirm an LC PDF to track balances automatically.
            </div>
          ) : (
            lcTopBars.slice(0, 5).map((lc) => {
              const fill = lc.overLimit
                ? '#DD5555'
                : lc.pct >= 85
                  ? '#EFC352'
                  : '#41B784';
              return (
                <Link key={lc.id} href={`/bonds/lc/${lc.id}`} className="block group space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-ink-1 group-hover:text-[#165144] dark:group-hover:text-[#41B784] truncate">
                      {lc.lc_number}
                    </span>
                    <span className="font-mono font-semibold text-ink-2 tabular-nums">
                      {lc.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.max(4, lc.pct))}%`, backgroundColor: fill }}
                    />
                  </div>
                  <div className="text-[10px] text-ink-3 font-mono">{lc.remainingLabel}</div>
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Dotted-Line Live Audit Activities */}
      <div className="rounded-3xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-1">Recent Activities</h2>
            <span className="text-[11px] font-mono text-ink-3">Audit Trail</span>
          </div>
          <p className="text-[11px] text-ink-3 mt-0.5">
            Latest document confirmations, rule checks &amp; updates
          </p>
        </div>

        {recentActivities.length === 0 ? (
          <div className="py-6 text-center text-xs text-ink-3">
            No workspace activity recorded yet.
          </div>
        ) : (
          <div className="relative pl-5 space-y-3.5 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:border-l before:border-dashed before:border-line-strong">
            {recentActivities.slice(0, 5).map((act) => (
              <div key={act.id} className="relative flex items-start gap-2.5 text-xs">
                <span className="absolute -left-5 top-0.5 w-4 h-4 rounded-full bg-surface-1 border-2 border-[#165144] dark:border-[#41B784] flex items-center justify-center" />
                <div className="min-w-0">
                  <div className="text-ink-1 font-medium leading-snug">{act.text}</div>
                  <div className="text-[10px] text-ink-3 mt-0.5">{act.dateLabel}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Objectives / Shipment Pipeline + Dual Readiness Rings */}
      <div className="rounded-3xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-5">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-1.5">
              <Ship className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <span>Shipment Pipeline</span>
            </h2>
            <span className="text-sm font-bold font-mono text-ink-1 tabular-nums">
              {totalShipments}
            </span>
          </div>
          {/* Multi-segment stacked bar (Executive Objectives pattern) */}
          <div className="mt-3 h-2.5 w-full rounded-full bg-surface-2 overflow-hidden flex gap-0.5">
            {stages.map((st) => {
              const pct = (st.count / activeTotal) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={st.label}
                  style={{ width: `${pct}%`, backgroundColor: st.color }}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  title={`${st.label}: ${st.count}`}
                />
              );
            })}
          </div>
          <div className="mt-3 space-y-1.5 text-xs">
            {stages.map((st) => (
              <div key={st.label} className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-ink-2">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.color }}
                  />
                  <span>{st.label}</span>
                </span>
                <span className="font-mono font-semibold text-ink-1 tabular-nums">{st.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Brainie / Executive Dual Circular Readiness Rings */}
        <div className="pt-4 border-t border-line grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface-2/60 border border-line p-3 flex flex-col items-center text-center">
            <div className="relative w-20 h-20">
              <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-line"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke={compRingStroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={compDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-ink-1">
                {compliancePct}%
              </div>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-ink-1 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#41B784]" />
              <span>Clean Rate</span>
            </div>
          </div>

          <div className="rounded-2xl bg-surface-2/60 border border-line p-3 flex flex-col items-center text-center">
            <div className="relative w-20 h-20">
              <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-line"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke={lcRingStroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={lcDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-ink-1">
                {lcUtilPct}%
              </div>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-ink-1 flex items-center gap-1">
              <Landmark className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
              <span>LC Used</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-ink-3">Total LC Utilized</span>
            <span className="font-mono font-bold text-ink-1">
              {formatMoney(lcTotalUsed, lcCurrency)}
            </span>
          </div>
          <Link
            href="/bonds"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs py-2.5 px-4 transition-colors"
          >
            <span>Open BondIQ Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
