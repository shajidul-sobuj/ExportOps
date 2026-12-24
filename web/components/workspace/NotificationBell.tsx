'use client';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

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
import { hasBengali } from '@/lib/discrepancies/labels';

type BellTab = 'all' | 'unread' | 'critical';

function alertDestination(a: LiveAlertItem): { href: string; cta: MessageKey } {
  if (a.href) {
    if (a.href.includes('tab=billing')) return { href: a.href, cta: 'notif.cta.review_billing' };
    if (a.href.includes('tab=operations')) return { href: a.href, cta: 'notif.cta.inspect_ocr' };
    if (a.href.includes('tab=audit')) return { href: a.href, cta: 'notif.cta.view_audit' };
    return { href: a.href, cta: 'notif.cta.open' };
  }
  if (a.document_id) return { href: `/documents/${a.document_id}/review`, cta: 'notif.cta.review_document' };
  if (a.shipment_id) return { href: `/shipments/${a.shipment_id}`, cta: 'notif.cta.open_shipment' };
  if (a.lc_id) return { href: `/bonds/lc/${a.lc_id}`, cta: 'notif.cta.view_lc' };
  if (a.bond_entry_id) return { href: `/bonds/entry/${a.bond_entry_id}`, cta: 'notif.cta.view_bond' };
  if (a.kind === 'billing_update' || a.kind === 'plan_updated' || a.kind === 'team_update') {
    return { href: '/settings', cta: 'notif.cta.open_settings' };
  }
  return { href: '/notifications', cta: 'notif.cta.details' };
}

function kindIcon(kind: string): LucideIcon {
  switch (kind) {
    case 'lc_expiry':
      return Landmark;
    case 'latest_shipment':
    case 'presentation_due':
    case 'bank_silent':
    case 'payment_overdue':
    case 'ship_gate_pass':
    case 'bank_gate_pass':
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
  const { t, locale } = useLanguage();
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
      ? t('notif.status_live')
      : status === 'demo'
        ? t('notif.status_demo')
        : status === 'polling'
          ? t('notif.status_sync')
          : t('notif.status_connecting');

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
        aria-label={t('notif.bell_label', { count: unreadCount, status: statusLabel })}
        className={`relative p-2 rounded-lg transition-colors ${
          open
            ? 'bg-surface-2 text-ink-1'
            : 'text-ink-3 hover:text-ink-1 hover:bg-surface-2'
        }`}
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-err-solid text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : status === 'live' ? (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-ok-solid"
          />
        ) : null}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] sm:w-[420px] rounded-2xl bg-surface-1 border border-line-strong shadow-xl z-50 overflow-hidden animate-fade-in">
          {/* Header */}
          <div className="px-4 py-3 border-b border-line bg-surface-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-1 flex items-center gap-2 min-w-0">
              <span>{t('notif.title')}</span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase ${
                  status === 'live'
                    ? 'bg-brand/10 text-brand'
                    : 'bg-surface-2 text-ink-3'
                }`}
              >
                <Radio className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{statusLabel}</span>
              </span>
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void refreshNotifications()}
                disabled={refreshing}
                title={t('notif.refresh')}
                aria-label={t('notif.refresh')}
                className="p-1 rounded-md text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 rounded text-brand hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('notif.mark_all')}</span>
                </button>
              )}
              {!hideSettingsLink && (
                <Link
                  href="/settings"
                  onClick={() => setOpen(false)}
                  title={t('notif.alert_settings')}
                  aria-label={t('notif.alert_settings')}
                  className="p-1 rounded-md text-ink-3 hover:text-ink-1 hover:bg-surface-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          {/* Quick filter tabs */}
          <div className="px-3 py-2 border-b border-line bg-surface-2/50 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-surface-1 border border-line p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: t('filter.all'), count: alerts.length },
                  { id: 'unread', label: t('notif.unread'), count: unreadCount },
                  { id: 'critical', label: t('notif.priority'), count: criticalCount },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(item.id)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                      active
                        ? 'bg-brand text-brand-fg'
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
                title={browserAlertsEnabled ? t('notif.pause_desktop') : t('notif.enable_desktop')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                  browserAlertsEnabled
                    ? 'border-brand/30 bg-brand/10 text-brand'
                    : 'border-line-strong bg-surface-1 text-ink-3 hover:text-ink-1'
                }`}
              >
                {browserAlertsEnabled ? (
                  <>
                    <BellRing className="w-3 h-3" aria-hidden="true" />
                    <span>{t('notif.desktop_on')}</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-3 h-3" aria-hidden="true" />
                    <span>{t('notif.desktop_short')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Alert stream */}
          <div className="max-h-[24rem] overflow-y-auto overscroll-contain divide-y divide-line">
            {visibleAlerts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink-3 mx-auto">
                  <Bell className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-xs font-medium text-ink-2">
                  {tab === 'unread'
                    ? t('notif.caught_up')
                    : tab === 'critical'
                      ? t('notif.no_priority')
                      : t('notif.none_yet')}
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
                          ? 'border-l-err-solid bg-err-solid/[0.06] dark:bg-err-solid/10 hover:bg-err-solid/[0.1] dark:hover:bg-err-solid/15'
                          : 'border-l-brand bg-brand-soft/35 dark:bg-brand-soft/25 hover:bg-brand-soft/50 dark:hover:bg-brand-soft/35'
                        : 'border-l-transparent bg-surface-1 hover:bg-surface-2/60'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        isErr
                          ? 'bg-err-solid/12 border-err-solid/30 text-err'
                          : isInfo
                            ? 'bg-brand/10 border-brand/30 text-brand'
                            : 'bg-warn-solid/18 border-warn-solid/35 text-warn'
                      }`}
                      aria-hidden="true"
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
                        className={`block leading-snug transition-colors hover:text-brand ${
                          isUnread ? 'font-semibold text-ink-1' : 'font-normal text-ink-2'
                        } ${hasBengali(a.message) ? 'font-bengali leading-relaxed' : ''}`}
                      >
                        {a.message}
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-3">
                        <span className="inline-flex items-center gap-1">
                          {isErr ? (
                            <AlertOctagon className="w-3 h-3 text-err" aria-hidden="true" />
                          ) : isInfo ? (
                            <Info className="w-3 h-3 text-brand" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 text-warn" aria-hidden="true" />
                          )}
                          <span className="capitalize">{t(a.severity === 'error' ? 'severity.error' : a.severity === 'warning' ? 'severity.warning' : 'severity.info')}</span>
                        </span>
                        <span aria-hidden="true">&middot;</span>
                        <time
                          dateTime={a.created_at}
                          title={formatDhakaDateTime(a.created_at)}
                          className="font-mono tabular-nums"
                        >
                          {formatRelativeDhakaTime(a.created_at, nowDate, locale)}
                        </time>
                        {a.due_date && (
                          <>
                            <span aria-hidden="true">&middot;</span>
                            <span className="font-mono tabular-nums text-warn">
                              {t('notif.due', { date: formatDhakaDate(a.due_date) })}
                            </span>
                          </>
                        )}
                        <Link
                          href={dest.href}
                          onClick={() => {
                            if (isUnread) void markRead(a.id);
                            setOpen(false);
                          }}
                          className="ml-auto inline-flex items-center gap-0.5 font-medium text-brand hover:underline"
                        >
                          <span>{t(dest.cta)}</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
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
                      title={isUnread ? t('notif.mark_read') : t('notif.mark_unread')}
                      aria-label={isUnread ? t('notif.mark_read') : t('notif.mark_unread')}
                      className={`p-1 rounded-md shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                        isUnread
                          ? 'text-brand hover:bg-surface-1'
                          : 'text-ink-3 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-ink-1 hover:bg-surface-2'
                      }`}
                    >
                      {isUnread ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CircleDot className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-line bg-surface-2/60 flex items-center justify-between text-xs">
            <span className="text-[11px] text-ink-3 font-mono tabular-nums">
              {t(tab === 'all' ? 'notif.count_total' : tab === 'unread' ? 'notif.count_unread' : 'notif.count_critical', { count: visibleAlerts.length })}
            </span>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="font-semibold text-brand hover:underline"
            >
              {t('notif.open_center')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
