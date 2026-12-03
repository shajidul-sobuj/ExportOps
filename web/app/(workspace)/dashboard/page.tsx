import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  FileUp,
  FileWarning,
  Landmark,
  ListChecks,
  PackagePlus,
  Radar,
  Scale,
  ScanSearch,
  ShieldAlert,
  Ship,
  Sparkles,
  UserPlus,
  Users,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BalanceBar from '@/components/domain/BalanceBar';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import DashboardCharts from '@/components/workspace/DashboardCharts';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import { DOC_TYPE_LABELS, type DocType, type ShipmentStatus } from '@/lib/documents/constants';

function describeAuditAction(action: string, after: Record<string, unknown> | null): {
  text: string;
  icon: LucideIcon;
  tone: string;
} {
  switch (action) {
    case 'document.confirm':
      return {
        text: `Confirmed document${after?.invoice_number ? ` ${after.invoice_number}` : after?.lc_number ? ` ${after.lc_number}` : ''}`,
        icon: FileCheck2,
        tone: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      };
    case 'document.processed':
      return {
        text: 'AI extraction completed and ready for review',
        icon: Sparkles,
        tone: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
      };
    case 'shipment.create':
      return {
        text: `Created shipment ${after?.reference ?? ''}`.trim(),
        icon: PackagePlus,
        tone: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      };
    case 'lc.updated':
      return {
        text: 'Updated LC terms',
        icon: Landmark,
        tone: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
      };
    case 'lc.closed':
      return {
        text: 'Closed LC',
        icon: Landmark,
        tone: 'text-slate-400 bg-slate-500/10 border-slate-500/25',
      };
    case 'bond.create':
      return {
        text: `Added bond entry ${after?.reference_no ?? ''}`.trim(),
        icon: Scale,
        tone: 'text-teal-400 bg-teal-500/10 border-teal-500/25',
      };
    case 'bond.utilization_override':
      return {
        text: 'Recorded bond utilization with balance override',
        icon: AlertTriangle,
        tone: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
      };
    case 'member.invite':
      return {
        text: `Invited ${after?.email ?? 'a teammate'}`,
        icon: UserPlus,
        tone: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
      };
    case 'company.create':
      return {
        text: 'Created company workspace',
        icon: Building2,
        tone: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      };
    default:
      return {
        text: action.replaceAll('.', ' '),
        icon: Activity,
        tone: 'text-ink-3 bg-surface-2 border-line',
      };
  }
}

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  const [
    { data: shipments },
    { data: openDiscrepancies },
    { data: lcs },
    { data: lcBalances },
    { data: bonds },
    { data: audits },
    { count: memberCount },
    { data: actionDocs },
  ] = await Promise.all([
    supabase
      .from('shipments')
      .select('id, reference, buyer_name, status, planned_ship_date, lc_id, documents ( doc_type, status )')
      .eq('company_id', companyId)
      .order('planned_ship_date', { ascending: true })
      .limit(100),
    supabase
      .from('discrepancies')
      .select('shipment_id, severity, status')
      .eq('company_id', companyId)
      .eq('status', 'open'),
    supabase
      .from('lcs')
      .select('id, lc_number, currency, amount, tol_plus, expiry_date, latest_shipment_date, status')
      .eq('company_id', companyId)
      .eq('status', 'open'),
    supabase.from('lc_balances').select('*').eq('company_id', companyId),
    supabase
      .from('bond_entries')
      .select('id, reference_no, kind, expiry_date, status')
      .eq('company_id', companyId)
      .eq('status', 'open'),
    supabase
      .from('audit_log')
      .select('id, action, after, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('company_id', companyId),
    supabase
      .from('documents')
      .select('id, doc_type, status, original_filename, created_at')
      .eq('company_id', companyId)
      .in('status', ['needs_review', 'failed'])
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const shipmentRows = shipments ?? [];
  const lcRows = lcs ?? [];
  const bondRows = bonds ?? [];

  const errCountByShip = new Map<string, number>();
  const warnCountByShip = new Map<string, number>();
  for (const d of openDiscrepancies ?? []) {
    const sid = String(d.shipment_id);
    if (d.severity === 'error') errCountByShip.set(sid, (errCountByShip.get(sid) ?? 0) + 1);
    if (d.severity === 'warning') warnCountByShip.set(sid, (warnCountByShip.get(sid) ?? 0) + 1);
  }

  const enrichedShipments = shipmentRows.map((s) => {
    const sid = String(s.id);
    const docs = Array.isArray(s.documents) ? s.documents : [];
    const confirmedTypes = new Set(
      docs
        .filter((d) => (d as { status?: string }).status === 'confirmed')
        .map((d) => String((d as { doc_type?: string }).doc_type))
    );
    const missing: string[] = [];
    if (!confirmedTypes.has('invoice')) missing.push('Invoice');
    if (!confirmedTypes.has('packing_list')) missing.push('Packing List');
    const errors = errCountByShip.get(sid) ?? 0;
    const warnings = warnCountByShip.get(sid) ?? 0;
    const daysLeft = daysUntilDhaka(s.planned_ship_date as string | null);
    return {
      id: sid,
      reference: String(s.reference),
      buyer_name: (s.buyer_name as string | null) ?? null,
      status: s.status as ShipmentStatus,
      planned_ship_date: (s.planned_ship_date as string | null) ?? null,
      daysLeft,
      errors,
      warnings,
      missing,
    };
  });

  const activeShipments = enrichedShipments.filter(
    (s) => s.status !== 'shipped' && s.status !== 'closed'
  );
  const shipmentsWithErrors = activeShipments.filter((s) => s.errors > 0);
  const shipmentsMissingDocs = activeShipments.filter((s) => s.missing.length > 0);

  const lcsExpiring14 = lcRows.filter((l) => {
    const d = daysUntilDhaka(l.expiry_date as string | null);
    return d !== null && d <= 14;
  });
  const bondsExpiring14 = bondRows.filter((b) => {
    const d = daysUntilDhaka(b.expiry_date as string | null);
    return d !== null && d <= 14;
  });

  const atRiskShipments = activeShipments
    .filter((s) => s.errors > 0 || s.warnings > 0 || s.missing.length > 0)
    .sort((a, b) => {
      const da = a.daysLeft ?? 9999;
      const db = b.daysLeft ?? 9999;
      if (da !== db) return da - db;
      return b.errors - a.errors;
    })
    .slice(0, 10);

  const deadlines: {
    label: string;
    kind: 'lc' | 'ship' | 'bond';
    date: string;
    daysLeft: number;
    href: string;
  }[] = [];
  for (const l of lcRows) {
    const expD = daysUntilDhaka(l.expiry_date as string | null);
    if (expD !== null && expD <= 30) {
      deadlines.push({
        label: `LC ${l.lc_number} expiry`,
        kind: 'lc',
        date: String(l.expiry_date),
        daysLeft: expD,
        href: `/bonds/lc/${l.id}`,
      });
    }
    const shipD = daysUntilDhaka(l.latest_shipment_date as string | null);
    if (shipD !== null && shipD <= 30) {
      deadlines.push({
        label: `LC ${l.lc_number} latest shipment`,
        kind: 'ship',
        date: String(l.latest_shipment_date),
        daysLeft: shipD,
        href: `/bonds/lc/${l.id}`,
      });
    }
  }
  for (const b of bondRows) {
    const expD = daysUntilDhaka(b.expiry_date as string | null);
    if (expD !== null && expD <= 30) {
      deadlines.push({
        label: `${String(b.kind).toUpperCase()} ${b.reference_no} expiry`,
        kind: 'bond',
        date: String(b.expiry_date),
        daysLeft: expD,
        href: `/bonds/entry/${b.id}`,
      });
    }
  }
  deadlines.sort((a, b) => a.daysLeft - b.daysLeft);

  const lowestLcs = (lcBalances ?? [])
    .map((b) => ({
      id: String(b.lc_id),
      lc_number: String(b.lc_number),
      currency: (b.currency as string | null) ?? 'USD',
      amount: Number(b.amount ?? 0),
      tol_plus: Number(b.tol_plus ?? 0),
      used: Number(b.used ?? 0),
      remaining: Number(b.remaining ?? 0),
    }))
    .sort((a, b) => a.remaining - b.remaining)
    .slice(0, 5);

  const primaryCurrency = lowestLcs[0]?.currency ?? 'USD';
  const portfolioSummary = (lcBalances ?? []).reduce(
    (acc, b) => {
      const amt = Number(b.amount ?? 0);
      const tol = Number(b.tol_plus ?? 0);
      acc.totalLimit += amt;
      acc.totalLimitWithTol += amt * (1 + tol / 100);
      acc.totalUsed += Number(b.used ?? 0);
      acc.openCount += 1;
      return acc;
    },
    { totalLimit: 0, totalLimitWithTol: 0, totalUsed: 0, openCount: 0 }
  );

  const complianceSummary = {
    clearCount: activeShipments.filter((s) => s.errors === 0 && s.warnings === 0).length,
    warningOnlyCount: activeShipments.filter((s) => s.errors === 0 && s.warnings > 0).length,
    errorCount: shipmentsWithErrors.length,
  };

  const pipelineSummary = {
    draft: enrichedShipments.filter((s) => s.status === 'draft').length,
    inProgress: enrichedShipments.filter((s) => s.status === 'in_progress').length,
    readyToShip: enrichedShipments.filter((s) => s.status === 'ready_to_ship').length,
    shippedOrClosed: enrichedShipments.filter(
      (s) => s.status === 'shipped' || s.status === 'closed'
    ).length,
  };

  const isBrandNew = shipmentRows.length === 0 && lcRows.length === 0 && bondRows.length === 0;
  const setupCompletedCount =
    (lcRows.length > 0 ? 1 : 0) +
    (shipmentRows.length > 0 ? 1 : 0) +
    ((memberCount ?? 1) > 1 ? 1 : 0);
  const setupDone = setupCompletedCount === 3;

  // Build Flexport-style "Needs your action" queue (pending reviews, failed docs, open-error shipments)
  const actionQueue: {
    id: string;
    kind: 'review' | 'failed' | 'errors';
    title: string;
    subtitle: string;
    cta: string;
    href: string;
  }[] = [];

  for (const d of actionDocs ?? []) {
    const docTypeLabel = DOC_TYPE_LABELS[d.doc_type as DocType] ?? String(d.doc_type);
    if (d.status === 'failed') {
      actionQueue.push({
        id: `doc-fail-${d.id}`,
        kind: 'failed',
        title: `Extraction failed: ${String(d.original_filename)}`,
        subtitle: `${docTypeLabel} · Uploaded ${formatDhakaDate(String(d.created_at))}`,
        cta: 'Retry / Enter manually',
        href: `/documents/${d.id}/review`,
      });
    } else if (d.status === 'needs_review') {
      actionQueue.push({
        id: `doc-rev-${d.id}`,
        kind: 'review',
        title: `Confirm extracted ${docTypeLabel}: ${String(d.original_filename)}`,
        subtitle: `Waiting for human sign-off · ${formatDhakaDate(String(d.created_at))}`,
        cta: 'Review now',
        href: `/documents/${d.id}/review`,
      });
    }
  }
  for (const s of shipmentsWithErrors.slice(0, 4)) {
    actionQueue.push({
      id: `ship-err-${s.id}`,
      kind: 'errors',
      title: `Resolve ${s.errors} error${s.errors > 1 ? 's' : ''} on ${s.reference}`,
      subtitle: `${s.buyer_name || 'No buyer'} · Planned ship ${formatDhakaDate(s.planned_ship_date)}`,
      cta: 'Inspect findings',
      href: `/shipments/${s.id}`,
    });
  }

  const kpiCards = [
    {
      href: '/shipments',
      label: 'Shipments with open errors',
      count: shipmentsWithErrors.length,
      icon: AlertOctagon,
      tone:
        shipmentsWithErrors.length > 0
          ? {
              border: 'border-rose-500/35 hover:border-rose-400/60',
              iconBox: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
              value: 'text-rose-400',
              badge: 'Action needed',
            }
          : {
              border: 'border-line hover:border-line-strong',
              iconBox: 'bg-surface-2 border-line text-ink-3',
              value: 'text-ink-1',
              badge: 'Clear',
            },
    },
    {
      href: '/bonds',
      label: 'LCs expiring within 14 days',
      count: lcsExpiring14.length,
      icon: Landmark,
      tone:
        lcsExpiring14.length > 0
          ? {
              border: 'border-amber-500/35 hover:border-amber-400/60',
              iconBox: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
              value: 'text-amber-300',
              badge: 'Expiring soon',
            }
          : {
              border: 'border-line hover:border-line-strong',
              iconBox: 'bg-surface-2 border-line text-ink-3',
              value: 'text-ink-1',
              badge: 'On track',
            },
    },
    {
      href: '/bonds',
      label: 'Bonds expiring within 14 days',
      count: bondsExpiring14.length,
      icon: Scale,
      tone:
        bondsExpiring14.length > 0
          ? {
              border: 'border-amber-500/35 hover:border-amber-400/60',
              iconBox: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
              value: 'text-amber-300',
              badge: 'Expiring soon',
            }
          : {
              border: 'border-line hover:border-line-strong',
              iconBox: 'bg-surface-2 border-line text-ink-3',
              value: 'text-ink-1',
              badge: 'On track',
            },
    },
    {
      href: '/shipments',
      label: 'Shipments missing required docs',
      count: shipmentsMissingDocs.length,
      icon: FileWarning,
      tone:
        shipmentsMissingDocs.length > 0
          ? {
              border: 'border-amber-500/35 hover:border-amber-400/60',
              iconBox: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
              value: 'text-amber-300',
              badge: 'Incomplete',
            }
          : {
              border: 'border-line hover:border-line-strong',
              iconBox: 'bg-surface-2 border-line text-ink-3',
              value: 'text-ink-1',
              badge: 'Complete',
            },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Control Tower Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">Control Tower</h1>
            <p className="mt-0.5 text-sm text-ink-3">
              What is at risk this week for{' '}
              <span className="text-ink-1 font-medium">{ctx.activeCompany.name}</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/bonds"
            className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 font-medium text-xs sm:text-sm px-3.5 py-2 transition-colors"
          >
            <FileUp className="w-4 h-4 text-emerald-400" />
            <span>Upload LC</span>
          </Link>
          <Link
            href="/shipments/new"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-4 py-2 transition-colors shadow-[0_0_20px_rgba(16,185,129,0.18)]"
          >
            <PackagePlus className="w-4 h-4" />
            <span>New shipment</span>
          </Link>
        </div>
      </div>

      {/* 1. Attention row (4 KPI cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`group rounded-2xl bg-surface-1 border p-4 sm:p-5 transition-all hover-card-lift ${card.tone.border}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center ${card.tone.iconBox}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-3/60 group-hover:text-ink-1 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <div className={`mt-4 text-3xl font-bold font-mono tracking-tight ${card.tone.value}`}>
                {card.count}
              </div>
              <div className="mt-1 text-xs text-ink-3 leading-snug">{card.label}</div>
            </Link>
          );
        })}
      </div>

      {isBrandNew ? (
        <section className="relative overflow-hidden rounded-2xl bg-surface-1 border border-line-strong p-8 sm:p-10 text-center space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_65%)]"
          />
          <div className="relative space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center shadow-[0_0_28px_rgba(16,185,129,0.2)]">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-semibold font-display text-ink-1">
                Nothing at risk right now. Upload an LC or create a shipment to get started.
              </h2>
              <p className="text-sm text-ink-3 max-w-lg mx-auto">
                Upload a letter of credit or create your first shipment workspace to catch discrepancies across English and বাংলা documents before bank submission.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/bonds"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors"
              >
                <FileUp className="w-4 h-4" />
                <span>Upload an LC</span>
              </Link>
              <Link
                href="/shipments/new"
                className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm px-5 py-2.5 transition-colors"
              >
                <PackagePlus className="w-4 h-4" />
                <span>Create a shipment</span>
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 1a. Executive visual analytics charts */}
          <DashboardCharts
            compliance={complianceSummary}
            lcPortfolio={{
              currency: primaryCurrency,
              ...portfolioSummary,
            }}
            pipeline={pipelineSummary}
          />

          {/* 1b. Needs your action queue */}
          {actionQueue.length > 0 && (
            <section className="rounded-2xl bg-surface-1 border border-amber-500/30 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line bg-amber-500/[0.06] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-300">
                    <ListChecks className="w-3.5 h-3.5" />
                  </span>
                  <span>Needs your action</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-mono text-amber-200">
                    {actionQueue.length}
                  </span>
                </h2>
                <span className="text-[11px] text-ink-3 hidden sm:inline">
                  Prioritised reviews, failed extractions &amp; open errors
                </span>
              </div>
              <div className="divide-y divide-line">
                {actionQueue.slice(0, 6).map((item) => {
                  const Icon =
                    item.kind === 'failed'
                      ? XCircle
                      : item.kind === 'review'
                        ? ScanSearch
                        : AlertOctagon;
                  const iconTone =
                    item.kind === 'review'
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-400';
                  return (
                    <div
                      key={item.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${iconTone}`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-ink-1 truncate">{item.title}</div>
                          <div className="text-xs text-ink-3 truncate mt-0.5">{item.subtitle}</div>
                        </div>
                      </div>
                      <Link
                        href={item.href}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-medium px-3.5 py-2 shrink-0 transition-colors"
                      >
                        <span>{item.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. At-risk shipments */}
          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Ship className="w-3.5 h-3.5" />
                </span>
                <span>At-risk shipments</span>
                {atRiskShipments.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                    {atRiskShipments.length}
                  </span>
                )}
              </h2>
              <Link
                href="/shipments"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {atRiskShipments.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                <p className="text-sm font-medium text-ink-1">
                  All active shipments are clear of open errors and missing documents.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {atRiskShipments.map((s) => (
                  <Link
                    key={s.id}
                    href={`/shipments/${s.id}`}
                    className="group p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono font-semibold text-emerald-400 group-hover:text-emerald-300">
                          {s.reference}
                        </span>
                        <ShipmentStatusChip status={s.status} />
                      </div>
                      <div className="text-xs text-ink-3 flex flex-wrap items-center gap-2 font-bengali">
                        <span>{s.buyer_name || 'No buyer'}</span>
                        <span>&middot;</span>
                        <span className="inline-flex items-center gap-1 font-sans">
                          <CalendarClock className="w-3 h-3" />
                          <span>
                            Ship {formatDhakaDate(s.planned_ship_date)}
                            {s.daysLeft !== null
                              ? s.daysLeft < 0
                                ? ` (${Math.abs(s.daysLeft)}d overdue)`
                                : ` (${s.daysLeft}d)`
                              : ''}
                          </span>
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                      {s.errors > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono">
                          <AlertOctagon className="w-3 h-3" />
                          <span>{s.errors} err</span>
                        </span>
                      )}
                      {s.warnings > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{s.warnings} warn</span>
                        </span>
                      )}
                      {s.missing.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2">
                          <FileWarning className="w-3 h-3 text-amber-400" />
                          <span>Missing: {s.missing.join(', ')}</span>
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-ink-3/60 group-hover:text-ink-1 hidden sm:block" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3. Upcoming deadlines (30 days) */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <CalendarClock className="w-3.5 h-3.5" />
                  </span>
                  <span>Upcoming deadlines (next 30 days)</span>
                </h2>
                <span className="text-[11px] font-mono text-ink-3">{deadlines.length} items</span>
              </div>

              {deadlines.length === 0 ? (
                <div className="py-6 text-center text-xs text-ink-3">
                  No LC or bond deadlines in the next 30 days.
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {deadlines.slice(0, 8).map((d, idx) => {
                    const KindIcon =
                      d.kind === 'lc' ? Landmark : d.kind === 'ship' ? Ship : Scale;
                    const urgency =
                      d.daysLeft < 0
                        ? {
                            chip: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
                            text: `${Math.abs(d.daysLeft)}d overdue`,
                            icon: AlertOctagon,
                          }
                        : d.daysLeft <= 3
                          ? {
                              chip: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
                              text: `${d.daysLeft}d left`,
                              icon: AlertOctagon,
                            }
                          : d.daysLeft <= 14
                            ? {
                                chip: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
                                text: `${d.daysLeft}d left`,
                                icon: AlertTriangle,
                              }
                            : {
                                chip: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
                                text: `${d.daysLeft}d left`,
                                icon: Clock,
                              };
                    const UrgIcon = urgency.icon;

                    return (
                      <Link
                        key={idx}
                        href={d.href}
                        className="group py-3 flex items-center justify-between gap-3 text-xs hover:text-emerald-300 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-surface-2 border border-line flex items-center justify-center text-ink-3 group-hover:text-emerald-400 shrink-0">
                            <KindIcon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink-1 group-hover:text-emerald-300">
                              {d.label}
                            </div>
                            <div className="text-[11px] text-ink-3">{formatDhakaDate(d.date)}</div>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[11px] shrink-0 ${urgency.chip}`}
                        >
                          <UrgIcon className="w-3 h-3" />
                          <span>{urgency.text}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 4. LC balances */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Landmark className="w-3.5 h-3.5" />
                  </span>
                  <span>LC balances (lowest remaining)</span>
                </h2>
                <Link
                  href="/bonds"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  <span>All LCs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {lowestLcs.length === 0 ? (
                <div className="py-6 text-center text-xs text-ink-3">
                  No open LCs tracked yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {lowestLcs.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl bg-surface-2/50 border border-line p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <Link
                          href={`/bonds/lc/${l.id}`}
                          className="font-mono font-semibold text-emerald-400 hover:underline"
                        >
                          {l.lc_number}
                        </Link>
                        <span
                          className={`font-mono font-medium ${
                            l.remaining < 0 ? 'text-rose-400' : 'text-ink-2'
                          }`}
                        >
                          Rem: {formatMoney(l.remaining, l.currency)}
                        </span>
                      </div>
                      <BalanceBar
                        used={l.used}
                        limit={l.amount}
                        toleranceLimit={l.amount * (1 + l.tol_plus / 100)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* 5 & 6. Recent activity + Setup checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-surface-2 border border-line flex items-center justify-center text-ink-2">
              <Activity className="w-3.5 h-3.5" />
            </span>
            <span>Recent activity</span>
          </h2>
          {(audits ?? []).length === 0 ? (
            <p className="text-xs text-ink-3 py-4">No recent activity yet.</p>
          ) : (
            <ul className="divide-y divide-line text-xs">
              {(audits ?? []).map((a) => {
                const desc = describeAuditAction(
                  String(a.action),
                  (a.after as Record<string, unknown> | null) ?? null
                );
                const ActionIcon = desc.icon;
                return (
                  <li key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${desc.tone}`}
                      >
                        <ActionIcon className="w-3 h-3" />
                      </span>
                      <span className="text-ink-2 truncate">{desc.text}</span>
                    </div>
                    <span className="text-ink-3 font-mono text-[11px] shrink-0">
                      {formatDhakaDate(a.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {!setupDone && (
          <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <ListChecks className="w-3.5 h-3.5" />
                </span>
                <span>Setup checklist</span>
              </h2>
              <span className="text-xs font-mono text-emerald-400">
                {setupCompletedCount}/3 done
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${Math.round((setupCompletedCount / 3) * 100)}%` }}
              />
            </div>

            <ul className="space-y-2.5 text-xs">
              <li className="rounded-xl bg-surface-2/60 border border-line px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2.5 text-ink-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      lcRows.length > 0 ? 'text-emerald-400' : 'text-ink-3/40'
                    }`}
                  />
                  <span className={lcRows.length > 0 ? 'line-through text-ink-3' : 'text-ink-1'}>
                    Upload your first LC
                  </span>
                </span>
                {lcRows.length === 0 && (
                  <Link
                    href="/bonds"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    <span>Upload</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </li>
              <li className="rounded-xl bg-surface-2/60 border border-line px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2.5 text-ink-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      shipmentRows.length > 0 ? 'text-emerald-400' : 'text-ink-3/40'
                    }`}
                  />
                  <span
                    className={shipmentRows.length > 0 ? 'line-through text-ink-3' : 'text-ink-1'}
                  >
                    Create your first shipment
                  </span>
                </span>
                {shipmentRows.length === 0 && (
                  <Link
                    href="/shipments/new"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    <span>Create</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </li>
              <li className="rounded-xl bg-surface-2/60 border border-line px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2.5 text-ink-2">
                  <Users
                    className={`w-4 h-4 shrink-0 ${
                      (memberCount ?? 1) > 1 ? 'text-emerald-400' : 'text-ink-3/40'
                    }`}
                  />
                  <span
                    className={(memberCount ?? 1) > 1 ? 'line-through text-ink-3' : 'text-ink-1'}
                  >
                    Invite a teammate
                  </span>
                </span>
                {(memberCount ?? 1) <= 1 && (
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    <span>Invite</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
