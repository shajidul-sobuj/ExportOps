'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDhakaDate } from '@/lib/format';

interface AlertItem {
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

function alertHref(a: AlertItem): string {
  if (a.shipment_id) return `/shipments/${a.shipment_id}`;
  if (a.lc_id) return `/bonds/lc/${a.lc_id}`;
  if (a.bond_entry_id) return `/bonds/entry/${a.bond_entry_id}`;
  return '/notifications';
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { alerts?: AlertItem[]; unread_count?: number };
      setAlerts(json.alerts ?? []);
      setUnread(Number(json.unread_count ?? 0));
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markOneRead(id: string) {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alert_id: id }),
    });
    await load();
  }

  async function markAllRead() {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    await load();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unread} unread)`}
        className="relative p-2 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-white/[0.04]"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-surface-1 border border-line-strong shadow-2xl z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-line flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-1">Notifications</span>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="text-ink-3 hover:text-ink-1"
              >
                View all
              </Link>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {alerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-3">No notifications yet.</div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 text-xs space-y-1 ${a.read_at ? 'opacity-70' : 'bg-white/[0.02]'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={alertHref(a)}
                      onClick={() => setOpen(false)}
                      className="text-ink-1 hover:text-emerald-300 leading-snug"
                    >
                      {a.message}
                    </Link>
                    {!a.read_at && (
                      <button
                        type="button"
                        onClick={() => void markOneRead(a.id)}
                        className="text-[10px] text-emerald-400 shrink-0 hover:underline"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-ink-3">
                    {a.due_date ? `Due ${formatDhakaDate(a.due_date)}` : formatDhakaDate(a.created_at)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
