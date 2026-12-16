'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ChangeDirection = 'up' | 'down' | 'flat';

export interface OverviewKpiCard {
  id: string;
  label: string;
  value: string;
  /** Direction of the numeric move (arrow + wording). */
  direction: ChangeDirection;
  /**
   * Semantic quality of the change: `'good'` renders in green, `'bad'` in red, `'neutral'` in muted ink.
   * Always accompanied by an arrow icon and explicit text (never color alone).
   */
  sentiment: 'good' | 'bad' | 'neutral';
  /** Explicit human-readable change text, e.g. "Up 12% from last month". */
  changeText: string;
  /** Small trend line points (minimum 2 values). */
  sparkline: readonly number[];
}

export interface TrendPoint {
  label: string;
  value: number;
  formattedValue: string;
}

export interface CategoryBarItem {
  id: string;
  label: string;
  value: number;
  formattedValue: string;
  sharePct: number;
}

export interface RecentOrderItem {
  id: string;
  reference: string;
  /** Optional detail page for the order (e.g. /admin/invoices/[id]). */
  href?: string;
  customer: string;
  date: string;
  amount: string;
  status: string;
  statusTone?: 'good' | 'warn' | 'bad' | 'neutral';
}

export interface AdminOverviewDashboardProps {
  /** Optional heading rendered inside the dashboard header (omit if parent renders the page h1). */
  heading?: string;
  periodLabel: string;
  sampleNotice?: string;
  kpis: readonly OverviewKpiCard[];
  trendTitle?: string;
  trendSubtitle?: string;
  trendPoints: readonly TrendPoint[];
  categoryTitle?: string;
  categories: readonly CategoryBarItem[];
  recentTitle?: string;
  recentOrders: readonly RecentOrderItem[];
  viewAllLabel?: string;
  viewAllHref?: string;
  onViewAll?: () => void;
}

export function buildSparklinePath(
  values: readonly number[],
  width = 120,
  height = 32,
  pad = 3,
): { polyline: string; lastX: number; lastY: number } {
  if (values.length === 0) return { polyline: '', lastX: pad, lastY: height / 2 };
  const safe = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const coords = safe.map((v, i) => {
    const x = pad + (i / (safe.length - 1)) * innerW;
    const y = pad + innerH - ((v - min) / span) * innerH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });

  const last = coords[coords.length - 1];
  return {
    polyline: coords.map(([x, y]) => `${x},${y}`).join(' '),
    lastX: last[0],
    lastY: last[1],
  };
}

function sentimentColorClass(sentiment: 'good' | 'bad' | 'neutral'): string {
  if (sentiment === 'good') return 'text-[#165144] dark:text-[#41B784]';
  if (sentiment === 'bad') return 'text-[#B83232] dark:text-rose-300';
  return 'text-ink-3';
}

function statusPillClass(tone: RecentOrderItem['statusTone']): string {
  switch (tone) {
    case 'good':
      return 'bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] border-[#165144]/25 dark:border-[#41B784]/30';
    case 'warn':
      return 'bg-amber-500/10 text-amber-800 dark:text-[#EFC352] border-amber-600/25 dark:border-[#EFC352]/30';
    case 'bad':
      return 'bg-[#B83232]/10 dark:bg-[#DD5555]/15 text-[#B83232] dark:text-rose-300 border-[#B83232]/25 dark:border-[#DD5555]/30';
    default:
      return 'bg-surface-2 text-ink-2 border-line';
  }
}

export default function AdminOverviewDashboard({
  heading,
  periodLabel,
  sampleNotice,
  kpis,
  trendTitle = 'Sales trend',
  trendSubtitle,
  trendPoints,
  categoryTitle = 'Sales by category',
  categories,
  recentTitle = 'Recent orders',
  recentOrders,
  viewAllLabel = 'View all orders',
  viewAllHref,
  onViewAll,
}: AdminOverviewDashboardProps) {
  const chartDescId = useId();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Compute responsive SVG geometry for the full-width line chart
  const chartW = 920;
  const chartH = 240;
  const padL = 64;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const safePoints =
    trendPoints.length >= 2
      ? trendPoints
      : trendPoints.length === 1
        ? [trendPoints[0], trendPoints[0]]
        : [
            { label: 'Start', value: 0, formattedValue: '0' },
            { label: 'End', value: 0, formattedValue: '0' },
          ];

  const maxVal = Math.max(...safePoints.map((p) => p.value), 1);
  // Round ceiling to a clean tick increment
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const niceMax = Math.ceil(maxVal / (magnitude / 2)) * (magnitude / 2) || 1;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    ratio,
    value: Math.round(niceMax * ratio),
    y: padT + plotH - ratio * plotH,
  }));

  const chartCoords = safePoints.map((pt, idx) => {
    const x = padL + (idx / (safePoints.length - 1)) * plotW;
    const y = padT + plotH - (pt.value / niceMax) * plotH;
    return { ...pt, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePolyline = chartCoords.map((p) => `${p.x},${p.y}`).join(' ');
  const activePoint =
    hoveredIdx !== null && chartCoords[hoveredIdx]
      ? chartCoords[hoveredIdx]
      : chartCoords[chartCoords.length - 1];

  const peakPoint = chartCoords.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    chartCoords[0],
  );

  const maxCategoryVal = Math.max(...categories.map((c) => c.value), 1);
  const topFiveOrders = recentOrders.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Optional Dashboard Heading + Period Header */}
      {heading && (
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl font-bold font-display tracking-[-0.025em] text-ink-1">
              {heading}
            </h1>
            <span
              data-testid="dashboard-period"
              className="rounded-lg border border-line bg-surface-1 px-2.5 py-1 text-xs font-medium text-ink-2 tabular-nums"
            >
              {periodLabel}
            </span>
          </div>
          {sampleNotice && (
            <span className="text-xs text-ink-3">{sampleNotice}</span>
          )}
        </div>
      )}

      {/* 1. Four Number Cards in a Row */}
      <section aria-label="Key metrics">
        <div
          data-testid="overview-kpi-grid"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {kpis.map((card) => {
            const spark = buildSparklinePath(card.sparkline);
            const toneClass = sentimentColorClass(card.sentiment);
            const ChangeIcon =
              card.direction === 'up'
                ? ArrowUpRight
                : card.direction === 'down'
                  ? ArrowDownRight
                  : Minus;

            return (
              <article
                key={card.id}
                data-kpi-card={card.id}
                className="rounded-2xl border border-line bg-surface-1 p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <h2 className="text-xs font-semibold text-ink-3">{card.label}</h2>
                  <p className="text-2xl font-bold font-mono tabular-nums tracking-tight text-ink-1">
                    {card.value}
                  </p>
                </div>

                <div className="flex items-end justify-between gap-3 pt-1">
                  <p
                    data-kpi-change={card.sentiment}
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold leading-snug',
                      toneClass,
                    )}
                  >
                    <ChangeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{card.changeText}</span>
                  </p>

                  <svg
                    viewBox="0 0 120 32"
                    className={cn('w-20 h-7 shrink-0 overflow-visible', toneClass)}
                    aria-hidden="true"
                  >
                    {spark.polyline && (
                      <>
                        <polyline
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={spark.polyline}
                        />
                        <circle cx={spark.lastX} cy={spark.lastY} r="2.75" fill="currentColor" />
                      </>
                    )}
                  </svg>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 2. Full-Width Line Chart of the Trend */}
      <section
        aria-labelledby="overview-trend-heading"
        className="rounded-2xl border border-line bg-surface-1 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id="overview-trend-heading"
              className="text-sm sm:text-base font-semibold font-display text-ink-1"
            >
              {trendTitle}
            </h2>
            <p className="text-xs text-ink-3">
              {trendSubtitle ?? `${periodLabel} · Peak ${peakPoint.label}: ${peakPoint.formattedValue}`}
            </p>
          </div>
          <div
            aria-live="polite"
            className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-xs font-mono tabular-nums text-ink-1"
          >
            <span className="text-ink-3 mr-2">{activePoint.label}</span>
            <span className="font-semibold">{activePoint.formattedValue}</span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-labelledby={chartDescId}
            className="w-full min-w-[540px] h-auto text-[#165144] dark:text-[#41B784]"
          >
            <title id={chartDescId}>
              {`${trendTitle} from ${safePoints[0].label} (${safePoints[0].formattedValue}) to ${safePoints[safePoints.length - 1].label} (${safePoints[safePoints.length - 1].formattedValue}), peaking on ${peakPoint.label} at ${peakPoint.formattedValue}.`}
            </title>

            {/* Horizontal gridlines + Y-axis labels */}
            {yTicks.map((tick) => (
              <g key={tick.ratio}>
                <line
                  x1={padL}
                  y1={tick.y}
                  x2={chartW - padR}
                  y2={tick.y}
                  className="stroke-line"
                  strokeWidth="1"
                  strokeDasharray={tick.ratio === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 10}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-ink-3 text-[11px] font-mono tabular-nums"
                >
                  {tick.value.toLocaleString('en-US')}
                </text>
              </g>
            ))}

            {/* Trend line */}
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePolyline}
            />

            {/* Interactive data points + X-axis labels */}
            {chartCoords.map((pt, idx) => {
              const showXLabel =
                chartCoords.length <= 8 ||
                idx === 0 ||
                idx === chartCoords.length - 1 ||
                idx % 2 === 0;
              const isSelected = hoveredIdx === idx;
              return (
                <g key={`${pt.label}-${idx}`}>
                  {showXLabel && (
                    <text
                      x={pt.x}
                      y={chartH - 10}
                      textAnchor="middle"
                      className="fill-ink-3 text-[11px] font-mono tabular-nums"
                    >
                      {pt.label}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5 : 3.5}
                    fill="currentColor"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <title>{`${pt.label}: ${pt.formattedValue}`}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* 3. Bottom Two Columns: Horizontal Bars Left + Five Recent Orders Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Sales by category (horizontal bars) */}
        <section
          aria-labelledby="overview-categories-heading"
          className="rounded-2xl border border-line bg-surface-1 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="overview-categories-heading"
              className="text-sm sm:text-base font-semibold font-display text-ink-1"
            >
              {categoryTitle}
            </h2>
            <span className="text-xs text-ink-3 tabular-nums">{periodLabel}</span>
          </div>

          <ul data-testid="category-bars-list" className="space-y-4">
            {categories.map((cat) => {
              const widthPct = Math.max(
                cat.value > 0 ? 4 : 0,
                Math.min(100, Math.round((cat.value / maxCategoryVal) * 100)),
              );
              return (
                <li key={cat.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                    <span className="font-medium text-ink-1 truncate">{cat.label}</span>
                    <span className="font-mono tabular-nums text-ink-2 shrink-0">
                      {cat.formattedValue}{' '}
                      <span className="text-ink-3">({cat.sharePct}%)</span>
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-[#165144] dark:bg-[#41B784]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right: Five most recent orders + "View all orders" */}
        <section
          aria-labelledby="overview-recent-heading"
          className="rounded-2xl border border-line bg-surface-1 p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="overview-recent-heading"
                className="text-sm sm:text-base font-semibold font-display text-ink-1"
              >
                {recentTitle}
              </h2>
              {viewAllHref ? (
                <Link
                  href={viewAllHref}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
                >
                  <span>{viewAllLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ) : onViewAll ? (
                <button
                  type="button"
                  onClick={onViewAll}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
                >
                  <span>{viewAllLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {topFiveOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-3">
                No recent orders recorded in this period yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table
                  data-testid="recent-orders-table"
                  className="w-full text-left border-collapse text-xs sm:text-sm"
                >
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                      <th className="py-2 pr-3">Order</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {topFiveOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-surface-2/40 transition-colors">
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-ink-1">
                            {order.href ? (
                              <Link
                                href={order.href}
                                className="text-brand hover:underline underline-offset-4"
                              >
                                {order.reference}
                              </Link>
                            ) : (
                              order.reference
                            )}
                          </div>
                          <div className="text-[11px] text-ink-3 tabular-nums">{order.date}</div>
                        </td>
                        <td className="py-2.5 px-3 text-ink-2 truncate max-w-[160px]">
                          {order.customer}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize',
                              statusPillClass(order.statusTone),
                            )}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-ink-1 whitespace-nowrap">
                          {order.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
