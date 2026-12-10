'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Cpu,
  CreditCard,
  Database,
  DollarSign,
  FileCheck2,
  FileWarning,
  FlaskConical,
  History,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Ship,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { useToast } from '@/components/domain/ToastContext';

export interface AdminCompanyRow {
  id: string;
  name: string;
  country: string;
  plan: string;
  plan_expires_at: string | null;
  created_at: string;
  members_count: number;
  docs_this_month: number;
  shipments_this_month: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  email_confirmed: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  memberships: Array<{ companyName: string; role: string }>;
}

export interface AdminInvoiceRow {
  id: string;
  company_id: string;
  company_name: string;
  invoice_number: string;
  plan: string;
  currency: string;
  amount: number;
  payment_method: string;
  payment_reference: string | null;
  status: string;
  issued_at: string;
  paid_at: string | null;
}

export interface AdminPlanRequestRow {
  id: string;
  company_name: string;
  requested_plan: string;
  message: string | null;
  status: string;
  created_at: string;
}

export interface AdminFailedDocRow {
  id: string;
  company_name: string;
  doc_type: string;
  original_filename: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface AdminShipmentRow {
  id: string;
  company_name: string;
  reference: string;
  buyer_name: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  status: string;
  created_at: string;
}

export interface AdminAuditRow {
  id: string;
  company_name: string;
  action: string;
  entity: string;
  entity_id: string | null;
  after_preview: string | null;
  created_at: string;
}

export interface AdminIntegrationItem {
  name: string;
  configured: boolean;
  detail: string;
}

export interface AdminMetrics {
  totalCompanies: number;
  totalUsers: number;
  totalShipments: number;
  totalDocsProcessed: number;
  failedDocs: number;
  failureRatePct: number;
  avgCostUsd: number;
  monthCostUsd: number;
  avgHumanEditedFields: number;
  activeCompanies7d: number;
  pendingInvoices: number;
}

interface HealthSnapshot {
  ok: boolean;
  db: boolean;
  worker: boolean;
  checkedAt: string;
}

type AdminTab =
  | 'overview'
  | 'companies'
  | 'users'
  | 'billing'
  | 'operations'
  | 'sandbox'
  | 'audit';

export default function AdminConsoleClient({
  adminEmail,
  companies: initialCompanies,
  sandboxCompanies: initialSandboxCompanies = [],
  users,
  invoices: initialInvoices,
  planRequests: initialRequests,
  problemDocs: initialProblemDocs,
  shipments,
  audits,
  integrations,
  metrics,
  showFreeTierWarning,
}: {
  adminEmail: string;
  companies: AdminCompanyRow[];
  sandboxCompanies?: AdminCompanyRow[];
  users: AdminUserRow[];
  invoices: AdminInvoiceRow[];
  planRequests: AdminPlanRequestRow[];
  problemDocs: AdminFailedDocRow[];
  shipments: AdminShipmentRow[];
  audits: AdminAuditRow[];
  integrations: AdminIntegrationItem[];
  metrics: AdminMetrics;
  showFreeTierWarning: boolean;
}) {
  const router = useRouter();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [companies, setCompanies] = useState(initialCompanies);
  const [sandboxCompanies, setSandboxCompanies] = useState(initialSandboxCompanies);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [planRequests, setPlanRequests] = useState(initialRequests);
  const [problemDocs, setProblemDocs] = useState(initialProblemDocs);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [companyQuery, setCompanyQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [userQuery, setUserQuery] = useState('');
  const [auditQuery, setAuditQuery] = useState('');

  // System health & cron state
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [cronResult, setCronResult] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = (await res.json()) as { ok?: boolean; db?: boolean; worker?: boolean };
      setHealth({
        ok: Boolean(data.ok),
        db: Boolean(data.db),
        worker: Boolean(data.worker),
        checkedAt: new Date().toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Dhaka',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });
    } catch {
      setHealth({
        ok: false,
        db: false,
        worker: false,
        checkedAt: new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka' }),
      });
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  async function triggerDailyCron() {
    setRunningCron(true);
    setCronResult(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/cron/trigger', { method: 'POST' });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        const msg =
          typeof (json.error as { message?: string } | undefined)?.message === 'string'
            ? (json.error as { message: string }).message
            : `Cron failed (HTTP ${res.status})`;
        setError(msg);
        notify(msg, 'error');
        return;
      }
      setCronResult(JSON.stringify(json));
      notify('Daily alert & expiry cron completed', 'success');
      router.refresh();
    } catch {
      setError('Network error running daily cron.');
    } finally {
      setRunningCron(false);
    }
  }

  async function updatePlan(companyId: string, plan: string, extendDays?: number) {
    setBusyId(companyId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(companyId)}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, ...(extendDays ? { extend_days: extendDays } : {}) }),
      });
      const json = (await res.json()) as {
        company?: { plan: string; plan_expires_at: string | null };
        error?: { message?: string };
      };
      if (!res.ok || !json.company) {
        setError(json.error?.message ?? 'Could not update plan.');
        return;
      }
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === companyId
            ? { ...c, plan: json.company!.plan, plan_expires_at: json.company!.plan_expires_at }
            : c
        )
      );
      notify(`Updated plan to ${json.company.plan.toUpperCase()}`, 'success');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function updateRequestStatus(requestId: string, status: string) {
    setBusyId(requestId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/plan-requests/${encodeURIComponent(requestId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setError('Could not update request status.');
        return;
      }
      setPlanRequests((prev) => prev.map((r) => (r.id === requestId ? { ...r, status } : r)));
      notify('Upgrade request status updated', 'success');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function updateInvoiceStatus(
    invoiceId: string,
    status: 'paid' | 'cancelled' | 'pending'
  ) {
    setBusyId(invoiceId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, auto_upgrade: status === 'paid', extend_days: 30 }),
      });
      const json = (await res.json()) as {
        invoice?: { status: string; paid_at: string | null };
        company?: { id: string; plan: string; plan_expires_at: string | null } | null;
        error?: { message?: string };
      };
      if (!res.ok || !json.invoice) {
        setError(json.error?.message ?? 'Could not update invoice.');
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? { ...inv, status: json.invoice!.status, paid_at: json.invoice!.paid_at }
            : inv
        )
      );
      if (json.company) {
        setCompanies((prev) =>
          prev.map((c) =>
            c.id === json.company!.id
              ? { ...c, plan: json.company!.plan, plan_expires_at: json.company!.plan_expires_at }
              : c
          )
        );
      }
      notify(
        status === 'paid'
          ? 'Invoice marked PAID & company plan upgraded (+30d)'
          : `Invoice status updated to ${status}`,
        'success'
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function openSandboxWorkspace(companyId: string) {
    setBusyId(companyId);
    try {
      await fetch('/api/company/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId }),
      });
      router.push('/dashboard');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteSandboxCompany(companyId: string) {
    setBusyId(companyId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(companyId)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not delete test workspace.');
        return;
      }
      setSandboxCompanies((prev) => prev.filter((c) => c.id !== companyId));
      setConfirmDeleteId(null);
      notify('Test sandbox workspace deleted', 'success');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function retryDocument(docId: string) {
    setBusyId(docId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/documents/${encodeURIComponent(docId)}/retry`, {
        method: 'POST',
      });
      const json = (await res.json()) as {
        document?: { status: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not retry OCR document.');
        return;
      }
      setProblemDocs((prev) =>
        prev.map((d) => (d.id === docId ? { ...d, status: 'queued', error_message: null } : d))
      );
      notify('Document re-queued for OCR extraction', 'success');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    return companies.filter((c) => {
      if (planFilter !== 'all' && c.plan !== planFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
    });
  }, [companies, companyQuery, planFilter]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? '').toLowerCase().includes(q) ||
        u.memberships.some((m) => m.companyName.toLowerCase().includes(q))
    );
  }, [users, userQuery]);

  const filteredAudits = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return audits;
    return audits.filter(
      (a) =>
        a.action.toLowerCase().includes(q) ||
        a.company_name.toLowerCase().includes(q) ||
        a.entity.toLowerCase().includes(q) ||
        (a.after_preview ?? '').toLowerCase().includes(q)
    );
  }, [audits, auditQuery]);

  const TABS: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview & Health', icon: Server },
    { id: 'companies', label: 'Companies', icon: Building2, badge: companies.length },
    { id: 'users', label: 'Users & Roles', icon: Users, badge: users.length },
    {
      id: 'billing',
      label: 'Billing & Requests',
      icon: CreditCard,
      badge:
        invoices.filter((i) => i.status === 'pending').length +
        planRequests.filter((r) => r.status === 'new').length,
    },
    {
      id: 'operations',
      label: 'OCR Jobs & Shipments',
      icon: FileWarning,
      badge: problemDocs.filter((d) => d.status === 'failed').length,
    },
    {
      id: 'sandbox',
      label: 'Testing & Sandbox',
      icon: FlaskConical,
      badge: sandboxCompanies.length,
    },
    { id: 'audit', label: 'Global Audit Log', icon: History, badge: audits.length },
  ];

  const kpis = [
    {
      label: 'Customer Companies',
      value: `${companies.length}`,
      sub: `${metrics.activeCompanies7d} active (7d)`,
      icon: Building2,
      tone: 'text-ink-2',
    },
    {
      label: 'Registered Users',
      value: `${metrics.totalUsers}`,
      sub: 'Supabase Auth accounts',
      icon: Users,
      tone: 'text-ink-2',
    },
    {
      label: 'Documents Processed',
      value: metrics.totalDocsProcessed.toLocaleString(),
      sub: `${metrics.failedDocs} failed (${metrics.failureRatePct.toFixed(1)}%)`,
      icon: FileCheck2,
      tone: metrics.failedDocs > 0 ? 'text-[#DD5555]' : 'text-[#165144] dark:text-[#41B784]',
    },
    {
      label: 'Pending Invoices',
      value: `${metrics.pendingInvoices}`,
      sub: `${planRequests.filter((r) => r.status === 'new').length} new plan requests`,
      icon: CreditCard,
      tone: metrics.pendingInvoices > 0 ? 'text-amber-700 dark:text-[#EFC352]' : 'text-ink-2',
    },
    {
      label: 'Month AI Spend',
      value: `$${metrics.monthCostUsd.toFixed(2)}`,
      sub: `$${metrics.avgCostUsd.toFixed(4)} avg / doc`,
      icon: DollarSign,
      tone: 'text-ink-2',
    },
    {
      label: 'Avg Edited Fields',
      value: metrics.avgHumanEditedFields.toFixed(2),
      sub: 'Human edits / confirm (7d)',
      icon: PenLine,
      tone: 'text-ink-2',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#165144] text-[#D2E3AA] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold font-display text-ink-1">
                Super Admin Control Portal
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                {adminEmail}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-ink-3">
              Platform-wide governance across companies, user accounts, billing approvals, OCR queues, cron schedules, and audit trails.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={runningCron}
            onClick={() => void triggerDailyCron()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-xs font-semibold text-ink-1 transition-colors disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
            <span>{runningCron ? 'Running Cron...' : 'Run Daily Cron'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void checkHealth();
              router.refresh();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] text-xs font-semibold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {showFreeTierWarning && (
        <div
          role="alert"
          className="rounded-xl border border-[#DD5555]/40 bg-[#DD5555]/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 font-medium flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#DD5555]" />
          <span>Free-tier AI key in use: do not process real customer documents.</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#DD5555]/40 bg-[#DD5555]/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-[#DD5555]" />
          <span>{error}</span>
        </div>
      )}

      {cronResult && (
        <div className="rounded-xl border border-[#41B784]/40 bg-[#41B784]/10 px-4 py-3 text-xs text-ink-1 space-y-1">
          <div className="font-semibold text-[#165144] dark:text-[#41B784]">
            Daily Cron Execution Output
          </div>
          <code className="block font-mono text-[11px] break-all text-ink-2">{cronResult}</code>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Super Admin sections"
        className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612]'
                  : 'bg-surface-1 border border-line text-ink-2 hover:text-ink-1 hover:bg-surface-2'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active ? 'bg-white/20 dark:bg-black/15' : 'bg-surface-2 text-ink-2'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: OVERVIEW & HEALTH                                          */}
      {/* ================================================================= */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div
                  key={k.label}
                  className="rounded-2xl bg-surface-1 border border-line p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-ink-3 truncate">{k.label}</span>
                    <Icon className={`w-4 h-4 shrink-0 ${k.tone}`} />
                  </div>
                  <div className={`text-2xl font-bold font-mono ${k.tone}`}>{k.value}</div>
                  <div className="text-[11px] text-ink-3 truncate">{k.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Live Runtime Health Probe */}
          <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <h2 className="text-sm font-semibold text-ink-1">Live Infrastructure Health</h2>
                {health && (
                  <span className="text-[11px] font-mono text-ink-3">
                    · checked {health.checkedAt} BST
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={checkingHealth}
                onClick={() => void checkHealth()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-1 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                <span>Probe /api/health</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  label: 'Platform Status',
                  ok: health?.ok ?? false,
                  detail: health ? (health.ok ? 'Operational' : 'Degraded') : 'Checking...',
                  icon: Activity,
                },
                {
                  label: 'Supabase Postgres',
                  ok: health?.db ?? false,
                  detail: health ? (health.db ? 'Connected' : 'Unreachable') : 'Checking...',
                  icon: Database,
                },
                {
                  label: 'FastAPI OCR Worker',
                  ok: health?.worker ?? false,
                  detail: health
                    ? health.worker
                      ? 'Healthy (eng+ben)'
                      : 'Not connected yet'
                    : 'Checking...',
                  icon: Cpu,
                },
              ].map((svc) => {
                const Icon = svc.icon;
                return (
                  <div
                    key={svc.label}
                    className="rounded-xl bg-surface-2/70 border border-line p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-ink-3 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink-1 truncate">{svc.label}</div>
                        <div className="text-[11px] text-ink-3 truncate">{svc.detail}</div>
                      </div>
                    </div>
                    {health ? (
                      svc.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-[#41B784] shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#DD5555] shrink-0" />
                      )
                    ) : (
                      <span className="text-[10px] font-mono text-ink-3">...</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Environment & Integrations Readiness Matrix */}
          <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink-1">
                  Integrations &amp; Environment Readiness
                </h2>
                <p className="text-xs text-ink-3 mt-0.5">
                  Server-verified configuration status (secret values are never exposed to the browser).
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-ink-2">
                {integrations.filter((i) => i.configured).length}/{integrations.length} active
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {integrations.map((item) => (
                <div
                  key={item.name}
                  className="rounded-xl bg-surface-2/60 border border-line p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-1 leading-snug">
                      {item.name}
                    </span>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase ${
                        item.configured
                          ? 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                          : 'bg-surface-1 border border-line text-ink-3'
                      }`}
                    >
                      {item.configured ? 'Live' : 'Unset'}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-3 font-mono">{item.detail}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: COMPANIES & PLANS                                          */}
      {/* ================================================================= */}
      {tab === 'companies' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <h2 className="text-sm font-semibold text-ink-1">
                Tenant Companies ({filteredCompanies.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={companyQuery}
                  onChange={(e) => setCompanyQuery(e.target.value)}
                  placeholder="Filter company..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-surface-1 border border-line-strong text-xs text-ink-1"
                />
              </div>
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                aria-label="Filter by plan"
                className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1"
              >
                <option value="all">All plans</option>
                <option value="pilot">Pilot</option>
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Company</th>
                  <th className="text-left px-4 py-3 font-medium">Plan</th>
                  <th className="text-left px-4 py-3 font-medium">Expires</th>
                  <th className="text-right px-4 py-3 font-medium">Seats</th>
                  <th className="text-right px-4 py-3 font-medium">Month Ships / Docs</th>
                  <th className="text-left px-4 py-3 font-medium">Extend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredCompanies.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-3">
                      No companies match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredCompanies.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-ink-1">{c.name}</div>
                        <div className="text-[11px] text-ink-3 font-mono">
                          {c.country} · joined {formatDhakaDate(c.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Plan for ${c.name}`}
                          disabled={busyId === c.id}
                          value={c.plan}
                          onChange={(e) => void updatePlan(c.id, e.target.value)}
                          className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1 capitalize"
                        >
                          <option value="pilot">Pilot</option>
                          <option value="starter">Starter</option>
                          <option value="growth">Growth</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-ink-2">
                        {c.plan_expires_at ? formatDhakaDate(c.plan_expires_at) : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-ink-2">
                        {c.members_count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-ink-2">
                        {c.shipments_this_month} / {c.docs_this_month}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void updatePlan(c.id, c.plan, 30)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-2.5 py-1.5 text-ink-1 transition-colors"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                          <span>+30d</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 3: USERS & ROLES                                              */}
      {/* ================================================================= */}
      {tab === 'users' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <h2 className="text-sm font-semibold text-ink-1">
                Registered Accounts ({filteredUsers.length})
              </h2>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search email, name, company..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-surface-1 border border-line-strong text-xs text-ink-1 w-60"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">User</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Workspaces &amp; Roles</th>
                  <th className="text-left px-4 py-3 font-medium">Joined</th>
                  <th className="text-left px-4 py-3 font-medium">Last Sign-in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink-3">
                      No registered users found yet.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-ink-1">{u.email}</div>
                        {u.full_name && (
                          <div className="text-[11px] text-ink-3 font-bengali">{u.full_name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                            u.email_confirmed
                              ? 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                              : 'bg-[#EFC352]/18 text-amber-800 dark:text-[#EFC352]'
                          }`}
                        >
                          {u.email_confirmed ? 'Verified' : 'Unverified'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {u.memberships.length === 0 ? (
                          <span className="text-ink-3">Onboarding pending</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {u.memberships.map((m, i) => (
                              <span
                                key={`${u.id}-${i}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 border border-line text-[11px] text-ink-2"
                              >
                                <span className="font-medium text-ink-1">{m.companyName}</span>
                                <span className="text-ink-3">·</span>
                                <span className="uppercase font-mono text-[10px]">{m.role}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-ink-3">
                        {formatDhakaDate(u.created_at)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-ink-3">
                        {u.last_sign_in_at ? formatDhakaDate(u.last_sign_in_at) : 'Never'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 4: BILLING INVOICES & UPGRADE REQUESTS                        */}
      {/* ================================================================= */}
      {tab === 'billing' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <h2 className="text-sm font-semibold text-ink-1">
                  Billing &amp; Proforma Invoices ({invoices.length})
                </h2>
              </div>
              <span className="text-xs text-ink-3">
                Marking an invoice Paid auto-upgrades the company plan (+30 days)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Invoice #</th>
                    <th className="text-left px-4 py-3 font-medium">Company</th>
                    <th className="text-left px-4 py-3 font-medium">Plan &amp; Method</th>
                    <th className="text-right px-4 py-3 font-medium">Amount</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-ink-3">
                        No billing invoices issued yet.
                      </td>
                    </tr>
                  ) : (
                    invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-surface-2/40">
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/settings/invoices/${inv.id}`}
                            className="font-mono font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
                          >
                            {inv.invoice_number}
                          </Link>
                          <div className="text-[11px] text-ink-3 font-mono">
                            {formatDhakaDate(inv.issued_at)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-ink-1">{inv.company_name}</td>
                        <td className="px-4 py-3.5">
                          <span className="capitalize font-semibold text-ink-1">{inv.plan}</span>
                          <span className="text-ink-3"> · {inv.payment_method.replace('_', ' ')}</span>
                          {inv.payment_reference && (
                            <div className="text-[11px] font-mono text-ink-3">
                              Ref: {inv.payment_reference}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-ink-1">
                          {formatMoney(inv.amount, inv.currency)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                              inv.status === 'paid'
                                ? 'bg-[#41B784]/15 text-[#165144] dark:text-[#41B784]'
                                : inv.status === 'cancelled'
                                  ? 'bg-[#DD5555]/12 text-[#DD5555]'
                                  : 'bg-[#EFC352]/18 text-amber-800 dark:text-[#EFC352]'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {inv.status !== 'paid' && (
                              <button
                                type="button"
                                disabled={busyId === inv.id}
                                onClick={() => void updateInvoiceStatus(inv.id, 'paid')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-[11px] transition-colors disabled:opacity-50"
                              >
                                Mark Paid &amp; Upgrade
                              </button>
                            )}
                            {inv.status === 'pending' && (
                              <button
                                type="button"
                                disabled={busyId === inv.id}
                                onClick={() => void updateInvoiceStatus(inv.id, 'cancelled')}
                                className="px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-2 text-[11px] font-medium transition-colors disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Upgrade requests */}
          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
              <ArrowUpRight className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <h2 className="text-sm font-semibold text-ink-1">
                Upgrade Requests ({planRequests.length})
              </h2>
            </div>
            {planRequests.length === 0 ? (
              <div className="p-6 text-xs text-ink-3">No upgrade requests yet.</div>
            ) : (
              <div className="divide-y divide-line">
                {planRequests.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-surface-2/40"
                  >
                    <div className="space-y-1">
                      <div className="font-medium text-ink-1 flex items-center gap-1.5">
                        <span>{r.company_name}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-ink-3" />
                        <span className="capitalize text-[#165144] dark:text-[#41B784] font-semibold">
                          {r.requested_plan}
                        </span>
                      </div>
                      {r.message && <p className="text-ink-3">{r.message}</p>}
                      <div className="text-[11px] text-ink-3 font-mono">
                        {formatDhakaDate(r.created_at)}
                      </div>
                    </div>
                    <select
                      aria-label={`Status for ${r.company_name} request`}
                      disabled={busyId === r.id}
                      value={r.status}
                      onChange={(e) => void updateRequestStatus(r.id, e.target.value)}
                      className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1 capitalize"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="done">Done</option>
                      <option value="declined">Declined</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: FAILED OCR JOBS & GLOBAL SHIPMENTS                         */}
      {/* ================================================================= */}
      {tab === 'operations' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-[#DD5555]" />
                <h2 className="text-sm font-semibold text-ink-1">
                  Failed &amp; In-Flight OCR Jobs ({problemDocs.length})
                </h2>
              </div>
              <span className="text-xs text-ink-3">Re-queue stuck or failed extractions</span>
            </div>

            {problemDocs.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-3">
                Zero failed or stuck OCR jobs across all companies.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">File</th>
                      <th className="text-left px-4 py-3 font-medium">Company</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-left px-4 py-3 font-medium">Error Message</th>
                      <th className="text-right px-4 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {problemDocs.map((d) => (
                      <tr key={d.id} className="hover:bg-surface-2/40">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-ink-1">
                            {d.original_filename}
                          </div>
                          <div className="text-[11px] text-ink-3 capitalize">
                            {d.doc_type.replaceAll('_', ' ')} · {formatDhakaDate(d.created_at)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-ink-2">{d.company_name}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                              d.status === 'failed'
                                ? 'bg-[#DD5555]/15 text-[#DD5555]'
                                : 'bg-[#EFC352]/18 text-amber-800 dark:text-[#EFC352]'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-ink-3 max-w-xs truncate">
                          {d.error_message || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => void retryDocument(d.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 text-[11px] font-semibold transition-colors disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry OCR</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
              <Ship className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <h2 className="text-sm font-semibold text-ink-1">
                Recent Global Shipments ({shipments.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Reference</th>
                    <th className="text-left px-4 py-3 font-medium">Company</th>
                    <th className="text-left px-4 py-3 font-medium">Buyer</th>
                    <th className="text-left px-4 py-3 font-medium">Route</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-left px-4 py-3 font-medium">Ship Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shipments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-ink-3">
                        No shipments created yet.
                      </td>
                    </tr>
                  ) : (
                    shipments.map((s) => (
                      <tr key={s.id} className="hover:bg-surface-2/40">
                        <td className="px-4 py-3 font-mono font-semibold text-ink-1">
                          {s.reference}
                        </td>
                        <td className="px-4 py-3 text-ink-2">{s.company_name}</td>
                        <td className="px-4 py-3 text-ink-2 font-bengali">
                          {s.buyer_name || '—'}
                        </td>
                        <td className="px-4 py-3 text-ink-3">
                          {s.port_of_loading || '—'} → {s.port_of_discharge || '—'}
                        </td>
                        <td className="px-4 py-3 capitalize font-mono text-ink-2">
                          {s.status.replaceAll('_', ' ')}
                        </td>
                        <td className="px-4 py-3 font-mono text-ink-3">
                          {s.planned_ship_date ? formatDhakaDate(s.planned_ship_date) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: TESTING & SANDBOX PANEL (ADMIN INTERNAL WORKSPACES)        */}
      {/* ================================================================= */}
      {tab === 'sandbox' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <FlaskConical className="w-4 h-4 text-[#165144] dark:text-[#41B784] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-ink-1">
                  Admin Testing &amp; Sandbox Panel ({sandboxCompanies.length})
                </h2>
                <p className="text-xs text-ink-3 mt-0.5">
                  Admin-owned test workspaces are isolated here so they never pollute the Customer Companies list.
                </p>
              </div>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Test Workspace</span>
            </Link>
          </div>

          {sandboxCompanies.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="text-sm font-semibold text-ink-1">
                No admin test workspaces created
              </div>
              <p className="text-xs text-ink-3 max-w-md mx-auto">
                Your Super Admin account runs cleanly without a company. Create a disposable test workspace only when you want to test shipment intake, OCR scanning, or BondIQ flows.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {sandboxCompanies.map((c) => (
                <div
                  key={c.id}
                  className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 hover:bg-surface-2/40"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink-1">{c.name}</span>
                      <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-[10px] font-mono uppercase text-ink-3">
                        Internal Test · {c.plan}
                      </span>
                    </div>
                    <div className="text-xs text-ink-3 font-mono">
                      Created {formatDhakaDate(c.created_at)} · {c.shipments_this_month} shipments ·{' '}
                      {c.docs_this_month} docs this month
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void openSandboxWorkspace(c.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-1 border border-line-strong text-xs font-semibold text-ink-1 transition-colors"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                      <span>Open Test Workspace</span>
                    </button>

                    {confirmDeleteId === c.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void deleteSandboxCompany(c.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#DD5555] hover:bg-rose-600 text-white text-xs font-semibold transition-colors"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-line text-xs text-ink-3 hover:text-ink-1"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DD5555]/35 bg-[#DD5555]/10 hover:bg-[#DD5555]/20 text-[#DD5555] text-xs font-semibold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 7: GLOBAL AUDIT LOG                                           */}
      {/* ================================================================= */}
      {tab === 'audit' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
              <h2 className="text-sm font-semibold text-ink-1">
                Cross-Tenant Audit Stream ({filteredAudits.length})
              </h2>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Filter action, company, entity..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-surface-1 border border-line-strong text-xs text-ink-1 w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Timestamp</th>
                  <th className="text-left px-4 py-3 font-medium">Company</th>
                  <th className="text-left px-4 py-3 font-medium">Action</th>
                  <th className="text-left px-4 py-3 font-medium">Entity</th>
                  <th className="text-left px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink-3">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredAudits.map((a) => (
                    <tr key={a.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3 font-mono text-ink-3 whitespace-nowrap">
                        {formatDhakaDate(a.created_at)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink-1">{a.company_name}</td>
                      <td className="px-4 py-3 font-mono text-[#165144] dark:text-[#41B784]">
                        {a.action}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-2">{a.entity}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-3 max-w-md truncate">
                        {a.after_preview || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
