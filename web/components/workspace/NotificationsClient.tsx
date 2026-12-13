'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  CircleDot,
  Clock,
  CreditCard,
  FileCheck2,
  FileSearch2,
  FileWarning,
  Landmark,
  Radio,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Ship,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { SeverityChip } from '@/components/domain/StatusChip';
import {
  formatDhakaDate,
  formatDhakaDateTime,
  formatDhakaTime,
  formatRelativeDhakaTime,
  getDhakaTimeBucket,
  type TimeBucket,
} from '@/lib/format';
import {
  sortLiveAlertsDesc,
  useRealtime,
  type LiveAlertItem,
} from '@/components/workspace/RealtimeProvider';

export interface NotificationRow extends LiveAlertItem {
  href?: string;
}

type FilterTab = 'all' | 'unread' | 'priority' | 'info';

const BUCKET_ORDER: TimeBucket[] = ['Today', 'Yesterday', 'This Week', 'Earlier'];

const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  lc_expiry: { label: 'LC expiry', icon: Landmark },
  latest_shipment: { label: 'Latest shipment', icon: Ship },
  shipment_created: { label: 'New shipment', icon: Ship },
  shipment_updated: { label: 'Shipment update', icon: Ship },
  bond_expiry: { label: 'Bond expiry', icon: Scale },
  bond_low: { label: 'Bond balance low', icon: Scale },
  doc_missing: { label: 'Missing document', icon: FileWarning },
  document_ready: { label: 'OCR ready', icon: FileSearch2 },
  document_confirmed: { label: 'Document confirmed', icon: FileCheck2 },
  document_failed: { label: 'OCR failed', icon: FileWarning },
  errors_open: { label: 'Open errors', icon: AlertOctagon },
  discrepancy_found: { label: 'Discrepancy', icon: AlertOctagon },
  billing_update: { label: 'Billing', icon: CreditCard },
  plan_updated: { label: 'Plan update', icon: CreditCard },
  team_update: { label: 'Team invite', icon: Users },
  platform_event: { label: 'Platform event', icon: ShieldCheck },
};

function destinationFor(a: NotificationRow): { href: string; cta: string } {
  if (a.href) {
    if (a.href.includes('tab=billing')) return { href: a.href, cta: 'Review billing' };
    if (a.href.includes('tab=operations')) return { href: a.href, cta: 'Inspect OCR' };
    if (a.href.includes('tab=audit')) return { href: a.href, cta: 'View audit' };
    return { href: a.href, cta: 'Open' };
  }
  if (a.document_id) return { href: `/documents/${a.document_id}/review`, cta: 'Review document' };
  if (a.shipment_id) return { href: `/shipments/${a.shipment_id}`, cta: 'Open shipment' };
  if (a.lc_id) return { href: `/bonds/lc/${a.lc_id}`, cta: 'View LC' };
  if (a.bond_entry_id) return { href: `/bonds/entry/${a.bond_entry_id}`, cta: 'View bond' };
  if (a.kind === 'billing_update' || a.kind === 'plan_updated' || a.kind === 'team_update') {
    return { href: '/settings', cta: 'Open settings' };
  }
  return { href: '/dashboard', cta: 'Open Control Tower' };
}

export default function NotificationsClient({
  initialAlerts,
}: {
  initialAlerts: NotificationRow[];
}) {
  const {
    alerts: liveAlerts,
    hasLoaded,
    refreshing,
    status,
    browserAlertsSupported,
    browserAlertsEnabled,
    enableBrowserAlerts,
    disableBrowserAlerts,
    refreshNotifications,
    markRead: markReadLive,
    markUnread: markUnreadLive,
    markAllRead: markAllReadLive,
  } = useRealtime();

  const [baseAlerts, setBaseAlerts] = useState<NotificationRow[]>(() =>
    sortLiveAlertsDesc(initialAlerts)
  );
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Keep server-rendered alerts synced if page refreshes
  useEffect(() => {
    setBaseAlerts(sortLiveAlertsDesc(initialAlerts));
  }, [initialAlerts]);

  // Keep relative timestamps fresh every minute
  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Merge live Realtime state over server-loaded older items so Bell and Page never disagree
  const alerts = useMemo<NotificationRow[]>(() => {
    if (!hasLoaded && liveAlerts.length === 0) {
      return baseAlerts;
    }
    const byId = new Map<string, NotificationRow>();
    for (const item of baseAlerts) {
      byId.set(item.id, item);
    }
    for (const live of liveAlerts) {
      byId.set(live.id, live);
    }
    return sortLiveAlertsDesc(Array.from(byId.values()));
  }, [baseAlerts, hasLoaded, liveAlerts]);

  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);

  const stats = useMemo(() => {
    let unread = 0;
    let priority = 0;
    let today = 0;
    for (const a of alerts) {
      if (!a.read_at) unread += 1;
      if (a.severity === 'error' || a.severity === 'warning') priority += 1;
      if (getDhakaTimeBucket(a.created_at, nowDate) === 'Today') today += 1;
    }
    return { total: alerts.length, unread, priority, today };
  }, [alerts, nowDate]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((a) => {
      if (activeTab === 'unread' && a.read_at) return false;
      if (activeTab === 'priority' && a.severity !== 'error' && a.severity !== 'warning') {
        return false;
      }
      if (activeTab === 'info' && a.severity !== 'info') return false;
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (q) {
        const metaLabel = KIND_META[a.kind]?.label ?? a.kind;
        const haystack = `${a.message} ${metaLabel} ${a.severity}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, activeTab, kindFilter, searchQuery]);

  const grouped = useMemo(() => {
    const buckets = new Map<TimeBucket, NotificationRow[]>();
    for (const key of BUCKET_ORDER) buckets.set(key, []);
    for (const item of filtered) {
      const b = getDhakaTimeBucket(item.created_at, nowDate);
      buckets.get(b)!.push(item);
    }
    return BUCKET_ORDER.map((bucket) => ({
      bucket,
      items: buckets.get(bucket) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filtered, nowDate]);

  const hasActiveFilters = activeTab !== 'all' || kindFilter !== 'all' || searchQuery.trim() !== '';

  async function handleMarkRead(id: string) {
    const nowIso = new Date().toISOString();
    setBaseAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, read_at: a.read_at ?? nowIso } : a))
    );
    await markReadLive(id);
  }

  async function handleMarkUnread(id: string) {
    setBaseAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read_at: null } : a)));
    await markUnreadLive(id);
  }

  async function handleMarkAllRead() {
    const nowIso = new Date().toISOString();
    setBaseAlerts((prev) => prev.map((a) => ({ ...a, read_at: a.read_at ?? nowIso })));
    await markAllReadLive();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/25 dark:border-[#41B784]/30 flex items-center justify-center text-[#165144] dark:text-[#41B784] shrink-0 mt-0.5">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-display tracking-[-0.025em] text-ink-1">
                Notifications
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold uppercase ${
                  status === 'live'
                    ? 'bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'bg-surface-2 text-ink-3'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>{status === 'live' ? 'Real-Time Active' : status}</span>
              </span>
              {stats.unread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#DD5555]/15 border border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5] text-xs font-mono tabular-nums font-semibold">
                  {stats.unread} unread
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-2">
              Live OCR completions, shipment compliance updates, billing notices, and daily 09:00 BST LC &amp; bond deadlines.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshNotifications()}
            disabled={refreshing}
            className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 disabled:opacity-50 px-3.5 text-xs font-semibold text-ink-1 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {browserAlertsSupported && (
            <button
              type="button"
              onClick={() => {
                if (browserAlertsEnabled) disableBrowserAlerts();
                else void enableBrowserAlerts();
              }}
              className={`h-9 inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                browserAlertsEnabled
                  ? 'border-[#165144]/35 dark:border-[#41B784]/40 bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                  : 'border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
              }`}
            >
              {browserAlertsEnabled ? (
                <>
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Desktop Alerts On</span>
                </>
              ) : (
                <>
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Enable Desktop Alerts</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={stats.unread === 0}
            onClick={() => void handleMarkAllRead()}
            className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52C693] disabled:opacity-40 px-4 text-xs font-semibold text-white dark:text-[#0B1612] transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        </div>
      </div>

      {/* Clickable Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`text-left rounded-xl p-4 border transition-colors ${
            activeTab === 'all'
              ? 'bg-surface-1 border-[#165144]/40 dark:border-[#41B784]/45'
              : 'bg-surface-1 border-line hover:border-line-strong'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            Total Feed
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-ink-1">
            {stats.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unread')}
          className={`text-left rounded-xl p-4 border transition-colors ${
            activeTab === 'unread'
              ? 'bg-surface-1 border-[#165144]/40 dark:border-[#41B784]/45'
              : 'bg-surface-1 border-line hover:border-line-strong'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            Unread
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              stats.unread > 0 ? 'text-[#b83232] dark:text-[#FCA5A5]' : 'text-[#165144] dark:text-[#41B784]'
            }`}
          >
            {stats.unread}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('priority')}
          className={`text-left rounded-xl p-4 border transition-colors ${
            activeTab === 'priority'
              ? 'bg-surface-1 border-[#165144]/40 dark:border-[#41B784]/45'
              : 'bg-surface-1 border-line hover:border-line-strong'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            Action Required
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-800 dark:text-[#EFC352]">
            {stats.priority}
          </div>
        </button>

        <div className="rounded-xl p-4 border border-line bg-surface-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            Today (BST)
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#165144] dark:text-[#41B784]">
            {stats.today}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl bg-surface-1 border border-line p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-surface-2 border border-line p-1">
            {(
              [
                { id: 'all', label: 'All', count: stats.total },
                { id: 'unread', label: 'Unread', count: stats.unread },
                { id: 'priority', label: 'Action Required', count: stats.priority },
                { id: 'info', label: 'Info', count: stats.total - stats.priority },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#165144] dark:bg-[#41B784] text-white dark:text-[#0B1612]'
                      : 'text-ink-2 hover:text-ink-1'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-85">{t.count}</span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter notifications by kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="h-9 rounded-lg bg-surface-2 border border-line-strong px-3 text-xs text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
          >
            <option value="all">All event types</option>
            <option value="document_ready">OCR ready</option>
            <option value="document_failed">OCR failed</option>
            <option value="document_confirmed">Document confirmed</option>
            <option value="discrepancy_found">Discrepancy</option>
            <option value="shipment_created">New shipment</option>
            <option value="shipment_updated">Shipment update</option>
            <option value="billing_update">Billing &amp; Invoices</option>
            <option value="plan_updated">Plan updates</option>
            <option value="team_update">Team invites</option>
            <option value="lc_expiry">LC expiry</option>
            <option value="latest_shipment">Latest shipment</option>
            <option value="bond_expiry">Bond expiry</option>
            <option value="bond_low">Bond balance low</option>
            <option value="doc_missing">Missing document</option>
            <option value="errors_open">Open errors</option>
            <option value="platform_event">Platform events</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages, invoices, refs..."
              aria-label="Search notifications"
              className="w-full h-9 rounded-lg bg-surface-2 border border-line-strong pl-8 pr-7 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setKindFilter('all');
                setSearchQuery('');
              }}
              className="text-xs font-medium text-[#165144] dark:text-[#41B784] hover:underline"
            >
              Reset
            </button>
          )}

          <span className="text-ink-3 font-mono tabular-nums">
            {filtered.length} / {alerts.length}
          </span>
        </div>
      </div>

      {/* Grouped Chronological Notification Feed */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/25 dark:border-[#41B784]/25 flex items-center justify-center text-[#165144] dark:text-[#41B784] mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-ink-1">
            {hasActiveFilters
              ? 'No notifications match your active filters.'
              : "You're all caught up."}
          </p>
          <p className="text-xs text-ink-3 max-w-md mx-auto leading-relaxed">
            Real-time OCR completions, compliance discrepancies, billing actions, and daily 09:00 Asia/Dhaka deadline alerts appear here automatically.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setKindFilter('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-surface-2 border border-line-strong text-xs font-semibold text-ink-1 hover:bg-surface-1 transition-colors"
            >
              Show all notifications
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(({ bucket, items }) => (
            <section
              key={bucket}
              className="rounded-2xl bg-surface-1 border border-line overflow-hidden"
            >
              <div className="px-5 py-2.5 bg-surface-2/70 border-b border-line flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                  {bucket}
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-ink-3">
                  {items.length} {items.length === 1 ? 'alert' : 'alerts'}
                </span>
              </div>

              <div className="divide-y divide-line">
                {items.map((a) => {
                  const meta = KIND_META[a.kind] ?? {
                    label: a.kind.replaceAll('_', ' '),
                    icon: CalendarClock,
                  };
                  const KindIcon = meta.icon;
                  const dest = destinationFor(a);
                  const isUnread = !a.read_at;
                  const isErr = a.severity === 'error';
                  const isInfo = a.severity === 'info';

                  return (
                    <div
                      key={a.id}
                      className={`p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors border-l-2 ${
                        isUnread
                          ? isErr
                            ? 'border-l-[#DD5555] bg-[#DD5555]/[0.05] dark:bg-[#DD5555]/10 hover:bg-[#DD5555]/[0.09]'
                            : 'border-l-[#165144] dark:border-l-[#41B784] bg-[#D2E3AA]/20 dark:bg-[#165144]/20 hover:bg-[#D2E3AA]/30 dark:hover:bg-[#165144]/30'
                          : 'border-l-transparent bg-surface-1 hover:bg-surface-2/40'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                            isErr
                              ? 'bg-[#DD5555]/12 border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5]'
                              : isInfo
                                ? 'bg-[#165144]/10 dark:bg-[#41B784]/12 border-[#165144]/25 dark:border-[#41B784]/30 text-[#165144] dark:text-[#41B784]'
                                : 'bg-[#EFC352]/18 border-[#EFC352]/35 text-amber-800 dark:text-[#EFC352]'
                          }`}
                        >
                          <KindIcon className="w-4 h-4" />
                        </div>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            {isUnread && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#165144] dark:bg-[#41B784] text-white dark:text-[#0B1612] font-mono text-[10px] font-semibold uppercase tracking-wider">
                                New
                              </span>
                            )}
                            <SeverityChip severity={a.severity} />
                            <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-medium capitalize">
                              {meta.label}
                            </span>
                            <time
                              dateTime={a.created_at}
                              title={formatDhakaDateTime(a.created_at)}
                              className="inline-flex items-center gap-1 text-ink-3 font-mono tabular-nums"
                            >
                              <Clock className="w-3 h-3" />
                              <span>{formatRelativeDhakaTime(a.created_at, nowDate)}</span>
                              <span className="hidden sm:inline text-ink-3/75">
                                ({formatDhakaTime(a.created_at)} BST)
                              </span>
                            </time>
                            {a.due_date && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFC352]/15 border border-[#EFC352]/30 text-amber-800 dark:text-[#EFC352] font-mono tabular-nums">
                                <CalendarClock className="w-3 h-3" />
                                <span>Due {formatDhakaDate(a.due_date)}</span>
                              </span>
                            )}
                          </div>

                          <Link
                            href={dest.href}
                            onClick={() => {
                              if (isUnread) void handleMarkRead(a.id);
                            }}
                            className={`group inline-flex items-start gap-1.5 text-sm leading-snug transition-colors hover:text-[#165144] dark:hover:text-[#41B784] ${
                              isUnread ? 'font-semibold text-ink-1' : 'font-normal text-ink-2'
                            }`}
                          >
                            <span>{a.message}</span>
                          </Link>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                        <Link
                          href={dest.href}
                          onClick={() => {
                            if (isUnread) void handleMarkRead(a.id);
                          }}
                          className="h-8 inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-3 text-xs font-semibold text-[#165144] dark:text-[#41B784] transition-colors"
                        >
                          <span>{dest.cta}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            if (isUnread) void handleMarkRead(a.id);
                            else void handleMarkUnread(a.id);
                          }}
                          title={isUnread ? 'Mark as read' : 'Mark as unread'}
                          className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-1 hover:bg-surface-2 px-2.5 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors"
                        >
                          {isUnread ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                              <span>Mark read</span>
                            </>
                          ) : (
                            <>
                              <CircleDot className="w-3.5 h-3.5 text-ink-3" />
                              <span>Unread</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
