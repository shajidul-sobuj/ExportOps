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
  CreditCard,
  FileCheck2,
  FileWarning,
  Filter,
  Landmark,
  Radio,
  Scale,
  ShieldCheck,
  Ship,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { SeverityChip } from '@/components/domain/StatusChip';
import { formatDhakaDate } from '@/lib/format';
import { useRealtime } from '@/components/workspace/RealtimeProvider';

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
  href?: string;
}

const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  lc_expiry: { label: 'LC expiry', icon: Landmark },
  latest_shipment: { label: 'Latest shipment', icon: Ship },
  shipment_created: { label: 'New shipment', icon: Ship },
  shipment_updated: { label: 'Shipment update', icon: Ship },
  bond_expiry: { label: 'Bond expiry', icon: Scale },
  bond_low: { label: 'Bond balance low', icon: Scale },
  doc_missing: { label: 'Missing document', icon: FileWarning },
  document_confirmed: { label: 'Document confirmed', icon: FileCheck2 },
  document_failed: { label: 'OCR failed', icon: FileWarning },
  errors_open: { label: 'Open errors', icon: AlertOctagon },
  discrepancy_found: { label: 'Discrepancy', icon: AlertOctagon },
  billing_update: { label: 'Billing', icon: CreditCard },
  plan_updated: { label: 'Plan update', icon: CreditCard },
  team_update: { label: 'Team invite', icon: Users },
  platform_event: { label: 'Platform event', icon: ShieldCheck },
};

function linkFor(a: NotificationRow): string {
  if (a.href) return a.href;
  if (a.shipment_id) return `/shipments/${a.shipment_id}`;
  if (a.lc_id) return `/bonds/lc/${a.lc_id}`;
  if (a.bond_entry_id) return `/bonds/entry/${a.bond_entry_id}`;
  if (a.kind === 'billing_update' || a.kind === 'plan_updated' || a.kind === 'team_update') {
    return '/settings';
  }
  return '/dashboard';
}

export default function NotificationsClient({
  initialAlerts,
}: {
  initialAlerts: NotificationRow[];
}) {
  const {
    alerts: liveAlerts,
    status,
    browserAlertsSupported,
    browserAlertsEnabled,
    enableBrowserAlerts,
    disableBrowserAlerts,
    markRead: markReadLive,
    markAllRead: markAllReadLive,
  } = useRealtime();

  const [alerts, setAlerts] = useState(initialAlerts);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [kindFilter, setKindFilter] = useState('all');

  // Merge newly received Realtime alerts with server-loaded list (preserving >20 older items)
  useEffect(() => {
    if (liveAlerts.length === 0) return;
    setAlerts((prev) => {
      const byId = new Map<string, NotificationRow>();
      for (const item of prev) byId.set(item.id, item);
      for (const live of liveAlerts) byId.set(live.id, live);
      return Array.from(byId.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );
    });
  }, [liveAlerts]);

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
    const now = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read_at: now } : a)));
    await markReadLive(id);
  }

  async function markAllRead() {
    const now = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => ({ ...a, read_at: a.read_at ?? now })));
    await markAllReadLive();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/25 dark:border-[#41B784]/30 flex items-center justify-center text-[#165144] dark:text-[#41B784] shrink-0 mt-0.5">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-display text-ink-1">Notifications</h1>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold uppercase ${
                  status === 'live'
                    ? 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                    : 'bg-surface-2 text-ink-3'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>{status === 'live' ? 'Real-Time Active' : status}</span>
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#DD5555]/15 border border-[#DD5555]/30 text-[#b83232] dark:text-rose-300 text-xs font-mono font-semibold">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              Live shipment updates, document confirmations, billing notices, LC deadlines, and open compliance alerts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browserAlertsSupported && (
            <button
              type="button"
              onClick={() => {
                if (browserAlertsEnabled) disableBrowserAlerts();
                else void enableBrowserAlerts();
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                browserAlertsEnabled
                  ? 'border-[#41B784]/40 bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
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
            disabled={unreadCount === 0}
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 disabled:opacity-40 px-4 py-2 text-xs font-medium text-ink-1 transition-colors"
          >
            <CheckCheck className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
            <span>Mark all read</span>
          </button>
        </div>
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
              className="rounded border-line-strong bg-surface-1 accent-[#165144]"
            />
            <span>Unread only</span>
          </label>

          <select
            aria-label="Filter notifications by kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg bg-surface-2 border border-line-strong px-3 py-1.5 text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#41B784]/40"
          >
            <option value="all">All alert types</option>
            <option value="shipment_created">New shipment</option>
            <option value="shipment_updated">Shipment update</option>
            <option value="document_confirmed">Document confirmed</option>
            <option value="billing_update">Billing &amp; Invoices</option>
            <option value="plan_updated">Plan updates</option>
            <option value="team_update">Team invites</option>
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
          <div className="w-12 h-12 rounded-2xl bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/25 dark:border-[#41B784]/25 flex items-center justify-center text-[#165144] dark:text-[#41B784] mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-ink-1">
            You&apos;re all caught up. No matching alerts.
          </p>
          <p className="text-xs text-ink-3 max-w-md mx-auto">
            Real-time operational events stream here instantly alongside daily 09:00 Asia/Dhaka LC &amp; bond deadline checks.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-1 border border-line divide-y divide-line overflow-hidden">
          {filtered.map((a) => {
            const meta = KIND_META[a.kind] ?? { label: a.kind.replaceAll('_', ' '), icon: CalendarClock };
            const KindIcon = meta.icon;
            const isErr = a.severity === 'error';
            const isInfo = a.severity === 'info';
            return (
              <div
                key={a.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-surface-2/40 ${
                  a.read_at ? 'opacity-70' : 'bg-[#D2E3AA]/15 dark:bg-[#165144]/15'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                      isErr
                        ? 'bg-[#DD5555]/15 border-[#DD5555]/30 text-[#b83232] dark:text-[#FCA5A5]'
                        : isInfo
                          ? 'bg-[#165144]/12 border-[#165144]/25 text-[#165144] dark:text-[#41B784]'
                          : 'bg-[#EFC352]/18 border-[#EFC352]/35 text-amber-700 dark:text-[#EFC352]'
                    }`}
                  >
                    <KindIcon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <SeverityChip severity={a.severity} />
                      <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-medium capitalize">
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-3 font-mono">
                        <CalendarClock className="w-3 h-3" />
                        <span>
                          {a.due_date
                            ? `Due ${formatDhakaDate(a.due_date)}`
                            : formatDhakaDate(a.created_at)}
                        </span>
                      </span>
                    </div>
                    <Link
                      href={linkFor(a)}
                      className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-1 hover:text-[#165144] dark:hover:text-[#41B784] transition-colors"
                    >
                      <span>{a.message}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-ink-3 group-hover:text-[#165144] dark:group-hover:text-[#41B784] shrink-0" />
                    </Link>
                  </div>
                </div>

                {!a.read_at && !a.href && !a.id.startsWith('platform-') && (
                  <button
                    type="button"
                    onClick={() => void markRead(a.id)}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink-1 shrink-0 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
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
