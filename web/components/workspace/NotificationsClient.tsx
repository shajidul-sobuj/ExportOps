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
  CreditCard,
  FileCheck2,
  FileSearch2,
  FileWarning,
  Landmark,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Ship,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Button, Card, EmptyState, Input, PageHeader, Select } from '@/components/ui';
import { Dot, TONE_SOFT, TONE_TEXT } from '@/components/ui/badge';
import { FilterChips } from '@/components/ui/filter-chips';
import { cn } from '@/lib/utils';
import {
  formatDhakaDate,
  formatDhakaDateTime,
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
  document_ready: { label: 'Ready for review', icon: FileSearch2 },
  document_confirmed: { label: 'Document confirmed', icon: FileCheck2 },
  document_failed: { label: 'Could not read', icon: FileWarning },
  errors_open: { label: 'Open errors', icon: AlertOctagon },
  discrepancy_found: { label: 'Discrepancy', icon: AlertOctagon },
  billing_update: { label: 'Billing', icon: CreditCard },
  plan_updated: { label: 'Plan update', icon: CreditCard },
  team_update: { label: 'Team', icon: Users },
  platform_event: { label: 'Platform event', icon: ShieldCheck },
};

function destinationFor(a: NotificationRow): { href: string; cta: string } {
  if (a.href) {
    if (a.href.includes('tab=billing')) return { href: a.href, cta: 'Review billing' };
    if (a.href.includes('tab=operations')) return { href: a.href, cta: 'Open' };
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
  return { href: '/dashboard', cta: 'Open dashboard' };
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

  const kindOptions = useMemo(() => {
    const kinds = new Set(alerts.map((a) => a.kind));
    return Array.from(kinds).sort((a, b) => (KIND_META[a]?.label ?? a).localeCompare(KIND_META[b]?.label ?? b));
  }, [alerts]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Deadlines, documents ready for review and problems found. The daily digest goes out at 09:00 Dhaka time."
        meta={
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
            <Dot tone={status === 'live' ? 'ok' : status === 'connecting' ? 'warn' : 'neutral'} />
            {status === 'live' ? 'Live updates on' : status === 'polling' ? 'Checking every minute' : status === 'demo' ? 'Demo data' : 'Connecting…'}
          </span>
        }
        actions={
          <>
            <Button variant="ghost" onClick={() => void refreshNotifications()} disabled={refreshing} aria-label="Refresh notifications">
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            {browserAlertsSupported && (
              <Button onClick={() => (browserAlertsEnabled ? disableBrowserAlerts() : void enableBrowserAlerts())}>
                {browserAlertsEnabled ? <BellOff className="h-4 w-4" aria-hidden="true" /> : <BellRing className="h-4 w-4" aria-hidden="true" />}
                {browserAlertsEnabled ? 'Turn off desktop alerts' : 'Desktop alerts'}
              </Button>
            )}
            <Button variant="primary" onClick={() => void handleMarkAllRead()} disabled={stats.unread === 0}>
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Mark all read
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            label="Filter notifications"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'all', label: 'All', count: stats.total },
              { value: 'unread', label: 'Unread', count: stats.unread },
              { value: 'priority', label: 'Needs action', count: stats.priority },
              { value: 'info', label: 'Updates', count: stats.total - stats.priority },
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="sm:w-48">
              <Select inputSize="sm" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} aria-label="Filter by kind">
                <option value="all">All kinds</option>
                {kindOptions.map((k) => (
                  <option key={k} value={k}>
                    {KIND_META[k]?.label ?? k}
                  </option>
                ))}
              </Select>
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <Input
                inputSize="sm"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notifications"
                aria-label="Search notifications"
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {alerts.length === 0 ? (
          <EmptyState icon={Bell} title="Nothing yet" description="You will see LC and bond deadlines, documents ready for review and problems found here." />
        ) : grouped.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title="No notifications match these filters"
            action={
              hasActiveFilters ? (
                <Button
                  size="sm"
                  variant="link"
                  onClick={() => {
                    setActiveTab('all');
                    setKindFilter('all');
                    setSearchQuery('');
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          grouped.map((group) => (
            <section key={group.bucket} aria-labelledby={`bucket-${group.bucket}`}>
              <h2
                id={`bucket-${group.bucket}`}
                className="border-b border-line bg-surface-2/50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink-3 sm:px-5"
              >
                {group.bucket}
              </h2>
              <ul className="divide-y divide-line">
                {group.items.map((a) => {
                  const meta = KIND_META[a.kind] ?? { label: a.kind.replaceAll('_', ' '), icon: CircleDot };
                  const Icon = meta.icon;
                  const dest = destinationFor(a);
                  const isUnread = !a.read_at;
                  const tone = a.severity === 'error' ? 'err' : a.severity === 'warning' ? 'warn' : 'info';
                  return (
                    <li key={a.id} className={cn('group relative flex gap-3 px-4 py-3.5 sm:px-5', isUnread && 'bg-brand-soft/15 dark:bg-brand-soft/10')}>
                      <span
                        className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', TONE_SOFT[tone])}
                        aria-hidden="true"
                      >
                        <Icon className={cn('h-4 w-4', TONE_TEXT[tone])} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={dest.href}
                          onClick={() => {
                            if (isUnread) void handleMarkRead(a.id);
                          }}
                          className={cn('block text-sm after:absolute after:inset-0 hover:underline', isUnread ? 'font-semibold text-ink-1' : 'text-ink-2')}
                        >
                          {a.message}
                        </Link>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
                          <span className={cn(a.severity !== 'info' && TONE_TEXT[tone], 'font-medium')}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={a.created_at} title={formatDhakaDateTime(a.created_at)} className="tabular-nums">
                            {formatRelativeDhakaTime(a.created_at, nowDate)}
                          </time>
                          {a.due_date && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                                Due {formatDhakaDate(a.due_date)}
                              </span>
                            </>
                          )}
                          <span className="text-brand sm:hidden">{dest.cta} →</span>
                        </p>
                      </div>
                      <div className="relative z-10 flex shrink-0 items-start gap-1">
                        <Button size="sm" variant="ghost" asChild className="hidden sm:inline-flex">
                          <Link
                            href={dest.href}
                            onClick={() => {
                              if (isUnread) void handleMarkRead(a.id);
                            }}
                          >
                            {dest.cta}
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={isUnread ? 'Mark as read' : 'Mark as unread'}
                          title={isUnread ? 'Mark as read' : 'Mark as unread'}
                          onClick={() => void (isUnread ? handleMarkRead(a.id) : handleMarkUnread(a.id))}
                        >
                          {isUnread ? <Check className="h-4 w-4" /> : <Dot tone="brand" />}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </Card>
    </div>
  );
}
