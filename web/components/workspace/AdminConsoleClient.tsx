'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Cpu,
  CreditCard,
  Database,
  DollarSign,
  Download,
  FileCheck2,
  FileWarning,
  FlaskConical,
  History,
  Inbox,
  LayoutDashboard,
  PenLine,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  Settings2,
  ShieldCheck,
  Ship,
  SlidersHorizontal,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import AdminSideNav, { type AdminNavGroup } from '@/components/admin/AdminSideNav';
import AdminOverviewDashboard, {
  type CategoryBarItem,
  type OverviewKpiCard,
  type RecentOrderItem,
  type TrendPoint,
} from '@/components/admin/AdminOverviewDashboard';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { useToast } from '@/components/domain/ToastContext';
import { useRealtime } from '@/components/workspace/RealtimeProvider';
import {
  CompanyEditorDrawer,
  CreateCompanyModal,
  UserAccessDrawer,
} from './AdminManagementDrawers';

export interface AdminCompanyMember {
  userId: string;
  email: string;
  fullName: string | null;
  role: string;
}

export interface AdminCompanyRow {
  id: string;
  name: string;
  legal_name: string | null;
  country: string;
  plan: string;
  plan_expires_at: string | null;
  preferred_locale: 'en' | 'bn';
  billing_email: string | null;
  bin_vat_number: string | null;
  whatsapp_phone: string | null;
  whatsapp_alerts_enabled: boolean;
  email_digest_enabled: boolean;
  created_at: string;
  members_count: number;
  members: AdminCompanyMember[];
  docs_this_month: number;
  shipments_this_month: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  email_confirmed: boolean;
  suspended: boolean;
  is_platform_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  memberships: Array<{ companyId: string; companyName: string; role: string }>;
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
  notes: string | null;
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

export interface AdminDocPipeline {
  confirmed: number;
  needs_review: number;
  in_flight: number;
  failed: number;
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

const SHIPMENT_STATUS_OPTIONS = [
  'draft',
  'in_progress',
  'ready_to_ship',
  'shipped',
  'closed',
] as const;

function csvEscape(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default function AdminConsoleClient({
  initialTab,
  adminUserId,
  adminEmail,
  companies: initialCompanies,
  sandboxCompanies: initialSandboxCompanies = [],
  users: initialUsers,
  invoices: initialInvoices,
  planRequests: initialRequests,
  problemDocs: initialProblemDocs,
  shipments: initialShipments,
  audits,
  integrations,
  docPipeline,
  metrics,
  showFreeTierWarning,
}: {
  initialTab?: string;
  adminUserId: string;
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
  docPipeline: AdminDocPipeline;
  metrics: AdminMetrics;
  showFreeTierWarning: boolean;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const { status: realtimeStatus } = useRealtime();

  const validTabs: AdminTab[] = [
    'overview',
    'companies',
    'users',
    'billing',
    'operations',
    'sandbox',
    'audit',
  ];
  const resolvedInitialTab: AdminTab =
    initialTab && validTabs.includes(initialTab as AdminTab)
      ? (initialTab as AdminTab)
      : 'overview';
  const [tab, setTab] = useState<AdminTab>(resolvedInitialTab);

  // Switch tab live whenever ?tab=... changes (including clicking notifications while already on /admin)
  useEffect(() => {
    if (initialTab && validTabs.includes(initialTab as AdminTab)) {
      setTab(initialTab as AdminTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab]);
  const [companies, setCompanies] = useState(initialCompanies);
  const [sandboxCompanies, setSandboxCompanies] = useState(initialSandboxCompanies);
  const [users, setUsers] = useState(initialUsers);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [planRequests, setPlanRequests] = useState(initialRequests);
  const [problemDocs, setProblemDocs] = useState(initialProblemDocs);
  const [shipments, setShipments] = useState(initialShipments);

  // Keep client state synced when server props refresh after drawer mutations
  useEffect(() => setCompanies(initialCompanies), [initialCompanies]);
  useEffect(() => setSandboxCompanies(initialSandboxCompanies), [initialSandboxCompanies]);
  useEffect(() => setUsers(initialUsers), [initialUsers]);
  useEffect(() => setInvoices(initialInvoices), [initialInvoices]);
  useEffect(() => setPlanRequests(initialRequests), [initialRequests]);
  useEffect(() => setProblemDocs(initialProblemDocs), [initialProblemDocs]);
  useEffect(() => setShipments(initialShipments), [initialShipments]);

  // Drawers & Modals
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [companyQuery, setCompanyQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<
    'all' | 'verified' | 'unverified' | 'suspended'
  >('all');
  const [auditQuery, setAuditQuery] = useState('');

  // System health & cron state
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [cronResult, setCronResult] = useState<string | null>(null);

  const allCompanies = useMemo(
    () => [...companies, ...sandboxCompanies],
    [companies, sandboxCompanies]
  );

  const editingCompany = useMemo(
    () => (editingCompanyId ? allCompanies.find((c) => c.id === editingCompanyId) ?? null : null),
    [allCompanies, editingCompanyId]
  );

  const editingUser = useMemo(
    () => (editingUserId ? users.find((u) => u.id === editingUserId) ?? null : null),
    [users, editingUserId]
  );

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

  async function updateShipmentStatus(shipmentId: string, status: string) {
    setBusyId(shipmentId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/shipments/${encodeURIComponent(shipmentId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not override shipment status.');
        return;
      }
      setShipments((prev) => prev.map((s) => (s.id === shipmentId ? { ...s, status } : s)));
      notify(`Shipment status set to ${status.replaceAll('_', ' ')}`, 'success');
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
      return (
        c.name.toLowerCase().includes(q) ||
        (c.legal_name ?? '').toLowerCase().includes(q) ||
        (c.bin_vat_number ?? '').toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [companies, companyQuery, planFilter]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userStatusFilter === 'verified' && (!u.email_confirmed || u.suspended)) return false;
      if (userStatusFilter === 'unverified' && u.email_confirmed) return false;
      if (userStatusFilter === 'suspended' && !u.suspended) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? '').toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q) ||
        u.memberships.some((m) => m.companyName.toLowerCase().includes(q))
      );
    });
  }, [users, userQuery, userStatusFilter]);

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

  function exportAuditsCsv() {
    const headers = ['Timestamp', 'Company', 'Action', 'Entity', 'Entity ID', 'Details'];
    const lines = [
      headers.map(csvEscape).join(','),
      ...filteredAudits.map((a) =>
        [
          formatDhakaDate(a.created_at),
          a.company_name,
          a.action,
          a.entity,
          a.entity_id ?? '',
          a.after_preview ?? '',
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `exportops-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredAudits.length} audit events to CSV`, 'success');
  }

  // Overview analytics aggregations
  const planDistribution = useMemo(() => {
    const counts: Record<string, number> = {
      pilot: 0,
      starter: 0,
      growth: 0,
      enterprise: 0,
    };
    for (const c of companies) {
      counts[c.plan] = (counts[c.plan] ?? 0) + 1;
    }
    const total = Math.max(companies.length, 1);
    return (['pilot', 'starter', 'growth', 'enterprise'] as const).map((plan) => ({
      plan,
      count: counts[plan] ?? 0,
      pct: Math.round(((counts[plan] ?? 0) / total) * 100),
    }));
  }, [companies]);

  const billingSummary = useMemo(() => {
    let paidBdt = 0;
    let paidUsd = 0;
    let pendingCount = 0;
    for (const inv of invoices) {
      if (inv.status === 'paid') {
        if (inv.currency.toUpperCase() === 'USD') paidUsd += inv.amount;
        else paidBdt += inv.amount;
      } else if (inv.status === 'pending') {
        pendingCount += 1;
      }
    }
    return { paidBdt, paidUsd, pendingCount };
  }, [invoices]);

  const totalPipelineDocs = Math.max(
    docPipeline.confirmed + docPipeline.needs_review + docPipeline.in_flight + docPipeline.failed,
    1
  );

  const openInquiriesCount =
    invoices.filter((i) => i.status === 'pending').length +
    planRequests.filter((r) => r.status === 'new').length;
  const failedDocsCount = problemDocs.filter((d) => d.status === 'failed').length;

  // Two-level pinned left navigation for Super Admin (headings + 1-2 word items with icons)
  const navGroups: AdminNavGroup[] = [
    {
      id: 'inbox',
      heading: 'Inbox',
      items: [
        {
          id: 'billing',
          label: 'Inquiries',
          icon: Inbox,
          href: '/admin?tab=billing',
          openCount: openInquiriesCount,
        },
        {
          id: 'operations',
          label: 'Shipments',
          icon: Ship,
          href: '/admin?tab=operations',
          openCount: failedDocsCount,
        },
      ],
    },
    {
      id: 'customers',
      heading: 'Customers',
      items: [
        {
          id: 'companies',
          label: 'Companies',
          icon: Building2,
          href: '/admin?tab=companies',
        },
        {
          id: 'users',
          label: 'Members',
          icon: Users,
          href: '/admin?tab=users',
        },
      ],
    },
    {
      id: 'other',
      heading: 'Other',
      items: [
        {
          id: 'overview',
          label: 'Overview',
          icon: LayoutDashboard,
          href: '/admin?tab=overview',
        },
        {
          id: 'audit',
          label: 'Reports',
          icon: BarChart3,
          href: '/admin?tab=audit',
        },
        {
          id: 'sandbox',
          label: 'Settings',
          icon: Settings,
          href: '/admin?tab=sandbox',
        },
      ],
    },
  ];

  const flatNavItems = navGroups.flatMap((g) => g.items);

  const handleSelectSection = useCallback(
    (id: string) => {
      if (validTabs.includes(id as AdminTab)) {
        setTab(id as AdminTab);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const SECTION_HEADINGS: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Dashboard',
      subtitle:
        'Live billing trend, tenant growth, infrastructure readiness, and extraction quality across ExportOps.',
    },
    billing: {
      title: 'Inquiries & Billing',
      subtitle:
        'Review plan upgrade requests, approve pending invoices, and confirm settlements.',
    },
    operations: {
      title: 'Shipments & OCR Jobs',
      subtitle:
        'Inspect failed OCR extractions, retry worker jobs, and monitor active shipments.',
    },
    companies: {
      title: 'Companies',
      subtitle:
        'Provision customer workspaces, adjust plan limits, and manage company billing details.',
    },
    users: {
      title: 'Members',
      subtitle:
        'Manage registered user accounts, verification status, workspace roles, and access.',
    },
    audit: {
      title: 'Reports & Audit Log',
      subtitle:
        'Filter immutable platform audit events and export compliance reports to CSV.',
    },
    sandbox: {
      title: 'Settings & Sandbox',
      subtitle:
        'Manage internal testing sandboxes, scheduled daily cron jobs, and system controls.',
    },
  };

  const activeHeading = SECTION_HEADINGS[tab];

  // Live overview dashboard series derived from real invoices, users, and companies (Asia/Dhaka)
  const overviewData = useMemo(() => {
    const now = new Date();
    const monthName = now.toLocaleString('en-US', { month: 'short', timeZone: 'Asia/Dhaka' });
    const dayNum = Number(
      now.toLocaleString('en-US', { day: 'numeric', timeZone: 'Asia/Dhaka' }),
    );
    const periodLabel = `${monthName} 1 to ${monthName} ${dayNum}`;

    const totalSalesUsd = invoices
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + (i.currency.toUpperCase() === 'USD' ? i.amount : i.amount / 120), 0);
    const totalOrders = invoices.length;
    const avgOrderUsd = totalOrders > 0 ? totalSalesUsd / totalOrders : 0;
    const recent30dMs = Date.now() - 30 * 86_400_000;
    const prev60dMs = Date.now() - 60 * 86_400_000;
    const newMembers30d = users.filter((u) => Date.parse(u.created_at) >= recent30dMs).length;
    const prevMembers30d = users.filter((u) => {
      const ts = Date.parse(u.created_at);
      return ts >= prev60dMs && ts < recent30dMs;
    }).length;
    const memberDeltaPct =
      prevMembers30d > 0
        ? Math.round(((newMembers30d - prevMembers30d) / prevMembers30d) * 100)
        : newMembers30d > 0
          ? 100
          : 0;

    // 7-day trend buckets ending today
    const trendPoints: TrendPoint[] = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86_400_000);
      const dayKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'Asia/Dhaka',
      });
      const dayTotal = invoices
        .filter((inv) => inv.issued_at.slice(0, 10) === dayKey)
        .reduce(
          (sum, inv) =>
            sum + (inv.currency.toUpperCase() === 'USD' ? inv.amount : inv.amount / 120),
          0,
        );
      return {
        label,
        value: Math.round(dayTotal),
        formattedValue: formatMoney(dayTotal, 'USD'),
      };
    });

    const salesSpark = trendPoints.map((p) => p.value);
    const orderSpark = Array.from({ length: 7 }, (_, i) => {
      const dayKey = new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10);
      return invoices.filter((inv) => inv.issued_at.slice(0, 10) === dayKey).length;
    });
    const memberSpark = Array.from({ length: 7 }, (_, i) => {
      const dayKey = new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10);
      return users.filter((u) => u.created_at.slice(0, 10) === dayKey).length;
    });

    const failureBad = metrics.failedDocs > 0;
    const kpiCards: OverviewKpiCard[] = [
      {
        id: 'sales',
        label: 'Sales',
        value: formatMoney(totalSalesUsd, 'USD'),
        direction: totalSalesUsd > 0 ? 'up' : 'flat',
        sentiment: totalSalesUsd > 0 ? 'good' : 'neutral',
        changeText:
          billingSummary.paidBdt > 0
            ? `${formatMoney(billingSummary.paidBdt, 'BDT')} settled in BDT`
            : 'Settled paid invoices',
        sparkline: salesSpark,
      },
      {
        id: 'orders',
        label: 'Orders',
        value: `${totalOrders}`,
        direction: billingSummary.pendingCount > 0 ? 'up' : 'flat',
        sentiment: billingSummary.pendingCount > 0 ? 'good' : 'neutral',
        changeText: `${billingSummary.pendingCount} pending settlement`,
        sparkline: orderSpark,
      },
      {
        id: 'aov',
        label: 'Average order value',
        value: formatMoney(avgOrderUsd, 'USD'),
        direction: failureBad ? 'down' : 'up',
        sentiment: failureBad ? 'bad' : 'good',
        changeText: failureBad
          ? `${metrics.failedDocs} failed OCR jobs need retry`
          : `${metrics.totalDocsProcessed} docs processed cleanly`,
        sparkline: salesSpark.map((v, idx) => (orderSpark[idx] > 0 ? Math.round(v / orderSpark[idx]) : 0)),
      },
      {
        id: 'members',
        label: 'New members',
        value: `${newMembers30d}`,
        direction: memberDeltaPct > 0 ? 'up' : memberDeltaPct < 0 ? 'down' : 'flat',
        sentiment: memberDeltaPct > 0 ? 'good' : memberDeltaPct < 0 ? 'bad' : 'neutral',
        changeText:
          memberDeltaPct > 0
            ? `Up ${memberDeltaPct}% from last month`
            : memberDeltaPct < 0
              ? `Down ${Math.abs(memberDeltaPct)}% from last month`
              : 'Flat from last month',
        sparkline: memberSpark,
      },
    ];

    const planTotals = (['starter', 'growth', 'enterprise', 'pilot'] as const).map((plan) => {
      const planCount = companies.filter((c) => c.plan === plan).length;
      const planRevenue = invoices
        .filter((inv) => inv.plan === plan && inv.status === 'paid')
        .reduce(
          (sum, inv) =>
            sum + (inv.currency.toUpperCase() === 'USD' ? inv.amount : inv.amount / 120),
          0,
        );
      return { plan, planCount, planRevenue };
    });
    const totalPlanRev = planTotals.reduce((s, r) => s + r.planRevenue, 0);
    const totalPlanCompanies = Math.max(companies.length, 1);

    const categories: CategoryBarItem[] = planTotals.map((row) => ({
      id: row.plan,
      label: `${row.plan.charAt(0).toUpperCase()}${row.plan.slice(1)} plan`,
      value: totalPlanRev > 0 ? row.planRevenue : row.planCount,
      formattedValue:
        totalPlanRev > 0
          ? formatMoney(row.planRevenue, 'USD')
          : `${row.planCount} ${row.planCount === 1 ? 'company' : 'companies'}`,
      sharePct:
        totalPlanRev > 0
          ? Math.round((row.planRevenue / totalPlanRev) * 100)
          : Math.round((row.planCount / totalPlanCompanies) * 100),
    }));

    const recentOrders: RecentOrderItem[] = invoices.slice(0, 5).map((inv) => ({
      id: inv.id,
      reference: inv.invoice_number,
      customer: inv.company_name,
      date: formatDhakaDate(inv.issued_at),
      amount: formatMoney(inv.amount, inv.currency),
      status: inv.status,
      statusTone:
        inv.status === 'paid'
          ? 'good'
          : inv.status === 'pending'
            ? 'warn'
            : inv.status === 'cancelled'
              ? 'bad'
              : 'neutral',
    }));

    return { periodLabel, kpiCards, trendPoints, categories, recentOrders };
  }, [billingSummary.paidBdt, billingSummary.pendingCount, companies, invoices, metrics.failedDocs, metrics.totalDocsProcessed, users]);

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
      value: `${users.length}`,
      sub: `${users.filter((u) => u.suspended).length} suspended`,
      icon: Users,
      tone: 'text-ink-2',
    },
    {
      label: 'Documents Processed',
      value: metrics.totalDocsProcessed.toLocaleString(),
      sub: `${metrics.failedDocs} failed (${metrics.failureRatePct.toFixed(1)}%)`,
      icon: FileCheck2,
      tone: metrics.failedDocs > 0 ? 'text-err' : 'text-brand',
    },
    {
      label: 'Pending Invoices',
      value: `${billingSummary.pendingCount}`,
      sub: `${planRequests.filter((r) => r.status === 'new').length} new plan requests`,
      icon: CreditCard,
      tone:
        billingSummary.pendingCount > 0 ? 'text-warn' : 'text-ink-2',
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
    <div className="flex min-h-[calc(100vh-3.5rem)] w-full">
      {/* Pinned 224px left Admin side navigation (desktop) */}
      <AdminSideNav
        groups={navGroups}
        activeId={tab}
        onSelect={handleSelectSection}
        brandTitle="Admin"
        brandHref="/admin"
        className="hidden lg:flex top-14 h-[calc(100vh-3.5rem)]"
        footer={
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-2 hover:bg-surface-2 hover:text-ink-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
        }
      />

      {/* Right column: page heading & content */}
      <div className="min-w-0 flex-1 max-w-[1280px] mx-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold font-display tracking-[-0.025em] text-ink-1">
                {activeHeading.title}
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                {adminEmail}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase ${
                  realtimeStatus === 'live'
                    ? 'bg-[#41B784]/15 text-brand'
                    : 'bg-surface-2 border border-line text-ink-3'
                }`}
              >
                <Radio className="w-3 h-3" aria-hidden="true" />
                <span>{realtimeStatus === 'live' ? 'Real-Time Live' : realtimeStatus}</span>
              </span>
            </div>
            <p className="text-sm text-ink-3">{activeHeading.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCreateCompanyOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-xs font-semibold text-ink-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>New Company</span>
            </button>
            <button
              type="button"
              disabled={runningCron}
              onClick={() => void triggerDailyCron()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-xs font-semibold text-ink-1 transition-colors disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>{runningCron ? 'Running Cron...' : 'Run Daily Cron'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void checkHealth();
                router.refresh();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Mobile/tablet section strip (< lg) */}
        <nav
          aria-label="Admin sections"
          className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3 lg:hidden"
        >
          {flatNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectSection(item.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  active
                    ? 'bg-[#165144]/10 dark:bg-[#41B784]/15 font-bold text-[#165144] dark:text-[#41B784] border border-[#165144]/35 dark:border-[#41B784]/40'
                    : 'bg-surface-1 border border-line font-medium text-ink-2 hover:text-ink-1 hover:bg-surface-2'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
                {typeof item.openCount === 'number' && item.openCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#165144] dark:bg-[#41B784] text-[10px] font-mono tabular-nums text-white dark:text-[#0B1612]">
                    {item.openCount}
                    <span className="sr-only"> open</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {showFreeTierWarning && (
          <div
            role="alert"
            className="rounded-xl border border-[#DD5555]/40 bg-err-solid/10 px-4 py-3 text-sm text-err dark:text-ink-1 font-medium flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
            <span>Free-tier AI key in use: do not process real customer documents.</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#DD5555]/40 bg-err-solid/10 px-4 py-3 text-sm text-err dark:text-ink-1 flex items-center gap-2.5"
          >
            <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {cronResult && (
          <div className="rounded-xl border border-[#41B784]/40 bg-[#41B784]/10 px-4 py-3 text-xs text-ink-1 space-y-1">
            <div className="font-semibold text-brand">Daily Cron Execution Output</div>
            <code className="block font-mono text-[11px] break-all text-ink-2">{cronResult}</code>
          </div>
        )}

      {/* ================================================================= */}
      {/* TAB 1: OVERVIEW & HEALTH                                          */}
      {/* ================================================================= */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Executive Overview Dashboard: 4 KPI sparkline cards, trend line, category bars, 5 recent orders */}
          <AdminOverviewDashboard
            periodLabel={overviewData.periodLabel}
            kpis={overviewData.kpiCards}
            trendTitle="Sales trend"
            trendPoints={overviewData.trendPoints}
            categoryTitle="Sales by category"
            categories={overviewData.categories}
            recentTitle="Recent orders"
            recentOrders={overviewData.recentOrders}
            viewAllLabel="View all orders"
            onViewAll={() => setTab('billing')}
          />

          {/* Secondary Operational KPI Strip */}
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
                  <div className={`text-2xl font-bold font-mono tabular-nums ${k.tone}`}>{k.value}</div>
                  <div className="text-[11px] text-ink-3 truncate">{k.sub}</div>
                </div>
              );
            })}
          </div>

          {/* 2-Column Platform Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Plan Distribution */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-brand" />
                  <h2 className="text-sm font-semibold text-ink-1">Customer Plan Distribution</h2>
                </div>
                <span className="text-[11px] font-mono text-ink-3">
                  {companies.length} tenants
                </span>
              </div>
              <div className="space-y-3">
                {planDistribution.map((row) => (
                  <div key={row.plan} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize font-medium text-ink-1">{row.plan}</span>
                      <span className="font-mono text-ink-3">
                        {row.count} ({companies.length > 0 ? `${row.pct}%` : '0%'})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full bg-brand"
                        style={{ width: `${companies.length > 0 ? row.pct : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* OCR Document Pipeline */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-brand" />
                  <h2 className="text-sm font-semibold text-ink-1">
                    Document OCR Pipeline &amp; Shipments
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-ink-3">
                  {shipments.length} recent shipments
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: 'Confirmed',
                    count: docPipeline.confirmed,
                    barClass: 'bg-brand',
                  },
                  {
                    label: 'Needs Human Review',
                    count: docPipeline.needs_review,
                    barClass: 'bg-[#EFC352]',
                  },
                  {
                    label: 'Queued / Processing',
                    count: docPipeline.in_flight,
                    barClass: 'bg-ink-3',
                  },
                  {
                    label: 'Failed',
                    count: docPipeline.failed,
                    barClass: 'bg-err-solid',
                  },
                ].map((stage) => {
                  const pct =
                    metrics.totalDocsProcessed > 0
                      ? Math.round((stage.count / totalPipelineDocs) * 100)
                      : 0;
                  return (
                    <div key={stage.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-1">{stage.label}</span>
                        <span className="font-mono text-ink-3">
                          {stage.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                        <div className={`h-full ${stage.barClass}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Live Runtime Health Probe */}
          <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-brand" />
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
                        <XCircle className="w-4 h-4 text-err shrink-0" />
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
                          ? 'bg-[#41B784]/15 text-brand'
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
              <Building2 className="w-4 h-4 text-brand" />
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
                  placeholder="Filter name, BIN, ID..."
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
              <button
                type="button"
                onClick={() => setCreateCompanyOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Company</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line text-[11px] uppercase tracking-[0.05em]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Company</th>
                  <th className="text-left px-4 py-3 font-medium">Plan</th>
                  <th className="text-left px-4 py-3 font-medium">Expires</th>
                  <th className="text-right px-4 py-3 font-medium">Seats</th>
                  <th className="text-right px-4 py-3 font-medium">Ships / Docs (Mo)</th>
                  <th className="text-left px-4 py-3 font-medium">Channels</th>
                  <th className="text-right px-4 py-3 font-medium">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredCompanies.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-ink-3">
                      No customer companies match your filter. Use &ldquo;Create Company&rdquo; to provision a tenant manually.
                    </td>
                  </tr>
                ) : (
                  filteredCompanies.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-ink-1">{c.name}</div>
                        <div className="text-[11px] text-ink-3 font-mono">
                          {c.country}
                          {c.bin_vat_number ? ` · BIN ${c.bin_vat_number}` : ''} · joined{' '}
                          {formatDhakaDate(c.created_at)}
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
                        <div className="flex items-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${
                              c.email_digest_enabled
                                ? 'bg-[#41B784]/15 text-brand'
                                : 'bg-surface-2 text-ink-3'
                            }`}
                          >
                            Mail
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${
                              c.whatsapp_alerts_enabled
                                ? 'bg-[#41B784]/15 text-brand'
                                : 'bg-surface-2 text-ink-3'
                            }`}
                          >
                            WA
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-surface-2 text-ink-3">
                            {c.preferred_locale}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void updatePlan(c.id, c.plan, 30)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-2 py-1.5 text-ink-1 transition-colors"
                            title="Extend plan expiry by 30 days"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-brand" />
                            <span>+30d</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCompanyId(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 px-2.5 py-1.5 font-semibold text-ink-1 transition-colors"
                          >
                            <Settings2 className="w-3.5 h-3.5 text-brand" />
                            <span>Manage</span>
                          </button>
                        </div>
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
      {/* TAB 3: USERS & ACCESS                                             */}
      {/* ================================================================= */}
      {tab === 'users' && (
        <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-brand" />
              <h2 className="text-sm font-semibold text-ink-1">
                Registered Accounts ({filteredUsers.length})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search email, name, phone..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-surface-1 border border-line-strong text-xs text-ink-1 w-full sm:w-56"
                />
              </div>
              <select
                aria-label="Filter users by status"
                value={userStatusFilter}
                onChange={(e) =>
                  setUserStatusFilter(
                    e.target.value as 'all' | 'verified' | 'unverified' | 'suspended'
                  )
                }
                className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1"
              >
                <option value="all">All statuses</option>
                <option value="verified">Active / Verified</option>
                <option value="unverified">Unverified</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line text-[11px] uppercase tracking-[0.05em]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">User</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Workspaces &amp; Roles</th>
                  <th className="text-left px-4 py-3 font-medium">Joined</th>
                  <th className="text-left px-4 py-3 font-medium">Last Sign-in</th>
                  <th className="text-right px-4 py-3 font-medium">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-3">
                      No registered users match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-ink-1">{u.email}</span>
                          {u.is_platform_admin && (
                            <span className="px-1.5 py-0.5 rounded bg-[#165144]/15 text-[#165144] dark:bg-[#41B784]/15 dark:text-[#41B784] text-[10px] font-semibold uppercase">
                              Super Admin
                            </span>
                          )}
                        </div>
                        {(u.full_name || u.phone) && (
                          <div className="text-[11px] text-ink-3 font-bengali">
                            {[u.full_name, u.phone].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.suspended ? (
                          <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-err-solid/15 text-err">
                            Suspended
                          </span>
                        ) : u.email_confirmed ? (
                          <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-[#41B784]/15 text-brand">
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-[#EFC352]/18 text-warn">
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.memberships.length === 0 ? (
                          <span className="text-ink-3">
                            {u.is_platform_admin ? 'Platform-wide governance' : 'No workspace'}
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {u.memberships.map((m) => (
                              <span
                                key={`${u.id}-${m.companyId}`}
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
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingUserId(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 px-2.5 py-1.5 font-semibold text-ink-1 transition-colors"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-brand" />
                          <span>Manage Access</span>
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
      {/* TAB 4: BILLING INVOICES & UPGRADE REQUESTS                        */}
      {/* ================================================================= */}
      {tab === 'billing' && (
        <div className="space-y-6">
          {/* Revenue Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-[11px] font-medium text-ink-3">Collected Revenue (BDT)</div>
              <div className="text-xl font-bold font-mono text-brand">
                {formatMoney(billingSummary.paidBdt, 'BDT')}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-[11px] font-medium text-ink-3">Collected Revenue (USD)</div>
              <div className="text-xl font-bold font-mono text-ink-1">
                {formatMoney(billingSummary.paidUsd, 'USD')}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-1">
              <div className="text-[11px] font-medium text-ink-3">Action Queue</div>
              <div className="text-xl font-bold font-mono text-ink-1">
                {billingSummary.pendingCount} pending ·{' '}
                {planRequests.filter((r) => r.status === 'new').length} requests
              </div>
            </div>
          </div>

          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-brand" />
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
                            className="font-mono font-semibold text-brand hover:underline"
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
                                ? 'bg-[#41B784]/15 text-brand'
                                : inv.status === 'cancelled'
                                  ? 'bg-err-solid/12 text-err'
                                  : 'bg-[#EFC352]/18 text-warn'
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
                                className="px-2.5 py-1.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-[11px] transition-colors disabled:opacity-50"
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
                            {inv.status === 'cancelled' && (
                              <button
                                type="button"
                                disabled={busyId === inv.id}
                                onClick={() => void updateInvoiceStatus(inv.id, 'pending')}
                                className="px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-2 text-[11px] font-medium transition-colors disabled:opacity-50"
                              >
                                Reopen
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
              <ArrowUpRight className="w-4 h-4 text-brand" />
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
                        <span className="capitalize text-brand font-semibold">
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
                <FileWarning className="w-4 h-4 text-err" />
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
                                ? 'bg-err-solid/15 text-err'
                                : 'bg-[#EFC352]/18 text-warn'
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
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ship className="w-4 h-4 text-brand" />
                <h2 className="text-sm font-semibold text-ink-1">
                  Recent Global Shipments ({shipments.length})
                </h2>
              </div>
              <span className="text-xs text-ink-3">
                Super Admin status overrides are recorded in the cross-tenant audit log
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-2/60 text-ink-3 border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Reference</th>
                    <th className="text-left px-4 py-3 font-medium">Company</th>
                    <th className="text-left px-4 py-3 font-medium">Buyer</th>
                    <th className="text-left px-4 py-3 font-medium">Route</th>
                    <th className="text-left px-4 py-3 font-medium">Status Override</th>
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
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Status for ${s.reference}`}
                            disabled={busyId === s.id}
                            value={s.status}
                            onChange={(e) => void updateShipmentStatus(s.id, e.target.value)}
                            className="rounded-lg bg-surface-2 border border-line-strong px-2 py-1 text-xs text-ink-1 capitalize font-mono"
                          >
                            {SHIPMENT_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st.replaceAll('_', ' ')}
                              </option>
                            ))}
                          </select>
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
              <FlaskConical className="w-4 h-4 text-brand mt-0.5 shrink-0" />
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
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
                      <ArrowUpRight className="w-3.5 h-3.5 text-brand" />
                      <span>Open Test Workspace</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingCompanyId(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 text-xs font-semibold text-ink-1 transition-colors"
                    >
                      <Settings2 className="w-3.5 h-3.5 text-brand" />
                      <span>Manage</span>
                    </button>

                    {confirmDeleteId === c.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void deleteSandboxCompany(c.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-err-solid hover:bg-rose-600 text-white text-xs font-semibold transition-colors"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DD5555]/35 bg-err-solid/10 hover:bg-err-solid/20 text-err text-xs font-semibold transition-colors"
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
              <History className="w-4 h-4 text-brand" />
              <h2 className="text-sm font-semibold text-ink-1">
                Cross-Tenant Audit Stream ({filteredAudits.length})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Filter action, company, entity..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-surface-1 border border-line-strong text-xs text-ink-1 w-full sm:w-60"
                />
              </div>
              <button
                type="button"
                disabled={filteredAudits.length === 0}
                onClick={exportAuditsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 text-xs font-semibold text-ink-1 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-2/60 text-ink-3 border-b border-line text-[11px] uppercase tracking-[0.05em]">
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
                      <td className="px-4 py-3 font-mono text-brand">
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

      {/* ================================================================= */}
      {/* MANAGEMENT DRAWERS & PROVISIONING MODAL                           */}
      {/* ================================================================= */}
      <CreateCompanyModal
        open={createCompanyOpen}
        onClose={() => setCreateCompanyOpen(false)}
        onCreated={() => router.refresh()}
      />

      <CompanyEditorDrawer
        company={editingCompany}
        allUsers={users}
        onClose={() => setEditingCompanyId(null)}
        onUpdated={() => router.refresh()}
        onDeleted={(companyId) => {
          setCompanies((prev) => prev.filter((c) => c.id !== companyId));
          setSandboxCompanies((prev) => prev.filter((c) => c.id !== companyId));
          router.refresh();
        }}
      />

      <UserAccessDrawer
        user={editingUser}
        adminUserId={adminUserId}
        allCompanies={allCompanies}
        onClose={() => setEditingUserId(null)}
        onUpdated={() => router.refresh()}
        onDeleted={(userId) => {
          setUsers((prev) => prev.filter((u) => u.id !== userId));
          router.refresh();
        }}
      />
      </div>
    </div>
  );
}
