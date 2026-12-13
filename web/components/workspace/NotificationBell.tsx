'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  CircleDot,
  CreditCard,
  FileCheck2,
  FileSearch2,
  FileWarning,
  Info,
  Landmark,
  Radio,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
  Ship,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  formatDhakaDate,
  formatDhakaDateTime,
  formatRelativeDhakaTime,
} from '@/lib/format';
import { useRealtime, type LiveAlertItem } from '@/components/workspace/RealtimeProvider';

type BellTab = 'all' | 'unread' | 'critical';

function alertDestination(a: LiveAlertItem): { href: string; cta: string } {
  if (a.href) {
    if (a.href.includes('tab=billing')) return { href: a.href, cta: 'Review billing' };
    if (a.href.includes('tab=operations')) return { href: a.href, cta: 'Inspect OCR' };
    if (a.href.includes('tab=audit')) return { href: a.href, cta: 'View audit' };
    return { href: a.href, cta: 'Open' };
  }
  if (a.document_id) return { href: `/documents/${a.document_id}/review`, cta: 'Review doc' };
  if (a.shipment_id) return { href: `/shipments/${a.shipment_id}`, cta: 'Open shipment' };
  if (a.lc_id) return { href: `/bonds/lc/${a.lc_id}`, cta: 'View LC' };
  if (a.bond_entry_id) return { href: `/bonds/entry/${a.bond_entry_id}`, cta: 'View bond' };
  if (a.kind === 'billing_update' || a.kind === 'plan_updated' || a.kind === 'team_update') {
    return { href: '/settings', cta: 'Open settings' };
  }
  return { href: '/notifications', cta: 'Details' };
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
    case 'document_ready':
      return FileSearch2;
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
    refreshing,
    browserAlertsSupported,
    browserAlertsEnabled,
    enableBrowserAlerts,
    disableBrowserAlerts,
    refreshNotifications,
    markRead,
    markUnread,
    markAllRead,
  } = useRealtime();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BellTab>('all');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Refresh relative timestamps every minute while popover is open
  useEffect(() => {
    if (!open) return;
    setNowTick(Date.now());
    const timer = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [open]);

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

  const criticalCount = useMemo(
    () => alerts.filter((a) => a.severity === 'error' || a.severity === 'warning').length,
    [alerts]
  );

  const visibleAlerts = useMemo(() => {
    if (tab === 'unread') return alerts.filter((a) => !a.read_at);
    if (tab === 'critical') {
      return alerts.filter((a) => a.severity === 'error' || a.severity === 'warning');
    }
    return alerts;
  }, [alerts, tab]);

  const statusLabel =
    status === 'live'
      ? 'Live'
      : status === 'demo'
        ? 'Demo'
        : status === 'polling'
          ? 'Auto-sync'
          : 'Connecting';

  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void refreshNotifications();
        }}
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
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DD5555] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : status === 'live' ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#41B784]"
          />
        ) : null}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[340px] sm:w-[420px] rounded-2xl bg-surface-1 border border-line-strong shadow-xl z-50 overflow-hidden animate-fade-in">
          {/* Header */}
          <div className="px-4 py-3 border-b border-line bg-surface-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-1 flex items-center gap-2 min-w-0">
              <span>Notifications</span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase ${
                  status === 'live'
                    ? 'bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'bg-surface-2 text-ink-3'
                }`}
              >
                <Radio className="w-2.5 h-2.5" />
                <span>{statusLabel}</span>
              </span>
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void refreshNotifications()}
                disabled={refreshing}
                title="Refresh notifications"
                aria-label="Refresh notifications"
                className="p-1 rounded-md text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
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
                  title="Alert settings"
                  aria-label="Alert settings"
                  className="p-1 rounded-md text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Quick filter tabs */}
          <div className="px-3 py-2 border-b border-line bg-surface-2/50 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-surface-1 border border-line p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: 'All', count: alerts.length },
                  { id: 'unread', label: 'Unread', count: unreadCount },
                  { id: 'critical', label: 'Priority', count: criticalCount },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1 ${
                      active
                        ? 'bg-[#165144] dark:bg-[#41B784] text-white dark:text-[#0B1612]'
                        : 'text-ink-2 hover:text-ink-1'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums text-[10px] opacity-85">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {browserAlertsSupported && (
              <button
                type="button"
                onClick={() => {
                  if (browserAlertsEnabled) {
                    disableBrowserAlerts();
                  } else {
                    void enableBrowserAlerts();
                  }
                }}
                title={browserAlertsEnabled ? 'Pause desktop alerts' : 'Enable desktop alerts'}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  browserAlertsEnabled
                    ? 'border-[#165144]/30 dark:border-[#41B784]/40 bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'border-line-strong bg-surface-1 text-ink-3 hover:text-ink-1'
                }`}
              >
                {browserAlertsEnabled ? (
                  <>
                    <BellRing className="w-3 h-3" />
                    <span>Desktop On</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-3 h-3" />
                    <span>Desktop</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Alert stream */}
          <div className="max-h-[24rem] overflow-y-auto divide-y divide-line">
            {visibleAlerts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink-3 mx-auto">
                  <Bell className="w-4 h-4" />
                </div>
                <p className="text-xs font-medium text-ink-2">
                  {tab === 'unread'
                    ? 'All caught up — zero unread notifications.'
                    : tab === 'critical'
                      ? 'No high-priority warnings or errors right now.'
                      : 'No notifications yet. Live events appear here automatically.'}
                </p>
              </div>
            ) : (
              visibleAlerts.slice(0, 20).map((a) => {
                const Icon = kindIcon(a.kind);
                const dest = alertDestination(a);
                const isUnread = !a.read_at;
                const isErr = a.severity === 'error';
                const isInfo = a.severity === 'info';

                return (
                  <div
                    key={a.id}
                    className={`group p-3.5 text-xs flex items-start gap-3 transition-colors border-l-2 ${
                      isUnread
                        ? isErr
                          ? 'border-l-[#DD5555] bg-[#DD5555]/[0.06] dark:bg-[#DD5555]/10 hover:bg-[#DD5555]/[0.1] dark:hover:bg-[#DD5555]/15'
                          : 'border-l-[#165144] dark:border-l-[#41B784] bg-[#D2E3AA]/25 dark:bg-[#165144]/25 hover:bg-[#D2E3AA]/40 dark:hover:bg-[#165144]/35'
                        : 'border-l-transparent bg-surface-1 hover:bg-surface-2/60'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        isErr
                          ? 'bg-[#DD5555]/12 border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5]'
                          : isInfo
                            ? 'bg-[#165144]/10 dark:bg-[#41B784]/12 border-[#165144]/25 dark:border-[#41B784]/30 text-[#165144] dark:text-[#41B784]'
                            : 'bg-[#EFC352]/18 border-[#EFC352]/35 text-amber-800 dark:text-[#EFC352]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={dest.href}
                        onClick={() => {
                          if (isUnread) void markRead(a.id);
                          setOpen(false);
                        }}
                        className={`block leading-snug transition-colors hover:text-[#165144] dark:hover:text-[#41B784] ${
                          isUnread ? 'font-semibold text-ink-1' : 'font-normal text-ink-2'
                        }`}
                      >
                        {a.message}
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-3">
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
                        <time
                          dateTime={a.created_at}
                          title={formatDhakaDateTime(a.created_at)}
                          className="font-mono tabular-nums"
                        >
                          {formatRelativeDhakaTime(a.created_at, nowDate)}
                        </time>
                        {a.due_date && (
                          <>
                            <span>&middot;</span>
                            <span className="font-mono tabular-nums text-amber-800 dark:text-[#EFC352]">
                              Due {formatDhakaDate(a.due_date)}
                            </span>
                          </>
                        )}
                        <Link
                          href={dest.href}
                          onClick={() => {
                            if (isUnread) void markRead(a.id);
                            setOpen(false);
                          }}
                          className="ml-auto inline-flex items-center gap-0.5 font-medium text-[#165144] dark:text-[#41B784] hover:underline"
                        >
                          <span>{dest.cta}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isUnread) void markRead(a.id);
                        else void markUnread(a.id);
                      }}
                      title={isUnread ? 'Mark as read' : 'Mark as unread'}
                      aria-label={isUnread ? 'Mark as read' : 'Mark as unread'}
                      className={`p-1 rounded-md shrink-0 transition-colors ${
                        isUnread
                          ? 'text-[#165144] dark:text-[#41B784] hover:bg-surface-1'
                          : 'text-ink-3 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-ink-1 hover:bg-surface-2'
                      }`}
                    >
                      {isUnread ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <CircleDot className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-line bg-surface-2/60 flex items-center justify-between text-xs">
            <span className="text-[11px] text-ink-3 font-mono tabular-nums">
              {visibleAlerts.length} {tab === 'all' ? 'total' : tab}
            </span>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
            >
              Open Notification Center →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
