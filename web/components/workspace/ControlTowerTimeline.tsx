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
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold font-display text-ink-1 tracking-tight">
            {companyName} — Live Compliance Schedule
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-ink-3">
            {rows.length} active shipment, LC &amp; bond milestones tracked in real time ·{' '}
            {openFindingsCount} open discrepancy finding{openFindingsCount === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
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
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[820px]">
            {/* Explicit non-overlapping 8-track grid: 220px label + 7 equal date tracks */}
            <div className="grid grid-cols-[220px_repeat(7,minmax(84px,1fr))] items-center gap-2 pb-3 border-b border-line text-[11px]">
              <div className="font-semibold text-ink-3 uppercase tracking-wider pl-1">
                Shipments &amp; LCs
              </div>
              {SLOTS.map((slot) => (
                <div key={slot.label} className="text-center">
                  <span
                    className={`inline-block px-2.5 py-1 rounded-lg font-mono font-semibold ${
                      slot.isToday ? 'bg-[#165144] text-white shadow-sm' : 'text-ink-3'
                    }`}
                  >
                    {slot.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="divide-y divide-line/60">
              {rows.slice(0, 6).map((row) => {
                const badge = kindBadge(row.kind);
                const Icon = badge.icon;
                const slotIdx = slotIndexFor(row.daysLeft);
                // Place a clean 2-slot wide pill without colliding with neighbor cells
                const pillStart = slotIdx === 6 ? 5 : slotIdx;
                const pillEnd = pillStart + 1;

                return (
                  <div
                    key={`${row.kind}-${row.id}`}
                    className="grid grid-cols-[220px_repeat(7,minmax(84px,1fr))] items-center gap-2 py-2.5 hover:bg-surface-2/40 rounded-xl transition-colors"
                  >
                    <Link
                      href={row.href}
                      className="flex items-center gap-2.5 min-w-0 pl-1 pr-2 group"
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${badge.cls}`}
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

                    {SLOTS.map((slot, idx) => {
                      if (idx === pillStart) {
                        return (
                          <div key={slot.label} className="col-span-2 px-0.5">
                            <Link
                              href={row.href}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold transition-all ${pillClasses(
                                row.tone
                              )}`}
                            >
                              <span className="truncate">{row.statusLabel}</span>
                              <span className="px-1.5 py-0.5 rounded-full bg-white/95 text-[#212121] text-[10px] font-mono shrink-0 whitespace-nowrap">
                                {row.pillDetail}
                              </span>
                            </Link>
                          </div>
                        );
                      }
                      if (idx === pillEnd) {
                        return null;
                      }
                      return (
                        <div
                          key={slot.label}
                          aria-hidden="true"
                          className={`h-9 rounded-xl border ${
                            slot.isToday
                              ? 'bg-[#165144]/[0.06] dark:bg-[#41B784]/[0.08] border-dashed border-[#165144]/30 dark:border-[#41B784]/30'
                              : 'bg-surface-2/60 border-line/50 opacity-55'
                          }`}
                        />
                      );
                    })}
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
            <span>Bank-Ready</span>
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
