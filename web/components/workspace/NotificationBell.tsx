'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  FileWarning,
  Landmark,
  Scale,
  Ship,
  type LucideIcon,
} from 'lucide-react';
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

function kindIcon(kind: string): LucideIcon {
  switch (kind) {
    case 'lc_expiry':
      return Landmark;
    case 'latest_shipment':
      return Ship;
    case 'bond_expiry':
    case 'bond_low':
      return Scale;
    case 'doc_missing':
      return FileWarning;
    case 'errors_open':
      return AlertOctagon;
    default:
      return CalendarClock;
  }
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [unread, setUnread] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Notifications (${unread} unread)`}
        className={`relative p-2 rounded-lg transition-colors ${
          open
            ? 'bg-white/[0.08] text-ink-1'
            : 'text-ink-3 hover:text-ink-1 hover:bg-white/[0.05]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.6)]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-surface-1 border border-line-strong shadow-2xl z-50 overflow-hidden animate-fade-in">
          <div className="px-4 py-3 border-b border-line bg-surface-2/60 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-1 flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-emerald-400" />
              <span>Notifications</span>
              {unread > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-mono text-[10px]">
                  {unread} new
                </span>
              )}
            </span>
            <div className="flex items-center gap-2.5">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all</span>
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
              <div className="p-8 text-center space-y-2">
                <div className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink-3 mx-auto">
                  <Bell className="w-4 h-4" />
                </div>
                <p className="text-xs text-ink-3">You&apos;re all caught up. No alerts right now.</p>
              </div>
            ) : (
              alerts.map((a) => {
                const Icon = kindIcon(a.kind);
                const isErr = a.severity === 'error';
                return (
                  <div
                    key={a.id}
                    className={`p-3.5 text-xs flex items-start gap-3 transition-colors hover:bg-white/[0.02] ${
                      a.read_at ? 'opacity-65' : 'bg-white/[0.015]'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        isErr
                          ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={alertHref(a)}
                        onClick={() => setOpen(false)}
                        className="block text-ink-1 hover:text-emerald-300 leading-snug"
                      >
                        {a.message}
                      </Link>
                      <div className="flex items-center gap-2 text-[11px] text-ink-3">
                        <span className="inline-flex items-center gap-1">
                          {isErr ? (
                            <AlertOctagon className="w-3 h-3 text-rose-400" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 text-amber-400" />
                          )}
                          <span className="capitalize">{a.severity}</span>
                        </span>
                        <span>&middot;</span>
                        <span>
                          {a.due_date
                            ? `Due ${formatDhakaDate(a.due_date)}`
                            : formatDhakaDate(a.created_at)}
                        </span>
                      </div>
                    </div>
                    {!a.read_at && (
                      <button
                        type="button"
                        onClick={() => void markOneRead(a.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className="p-1 rounded-md text-emerald-400 hover:bg-emerald-500/15 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
