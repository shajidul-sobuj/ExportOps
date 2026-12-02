'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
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
        <div>
          <h1 className="text-2xl font-bold text-ink-1">Notifications</h1>
          <p className="mt-1 text-sm text-ink-3">
            LC deadlines, bond expiries, missing documents, and open error alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void markAllRead()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1"
        >
          <CheckCheck className="w-4 h-4" />
          <span>Mark all read</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-2 text-ink-2 cursor-pointer">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          <span>Unread only</span>
        </label>

        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="rounded-lg bg-surface-1 border border-line-strong px-3 py-1.5 text-ink-1"
        >
          <option value="all">All kinds</option>
          <option value="lc_expiry">LC expiry</option>
          <option value="latest_shipment">Latest shipment</option>
          <option value="bond_expiry">Bond expiry</option>
          <option value="bond_low">Bond balance low</option>
          <option value="doc_missing">Missing document</option>
          <option value="errors_open">Open errors</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center space-y-2">
          <Bell className="w-7 h-7 text-ink-3 mx-auto" />
          <p className="text-sm text-ink-2">You&apos;re all caught up. No matching alerts.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-1 border border-line divide-y divide-line overflow-hidden">
          {filtered.map((a) => (
            <div
              key={a.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                a.read_at ? 'opacity-70' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded border uppercase font-mono ${
                      a.severity === 'error'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {a.severity}
                  </span>
                  <span className="text-ink-3 font-mono">{a.kind}</span>
                  {a.due_date && (
                    <span className="text-ink-3">Due {formatDhakaDate(a.due_date)}</span>
                  )}
                </div>
                <Link href={linkFor(a)} className="block text-sm text-ink-1 hover:text-emerald-300">
                  {a.message}
                </Link>
              </div>
              {!a.read_at && (
                <button
                  type="button"
                  onClick={() => void markRead(a.id)}
                  className="self-start sm:self-center rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-xs text-ink-2 hover:text-ink-1"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
