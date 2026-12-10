'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  CreditCard,
  FileCheck2,
  FileWarning,
  Info,
  Landmark,
  Radio,
  Scale,
  Settings,
  ShieldCheck,
  Ship,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { formatDhakaDate } from '@/lib/format';
import { useRealtime, type LiveAlertItem } from '@/components/workspace/RealtimeProvider';

function alertHref(a: LiveAlertItem): string {
  if (a.href) return a.href;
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
    case 'shipment_created':
    case 'shipment_updated':
      return Ship;
    case 'bond_expiry':
    case 'bond_low':
      return Scale;
    case 'doc_missing':
    case 'document_failed':
      return FileWarning;
    case 'document_confirmed':
      return FileCheck2;
    case 'errors_open':
    case 'discrepancy_found':
      return AlertOctagon;
    case 'billing_update':
    case 'plan_updated':
      return CreditCard;
    case 'team_update':
      return Users;
    case 'platform_event':
      return ShieldCheck;
    default:
      return CalendarClock;
  }
}

export default function NotificationBell({
  hideSettingsLink = false,
}: {
  hideSettingsLink?: boolean;
} = {}) {
  const {
    alerts,
    unreadCount,
    status,
    browserAlertsSupported,
    browserAlertsEnabled,
    enableBrowserAlerts,
    disableBrowserAlerts,
    markRead,
    markAllRead,
  } = useRealtime();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const statusLabel =
    status === 'live'
      ? 'Live'
      : status === 'demo'
        ? 'Demo'
        : status === 'polling'
          ? 'Auto-sync'
          : 'Connecting';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Notifications (${unreadCount} unread, ${statusLabel})`}
        className={`relative p-2 rounded-lg transition-colors ${
          open
            ? 'bg-surface-2 text-ink-1'
            : 'text-ink-3 hover:text-ink-1 hover:bg-surface-2'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DD5555] text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : status === 'live' ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#41B784]"
          />
        ) : null}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-surface-1 border border-line-strong shadow-xl z-50 overflow-hidden animate-fade-in">
          <div className="px-4 py-3 border-b border-line bg-surface-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-1 flex items-center gap-2">
              <span>Notifications</span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase ${
                  status === 'live'
                    ? 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'bg-surface-2 text-ink-3'
                }`}
              >
                <Radio className="w-2.5 h-2.5" />
                <span>{statusLabel}</span>
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#DD5555]/15 text-[#b83232] dark:text-rose-300 font-mono text-[10px] font-semibold">
                  {unreadCount} new
                </span>
              )}
            </span>
            <div className="flex items-center gap-2.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 text-[#165144] dark:text-[#41B784] hover:underline font-medium"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all</span>
                </button>
              )}
              {!hideSettingsLink && (
                <Link
                  href="/settings"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3 hover:text-ink-1"
                >
                  <Settings className="w-3 h-3" />
                  <span>Settings</span>
                </Link>
              )}
            </div>
          </div>

          {browserAlertsSupported && (
            <div className="px-4 py-2 border-b border-line bg-surface-2/50 flex items-center justify-between text-[11px]">
              <span className="text-ink-3">Desktop browser alerts</span>
              <button
                type="button"
                onClick={() => {
                  if (browserAlertsEnabled) {
                    disableBrowserAlerts();
                  } else {
                    void enableBrowserAlerts();
                  }
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold border transition-colors ${
                  browserAlertsEnabled
                    ? 'border-[#41B784]/40 bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'border-line-strong bg-surface-1 text-ink-2 hover:text-ink-1'
                }`}
              >
                {browserAlertsEnabled ? (
                  <>
                    <BellRing className="w-3 h-3" />
                    <span>On</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-3 h-3" />
                    <span>Enable</span>
                  </>
                )}
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {alerts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink-3 mx-auto">
                  <Bell className="w-4 h-4" />
                </div>
                <p className="text-xs text-ink-3">
                  You&apos;re all caught up. Live alerts will appear here automatically.
                </p>
              </div>
            ) : (
              alerts.map((a) => {
                const Icon = kindIcon(a.kind);
                const isErr = a.severity === 'error';
                const isInfo = a.severity === 'info';
                return (
                  <div
                    key={a.id}
                    className={`p-3.5 text-xs flex items-start gap-3 transition-colors ${
                      a.read_at
                        ? 'bg-surface-1 opacity-75 hover:bg-surface-2/60'
                        : 'bg-[#D2E3AA]/35 dark:bg-[#165144]/30 hover:bg-[#D2E3AA]/50 dark:hover:bg-[#165144]/40'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        isErr
                          ? 'bg-[#DD5555]/15 border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5]'
                          : 'bg-[#165144]/12 border-[#165144]/25 text-[#165144] dark:text-[#41B784]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={alertHref(a)}
                        onClick={() => setOpen(false)}
                        className="block font-medium text-ink-1 hover:text-[#165144] dark:hover:text-[#41B784] leading-snug"
                      >
                        {a.message}
                      </Link>
                      <div className="flex items-center gap-2 text-[11px] text-ink-3">
                        <span className="inline-flex items-center gap-1">
                          {isErr ? (
                            <AlertOctagon className="w-3 h-3 text-[#b83232] dark:text-[#FCA5A5]" />
                          ) : isInfo ? (
                            <Info className="w-3 h-3 text-[#165144] dark:text-[#41B784]" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 text-amber-800 dark:text-[#EFC352]" />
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
                    {!a.read_at && !a.href && (
                      <button
                        type="button"
                        onClick={() => void markRead(a.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className="p-1 rounded-md text-[#165144] dark:text-[#41B784] hover:bg-surface-1 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div className="px-4 py-2.5 border-t border-line bg-surface-2/60 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
            >
              View all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
