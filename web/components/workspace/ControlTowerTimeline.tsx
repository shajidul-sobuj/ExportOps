import React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Scale,
  Ship,
} from 'lucide-react';
import { formatDhakaDate } from '@/lib/format';

export interface TimelineRowItem {
  id: string;
  label: string;
  subtitle: string;
  kind: 'shipment' | 'lc' | 'bond';
  href: string;
  daysLeft: number | null;
  statusLabel: string;
  pillDetail: string;
  tone: 'ok' | 'warn' | 'err' | 'forest';
}

const SLOTS = [
  { label: 'Overdue', min: -9999, max: -1 },
  { label: 'Today', min: 0, max: 0, isToday: true },
  { label: '+1–3d', min: 1, max: 3 },
  { label: '+4–7d', min: 4, max: 7 },
  { label: '+8–14d', min: 8, max: 14 },
  { label: '+15–30d', min: 15, max: 30 },
  { label: '30d+', min: 31, max: 99999 },
];

function slotIndexFor(daysLeft: number | null): number {
  if (daysLeft === null) return 6;
  const idx = SLOTS.findIndex((s) => daysLeft >= s.min && daysLeft <= s.max);
  return idx >= 0 ? idx : 6;
}

function pillClasses(tone: TimelineRowItem['tone']): string {
  switch (tone) {
    case 'ok':
      return 'bg-[#41B784] text-white shadow-sm hover:brightness-105';
    case 'err':
      return 'bg-[#DD5555] text-white shadow-sm hover:brightness-105';
    case 'warn':
      return 'bg-[#EFC352] text-[#212121] shadow-sm hover:brightness-105';
    default:
      return 'bg-[#165144] text-white shadow-sm hover:bg-[#103d33]';
  }
}

function kindBadge(kind: TimelineRowItem['kind']) {
  if (kind === 'lc') {
    return {
      icon: Landmark,
      cls: 'bg-[#D2E3AA]/60 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]',
    };
  }
  if (kind === 'bond') {
    return {
      icon: Scale,
      cls: 'bg-amber-500/15 text-amber-800 dark:text-[#EFC352]',
    };
  }
  return {
    icon: Ship,
    cls: 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]',
  };
}

export default function ControlTowerTimeline({
  companyName,
  rows,
  setupDone,
  setupTotal,
  todayLabel,
  openFindingsCount,
}: {
  companyName: string;
  rows: TimelineRowItem[];
  setupDone: number;
  setupTotal: number;
  todayLabel: string;
  openFindingsCount: number;
}) {
  return (
    <section className="rounded-3xl bg-surface-1 border border-line p-5 sm:p-6 space-y-5">
      {/* Header matching OrchestrateIQ executive card */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-ink-1 tracking-tight">
            {companyName} — Live Compliance Schedule
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-ink-3">
            {rows.length} active shipments, LCs &amp; bond deadlines tracked in real time ·{' '}
            {openFindingsCount} open discrepancy finding{openFindingsCount === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D2E3AA]/55 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              Setup {setupDone === setupTotal ? 'complete' : `${setupDone} of ${setupTotal}`}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-2 border border-line text-ink-2 font-mono">
            <CalendarClock className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
            <span>{todayLabel}</span>
          </span>
          <Link
            href="/shipments"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-2 hover:bg-surface-1 border border-line text-ink-1 font-medium transition-colors"
          >
            <span>All Shipments</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface-2/40 p-8 text-center text-xs text-ink-3">
          No upcoming shipment or LC deadlines scheduled yet. Create a shipment or upload an LC to
          populate your live compliance schedule.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-2 px-2">
          <div className="min-w-[760px]">
            {/* Timeline axis header */}
            <div className="grid grid-cols-12 items-center gap-2 pb-3 border-b border-line text-[11px]">
              <div className="col-span-4 font-semibold text-ink-3 uppercase tracking-wider pl-1">
                Active Shipments &amp; LCs
              </div>
              <div className="col-span-8 grid grid-cols-7 gap-1.5 text-center">
                {SLOTS.map((slot) => (
                  <div key={slot.label} className="flex justify-center">
                    <span
                      className={`px-2 py-1 rounded-lg font-mono font-semibold ${
                        slot.isToday
                          ? 'bg-[#165144] text-white shadow-sm'
                          : 'text-ink-3'
                      }`}
                    >
                      {slot.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rows with vertical Today dashed indicator */}
            <div className="relative divide-y divide-line/60">
              {/* Vertical dashed Today guide line aligned with slot index 1 (second of 7 cols inside col-span-8) */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute top-0 bottom-0 border-l-2 border-dashed border-[#165144]/40 dark:border-[#41B784]/40"
                style={{ left: 'calc(33.333% + (66.666% / 7) * 1.5)' }}
              />

              {rows.slice(0, 6).map((row) => {
                const badge = kindBadge(row.kind);
                const Icon = badge.icon;
                const slotIdx = slotIndexFor(row.daysLeft);
                return (
                  <div
                    key={`${row.kind}-${row.id}`}
                    className="grid grid-cols-12 items-center gap-2 py-3 hover:bg-surface-2/40 rounded-xl transition-colors"
                  >
                    <Link
                      href={row.href}
                      className="col-span-4 flex items-center gap-3 min-w-0 pl-1 pr-2 group"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${badge.cls}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold font-mono text-ink-1 group-hover:text-[#165144] dark:group-hover:text-[#41B784] truncate">
                          {row.label}
                        </div>
                        <div className="text-[11px] text-ink-3 truncate">{row.subtitle}</div>
                      </div>
                    </Link>

                    <div className="col-span-8 grid grid-cols-7 gap-1.5 items-center relative">
                      {SLOTS.map((slot, idx) => {
                        if (idx === slotIdx) {
                          return (
                            <div
                              key={slot.label}
                              className="col-span-2 z-10"
                              style={{
                                gridColumn: `${Math.min(idx + 1, 6)} / span 2`,
                              }}
                            >
                              <Link
                                href={row.href}
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold transition-all ${pillClasses(
                                  row.tone
                                )}`}
                              >
                                <span className="truncate">{row.statusLabel}</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-white/90 text-[#212121] text-[10px] font-mono shrink-0">
                                  {row.pillDetail}
                                </span>
                              </Link>
                            </div>
                          );
                        }
                        if (idx === slotIdx + 1 && slotIdx < 6) {
                          return null;
                        }
                        if (slotIdx === 6 && idx === 5) {
                          return null;
                        }
                        return (
                          <div
                            key={slot.label}
                            className="h-9 rounded-xl bg-surface-2/70 border border-line/50 opacity-50"
                            aria-hidden="true"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-ink-3">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#41B784]" />
            <span>Bank-Ready / Healthy</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EFC352]" />
            <span>Needs Review / Warning</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DD5555]" />
            <span>Open Errors / Overdue</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#165144]" />
            <span>LC / Bond Deadline</span>
          </span>
        </div>
        <span>Times in Asia/Dhaka ({formatDhakaDate(new Date().toISOString())})</span>
      </div>
    </section>
  );
}
