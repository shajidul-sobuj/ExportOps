'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  FileWarning,
  Filter,
  Landmark,
  Scale,
  Ship,
  type LucideIcon,
} from 'lucide-react';
import { SeverityChip } from '@/components/domain/StatusChip';
import { formatDhakaDate } from '@/lib/format';

export interface NotificationRow {
  id: string;
  kind: string;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
  due_date: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
}

const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  lc_expiry: { label: 'LC expiry', icon: Landmark },
  latest_shipment: { label: 'Latest shipment', icon: Ship },
  bond_expiry: { label: 'Bond expiry', icon: Scale },
  bond_low: { label: 'Bond balance low', icon: Scale },
  doc_missing: { label: 'Missing document', icon: FileWarning },
  errors_open: { label: 'Open errors', icon: AlertOctagon },
};

function linkFor(a: NotificationRow): string {
  if (a.shipment_id) return `/shipments/${a.shipment_id}`;
  if (a.lc_id) return `/bonds/lc/${a.lc_id}`;
  if (a.bond_entry_id) return `/bonds/entry/${a.bond_entry_id}`;
  return '/dashboard';
}

export default function NotificationsClient({
  initialAlerts,
}: {
  initialAlerts: NotificationRow[];
}) {
  const router = useRouter();
  const [alerts, setAlerts] = useState(initialAlerts);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [kindFilter, setKindFilter] = useState('all');

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read_at).length, [alerts]);

  const filtered = useMemo(
    () =>
      alerts.filter((a) => {
        if (unreadOnly && a.read_at) return false;
        if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
        return true;
      }),
    [alerts, unreadOnly, kindFilter]
  );

  async function markRead(id: string) {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alert_id: id }),
    });
    const now = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read_at: now } : a)));
    router.refresh();
  }

  async function markAllRead() {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    const now = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => ({ ...a, read_at: a.read_at ?? now })));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold font-display text-ink-1">Notifications</h1>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-mono font-semibold">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              LC deadlines, bond expiries, missing documents, and open error alerts.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={() => void markAllRead()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] disabled:opacity-40 px-4 py-2 text-xs font-medium text-ink-1 transition-colors"
        >
          <CheckCheck className="w-4 h-4 text-emerald-400" />
          <span>Mark all read</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="rounded-xl bg-surface-1 border border-line p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-ink-3">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2 border border-line text-ink-2 cursor-pointer hover:text-ink-1">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="rounded border-line-strong bg-surface-1 text-emerald-500 focus:ring-emerald-500/50"
            />
            <span>Unread only</span>
          </label>

          <select
            aria-label="Filter notifications by kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg bg-surface-2 border border-line-strong px-3 py-1.5 text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            <option value="all">All alert types</option>
            <option value="lc_expiry">LC expiry</option>
            <option value="latest_shipment">Latest shipment</option>
            <option value="bond_expiry">Bond expiry</option>
            <option value="bond_low">Bond balance low</option>
            <option value="doc_missing">Missing document</option>
            <option value="errors_open">Open errors</option>
          </select>
        </div>
        <span className="text-ink-3 font-mono">
          Showing {filtered.length} of {alerts.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-ink-1">
            You&apos;re all caught up. No matching alerts.
          </p>
          <p className="text-xs text-ink-3 max-w-md mx-auto">
            Daily alerts run at 09:00 Asia/Dhaka for LC expiries, latest shipment dates, low bond balances, and open errors.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-1 border border-line divide-y divide-line overflow-hidden">
          {filtered.map((a) => {
            const meta = KIND_META[a.kind] ?? { label: a.kind, icon: CalendarClock };
            const KindIcon = meta.icon;
            const isErr = a.severity === 'error';
            return (
              <div
                key={a.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-white/[0.02] ${
                  a.read_at ? 'opacity-70' : 'bg-white/[0.015]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                      isErr
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    <KindIcon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <SeverityChip severity={a.severity} />
                      <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-medium">
                        {meta.label}
                      </span>
                      {a.due_date && (
                        <span className="inline-flex items-center gap-1 text-ink-3 font-mono">
                          <CalendarClock className="w-3 h-3" />
                          <span>Due {formatDhakaDate(a.due_date)}</span>
                        </span>
                      )}
                    </div>
                    <Link
                      href={linkFor(a)}
                      className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-1 hover:text-emerald-300 transition-colors"
                    >
                      <span>{a.message}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-ink-3 group-hover:text-emerald-400 shrink-0" />
                    </Link>
                  </div>
                </div>

                {!a.read_at && (
                  <button
                    type="button"
                    onClick={() => void markRead(a.id)}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink-1 shrink-0 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Mark read</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
