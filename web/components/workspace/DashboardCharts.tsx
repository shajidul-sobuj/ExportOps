'use client';

import React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  const cleanCount = Math.max(0, totalShipments - errorShipmentCount);
  const compliancePct =
    totalShipments === 0 ? 100 : Math.round((cleanCount / totalShipments) * 100);

  const lcUtilPct =
    lcTotalLimit > 0 ? Math.min(100, Math.round((lcTotalUsed / lcTotalLimit) * 100)) : 0;
  const lcOver = lcTotalLimit > 0 && lcTotalUsed > lcTotalLimit;

  const lcRingStroke = lcOver ? '#DD5555' : lcUtilPct >= 85 ? '#EFC352' : '#41B784';
  const compRingStroke =
    compliancePct >= 85 ? '#41B784' : compliancePct >= 60 ? '#EFC352' : '#DD5555';

  const stageData = [
    { name: 'Draft', count: draftCount, color: '#94A3B8' },
    { name: 'Active', count: inProgressCount, color: '#EFC352' },
    { name: 'Ready', count: readyCount, color: '#41B784' },
    { name: 'Shipped', count: shippedCount, color: '#165144' },
  ];

  const cleanPieData = [
    { name: 'Clear', value: compliancePct, color: compRingStroke },
    { name: 'Flagged', value: Math.max(0, 100 - compliancePct), color: 'rgba(148,163,184,0.22)' },
  ];

  const lcPieData = [
    { name: 'Used', value: lcUtilPct, color: lcRingStroke },
    { name: 'Remaining', value: Math.max(0, 100 - lcUtilPct), color: 'rgba(148,163,184,0.22)' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* 1. LC Utilization & Headroom Bars */}
      <div className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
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

        <div className="flex-1 space-y-4">
          {/* Portfolio Summary Mini-Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-surface-2/70 border border-line p-2.5">
              <div className="text-[11px] text-ink-3">Total LC Limit</div>
              <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-ink-1">
                {formatMoney(lcTotalLimit, lcCurrency)}
              </div>
            </div>
            <div className="rounded-xl bg-surface-2/70 border border-line p-2.5">
              <div className="text-[11px] text-ink-3">Utilized</div>
              <div
                className={`mt-0.5 font-mono tabular-nums text-xs font-bold ${
                  lcOver ? 'text-[#b83232] dark:text-[#FCA5A5]' : 'text-[#165144] dark:text-[#41B784]'
                }`}
              >
                {formatMoney(lcTotalUsed, lcCurrency)}
              </div>
            </div>
          </div>

          {lcTopBars.length === 0 ? (
            <div className="py-4 text-center text-xs text-ink-3">
              No open LCs yet. Confirm an LC PDF to track balances automatically.
            </div>
          ) : (
            <div className="space-y-3">
              {lcTopBars.slice(0, 4).map((lc) => {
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
                    <div className="h-2 w-full rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(4, lc.pct))}%`,
                          backgroundColor: fill,
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-ink-3 font-mono tabular-nums">{lc.remainingLabel}</div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
          <span className="text-ink-3">Total LC Utilized</span>
          <span className="font-mono tabular-nums font-bold text-ink-1">
            {formatMoney(lcTotalUsed, lcCurrency)}
          </span>
        </div>
      </div>

      {/* 2. Dotted-Line Live Audit Activities */}
      <div className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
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

        <Link
          href="/bonds"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs py-2.5 px-4 transition-colors"
        >
          <span>Open BondIQ Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3. Recharts Shipment Pipeline Bar Chart + Interactive Dual Donut Rings */}
      <div className="rounded-2xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-1.5">
              <Ship className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <span>Shipment Pipeline</span>
            </h2>
            <span className="text-sm font-bold font-mono text-ink-1 tabular-nums">
              {totalShipments} total
            </span>
          </div>

          {/* Interactive Recharts Vertical Bar Chart */}
          <div className="mt-3 h-[145px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageData} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.18)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--text-3)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: 'var(--text-3)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(65, 183, 132, 0.08)' }}
                  contentStyle={{
                    backgroundColor: 'var(--surface-1)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'var(--text-1)',
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={36}
                  isAnimationActive={false}
                >
                  {stageData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive Recharts Dual Donut Rings */}
        <div className="pt-3 border-t border-line grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface-2/60 border border-line p-3 flex flex-col items-center text-center">
            <div className="relative w-20 h-20">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={cleanPieData}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={27}
                    outerRadius={36}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {cleanPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-ink-1 pointer-events-none">
                {compliancePct}%
              </div>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-ink-1 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#41B784]" />
              <span>Clean Rate</span>
            </div>
          </div>

          <div className="rounded-2xl bg-surface-2/60 border border-line p-3 flex flex-col items-center text-center">
            <div className="relative w-20 h-20">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={lcPieData}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={27}
                    outerRadius={36}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {lcPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-ink-1 pointer-events-none">
                {lcUtilPct}%
              </div>
            </div>
            <div className="mt-1 text-[11px] font-semibold text-ink-1 flex items-center gap-1">
              <Landmark className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
              <span>LC Used</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
