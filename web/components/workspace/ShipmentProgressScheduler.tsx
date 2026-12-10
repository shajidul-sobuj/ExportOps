'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  PackagePlus,
  ScanText,
} from 'lucide-react';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import { formatDhakaDate } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

export interface ScheduledShipmentRow {
  id: string;
  reference: string;
  buyerName: string | null;
  status: ShipmentStatus;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  plannedShipDate: string | null;
  daysLeft: number | null;
  completedSteps: string[];
  remainingSteps: string[];
  openErrors: number;
  progressPercent: number;
}

export default function ShipmentProgressScheduler({
  shipments,
}: {
  shipments: ScheduledShipmentRow[];
}) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'ready'>('all');

  const filtered = useMemo(() => {
    if (filter === 'pending') return shipments.filter((s) => s.remainingSteps.length > 0);
    if (filter === 'ready') return shipments.filter((s) => s.remainingSteps.length === 0);
    return shipments;
  }, [shipments, filter]);

  return (
    <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 border border-[#165144]/20 flex items-center justify-center text-[#165144] dark:text-[#D2E3AA] shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold font-display text-ink-1">
              Shipment OCR Tracker &amp; Scheduler
            </h2>
            <p className="text-xs text-ink-3 mt-0.5">
              Live progress for every scanned shipment —{' '}
              <span className="font-bengali text-ink-2">কি কি হয়েছে</span> (Completed) vs{' '}
              <span className="font-bengali text-ink-2">কি বাকি আছে</span> (Remaining) &amp; Excel
              Compliance Sheets.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl bg-surface-2 p-0.5 border border-line text-xs">
            {(
              [
                { id: 'all', label: `All (${shipments.length})` },
                {
                  id: 'pending',
                  label: `Action Needed (${shipments.filter((s) => s.remainingSteps.length > 0).length})`,
                },
                {
                  id: 'ready',
                  label: `Ready (${shipments.filter((s) => s.remainingSteps.length === 0).length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  filter === opt.id
                    ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612]'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Link
            href="/shipments/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] text-xs font-semibold transition-colors"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>New + OCR Scan</span>
          </Link>
        </div>
      </div>

      {/* Rows */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-3">
          No shipments in this filter view.
        </div>
      ) : (
        <div className="divide-y divide-line">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="p-4 sm:px-5 hover:bg-surface-2/40 transition-colors grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
            >
              {/* Shipment Identity & Schedule */}
              <div className="lg:col-span-3 space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href={`/shipments/${s.id}`}
                    className="font-mono font-bold text-sm text-ink-1 hover:text-[#165144] dark:hover:text-[#41B784] truncate"
                  >
                    {s.reference}
                  </Link>
                  <ShipmentStatusChip status={s.status} />
                </div>
                <div className="text-xs text-ink-2 truncate font-bengali">
                  {s.buyerName || 'Buyer pending OCR'}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                  <span className="truncate">
                    {s.portOfLoading || 'Chattogram'} → {s.portOfDischarge || 'TBD'}
                  </span>
                  <span>·</span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      s.daysLeft !== null && s.daysLeft <= 5
                        ? 'text-[#b83232] dark:text-[#FCA5A5]'
                        : s.daysLeft !== null && s.daysLeft <= 10
                          ? 'text-amber-800 dark:text-[#EFC352]'
                          : 'text-ink-2'
                    }`}
                  >
                    {s.plannedShipDate ? formatDhakaDate(s.plannedShipDate) : 'Date TBD'}
                    {s.daysLeft !== null ? ` (${s.daysLeft >= 0 ? `${s.daysLeft}d` : 'Overdue'})` : ''}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="pt-1 flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        s.openErrors > 0
                          ? 'bg-[#DD5555]'
                          : s.progressPercent >= 100
                            ? 'bg-[#41B784]'
                            : 'bg-[#165144] dark:bg-[#41B784]'
                      }`}
                      style={{ width: `${Math.max(8, Math.min(100, s.progressPercent))}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-ink-2">
                    {s.progressPercent}%
                  </span>
                </div>
              </div>

              {/* Completed (কি কি হয়েছে) */}
              <div className="lg:col-span-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                  Done · <span className="font-bengali">কি হয়েছে</span> ({s.completedSteps.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {s.completedSteps.map((step) => (
                    <span
                      key={step}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#41B784]/12 border border-[#41B784]/25 text-[11px] font-medium text-[#165144] dark:text-[#D2E3AA]"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#41B784] shrink-0" />
                      {step}
                    </span>
                  ))}
                </div>
              </div>

              {/* Remaining (কি বাকি আছে) */}
              <div className="lg:col-span-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#EFC352]">
                  Remaining · <span className="font-bengali">কি বাকি আছে</span> (
                  {s.remainingSteps.length})
                </div>
                {s.remainingSteps.length === 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#165144] dark:text-[#41B784]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    All checks complete — Ready for Bank Pack
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {s.remainingSteps.map((step) => {
                      const isErr = step.toLowerCase().includes('error');
                      return (
                        <span
                          key={step}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                            isErr
                              ? 'bg-[#DD5555]/12 border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5]'
                              : 'bg-[#EFC352]/18 border-[#EFC352]/40 text-amber-900 dark:text-[#EFC352]'
                          }`}
                        >
                          {isErr ? (
                            <AlertOctagon className="w-3 h-3 shrink-0" />
                          ) : (
                            <Clock className="w-3 h-3 shrink-0" />
                          )}
                          {step}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="lg:col-span-2 flex flex-wrap lg:flex-col items-stretch gap-1.5">
                <Link
                  href={`/shipments/${s.id}?tab=sheet`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D2E3AA]/45 hover:bg-[#D2E3AA]/75 dark:bg-[#41B784]/15 dark:hover:bg-[#41B784]/25 border border-[#165144]/20 dark:border-[#41B784]/30 text-[#165144] dark:text-[#D2E3AA] text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel Sheet</span>
                </Link>
                <Link
                  href={`/shipments/${s.id}?focus=upload`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-1 transition-colors"
                >
                  <ScanText className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                  <span>Scan / Open</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
