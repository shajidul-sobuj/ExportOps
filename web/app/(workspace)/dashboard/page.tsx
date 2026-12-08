import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FileUp,
  FileWarning,
  Landmark,
  PackagePlus,
  Scale,
  ScanSearch,
  ShieldCheck,
  Ship,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import ControlTowerTimeline, {
  type TimelineRowItem,
} from '@/components/workspace/ControlTowerTimeline';
import DashboardCharts from '@/components/workspace/DashboardCharts';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import { DOC_TYPE_LABELS, type DocType, type ShipmentStatus } from '@/lib/documents/constants';

function describeAuditText(action: string, after: Record<string, unknown> | null): string {
  switch (action) {
    case 'document.confirm':
      return `Confirmed document${after?.invoice_number ? ` ${after.invoice_number}` : after?.lc_number ? ` ${after.lc_number}` : ''}`;
    case 'document.processed':
      return 'AI extraction completed and ready for review';
    case 'shipment.create':
      return `Created shipment ${after?.reference ?? ''}`.trim();
    case 'lc.updated':
      return 'Updated LC terms';
    case 'lc.closed':
      return 'Closed LC';
    case 'bond.create':
      return `Added bond entry ${after?.reference_no ?? ''}`.trim();
    case 'bond.utilization_override':
      return 'Recorded bond utilization with balance override';
    case 'member.invite':
      return `Invited ${after?.email ?? 'a teammate'}`;
    case 'billing.invoice_created':
      return `Created invoice ${after?.invoice_number ?? ''}`.trim();
    case 'company.create':
      return 'Created company workspace';
    default:
      return action.replaceAll('.', ' ');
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
      .limit(8),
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
  const readyShipments = activeShipments.filter((s) => s.status === 'ready_to_ship');
  const pendingDocs = actionDocs ?? [];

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
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999) || b.errors - a.errors)
    .slice(0, 8);

  // Build Live Timeline rows (Shipments + LCs + Bonds sorted by urgency)
  const timelineRows: TimelineRowItem[] = [
    ...activeShipments.map((s): TimelineRowItem => ({
      id: s.id,
      label: s.reference,
      subtitle: s.buyer_name || 'Export Shipment',
      kind: 'shipment',
      href: `/shipments/${s.id}`,
      daysLeft: s.daysLeft,
      statusLabel:
        s.errors > 0
          ? `${s.errors} Error${s.errors > 1 ? 's' : ''}`
          : s.status === 'ready_to_ship'
            ? 'Ready to Ship'
            : s.missing.length > 0
              ? 'Missing Docs'
              : 'In Progress',
      pillDetail:
        s.daysLeft === null
          ? 'TBD'
          : s.daysLeft < 0
            ? `${Math.abs(s.daysLeft)}d late`
            : s.daysLeft === 0
              ? 'Today'
              : `${s.daysLeft}d`,
      tone:
        s.errors > 0
          ? 'err'
          : s.status === 'ready_to_ship'
            ? 'ok'
            : 'warn',
    })),
    ...lcRows.map((l): TimelineRowItem => {
      const d = daysUntilDhaka(l.expiry_date as string | null);
      return {
        id: String(l.id),
        label: String(l.lc_number),
        subtitle: `Open LC · ${formatMoney(Number(l.amount ?? 0), String(l.currency ?? 'USD'))}`,
        kind: 'lc',
        href: `/bonds/lc/${l.id}`,
        daysLeft: d,
        statusLabel: d !== null && d <= 7 ? 'LC Expiring' : 'LC Active',
        pillDetail: d === null ? 'Open' : d < 0 ? 'Expired' : `${d}d left`,
        tone: d !== null && d <= 3 ? 'err' : d !== null && d <= 14 ? 'warn' : 'forest',
      };
    }),
    ...bondRows.slice(0, 2).map((b): TimelineRowItem => {
      const d = daysUntilDhaka(b.expiry_date as string | null);
      return {
        id: String(b.id),
        label: String(b.reference_no),
        subtitle: `${String(b.kind).toUpperCase()} Bond Ledger`,
        kind: 'bond',
        href: `/bonds/entry/${b.id}`,
        daysLeft: d,
        statusLabel: d !== null && d <= 14 ? 'Bond Expiring' : 'UD Active',
        pillDetail: d === null ? 'Open' : d < 0 ? 'Expired' : `${d}d left`,
        tone: d !== null && d <= 7 ? 'err' : d !== null && d <= 14 ? 'warn' : 'forest',
      };
    }),
  ].sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

  const nextDeadlineDays = timelineRows.find((r) => r.daysLeft !== null && r.daysLeft >= 0)?.daysLeft ?? null;

  const lcTopBars = (lcBalances ?? [])
    .map((b) => {
      const amount = Number(b.amount ?? 0);
      const tol = Number(b.tol_plus ?? 0);
      const maxLimit = amount * (1 + tol / 100);
      const used = Number(b.used ?? 0);
      const remaining = Number(b.remaining ?? 0);
      const currency = String(b.currency ?? 'USD');
      const pct = amount > 0 ? Math.round((used / amount) * 100) : 0;
      return {
        id: String(b.lc_id),
        lc_number: String(b.lc_number),
        pct,
        overLimit: used > maxLimit,
        remainingLabel:
          remaining < 0
            ? `Over base by ${formatMoney(Math.abs(remaining), currency)}`
            : `${formatMoney(remaining, currency)} remaining`,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const primaryCurrency = String((lcBalances ?? [])[0]?.currency ?? 'USD');
  const portfolioSummary = (lcBalances ?? []).reduce(
    (acc, b) => {
      acc.totalLimit += Number(b.amount ?? 0);
      acc.totalUsed += Number(b.used ?? 0);
      acc.openCount += 1;
      return acc;
    },
    { totalLimit: 0, totalUsed: 0, openCount: 0 }
  );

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

  // Priority "Do First" item (OrchestrateIQ warm highlight card)
  const doFirst =
    shipmentsWithErrors[0]
      ? {
          title: `Resolve ${shipmentsWithErrors[0].errors} LC/doc error${shipmentsWithErrors[0].errors > 1 ? 's' : ''} on ${shipmentsWithErrors[0].reference}`,
          desc: `${shipmentsWithErrors[0].buyer_name || 'Export shipment'} cannot be presented to the bank until open errors are resolved or acknowledged.`,
          pillA: `${shipmentsWithErrors[0].errors} error${shipmentsWithErrors[0].errors > 1 ? 's' : ''}`,
          pillB: '~3 min',
          cta: 'Fix findings now',
          href: `/shipments/${shipmentsWithErrors[0].id}`,
        }
      : pendingDocs[0]
        ? {
            title: `Confirm extracted ${DOC_TYPE_LABELS[pendingDocs[0].doc_type as DocType] ?? 'Document'}`,
            desc: `${String(pendingDocs[0].original_filename)} is waiting for human verification in Review Studio.`,
            pillA: 'Needs review',
            pillB: '~2 min',
            cta: 'Open Review Studio',
            href: `/documents/${pendingDocs[0].id}/review`,
          }
        : lcsExpiring14[0]
          ? {
              title: `Review expiring LC ${String(lcsExpiring14[0].lc_number)}`,
              desc: `Expires ${formatDhakaDate(String(lcsExpiring14[0].expiry_date))} — verify linked shipments and remaining balance.`,
              pillA: 'LC Expiring',
              pillB: 'BondIQ',
              cta: 'Open LC Detail',
              href: `/bonds/lc/${lcsExpiring14[0].id}`,
            }
          : null;

  // 6-Tile Pastel Circular KPI Strip (Executive Dual-Mode Dashboard pattern)
  const sixTiles = [
    {
      label: 'Active Shipments',
      count: activeShipments.length,
      href: '/shipments',
      icon: Ship,
      circle: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
    },
    {
      label: 'Open Errors',
      count: shipmentsWithErrors.length,
      href: '/shipments',
      icon: AlertOctagon,
      circle: 'bg-rose-100 text-[#DD5555] dark:bg-rose-500/20 dark:text-rose-300',
    },
    {
      label: 'Needs Review',
      count: pendingDocs.length,
      href: '/documents',
      icon: ScanSearch,
      circle: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-[#EFC352]',
    },
    {
      label: 'LCs ≤ 14 Days',
      count: lcsExpiring14.length,
      href: '/bonds',
      icon: Landmark,
      circle: 'bg-[#D2E3AA]/70 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]',
    },
    {
      label: 'Bonds ≤ 14 Days',
      count: bondsExpiring14.length,
      href: '/bonds',
      icon: Scale,
      circle: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
    },
    {
      label: 'Bank-Ready',
      count: readyShipments.length,
      href: '/shipments',
      icon: ShieldCheck,
      circle: 'bg-emerald-100 text-[#165144] dark:bg-[#41B784]/20 dark:text-[#41B784]',
    },
  ];

  const userFirstName = (ctx.user.email ?? 'there').split('@')[0].split('.')[0];

  return (
    <div className="space-y-6">
      {/* 1. Compact Brainie Countdown Strip + Top 6-Tile Pastel Circular KPI Row */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 flex-wrap">
            {nextDeadlineDays !== null && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#D2E3AA]/70 dark:bg-[#165144]/50 text-[#165144] dark:text-[#D2E3AA] text-xs font-semibold">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>
                  Next deadline in{' '}
                  <strong className="font-mono">
                    {nextDeadlineDays === 0 ? 'Today' : `${nextDeadlineDays} days`}
                  </strong>
                </span>
              </span>
            )}
            <span className="text-xs text-ink-3">
              {ctx.activeCompany.name} &middot; {formatDhakaDate(new Date().toISOString())}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/documents"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
              <span>Upload document</span>
            </Link>
            <Link
              href="/shipments/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2 transition-colors shadow-sm"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>New shipment</span>
            </Link>
          </div>
        </div>

        <section
          aria-label="Control Tower metrics"
          className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5"
        >
          {sixTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.label}
                href={tile.href}
                className="rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-4 flex flex-col justify-between gap-3 transition-all hover-card-lift"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center ${tile.circle}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs text-ink-3 font-medium truncate">{tile.label}</div>
                  <div className="mt-0.5 text-2xl font-bold font-mono text-ink-1 tabular-nums">
                    {tile.count}
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      </div>

      {/* Brand-New Workspace Empty State (Section 12.4 exact microcopy) */}
      {isBrandNew ? (
        <section className="rounded-3xl bg-surface-1 border border-line p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 text-[#165144] dark:text-[#D2E3AA] flex items-center justify-center mx-auto">
            <Ship className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold font-display text-ink-1">
              Nothing at risk right now. Upload an LC or create a shipment to get started.
            </h2>
            <p className="text-xs text-ink-3">
              You can also load synthetic sample data in Settings to explore all 28 compliance rules.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/shipments/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] text-white font-semibold text-xs px-5 py-2.5"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Create shipment</span>
            </Link>
            <Link
              href="/documents"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 font-semibold text-xs px-5 py-2.5"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload an LC</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* 2. OrchestrateIQ Live Shipment & Deadline Timeline */}
          <ControlTowerTimeline
            companyName={ctx.activeCompany.name}
            rows={timelineRows}
            setupDone={setupCompletedCount}
            setupTotal={3}
            todayLabel={formatDhakaDate(new Date().toISOString())}
            openFindingsCount={(openDiscrepancies ?? []).length}
          />

          {/* 3. 3-Column Executive Analytics Row (LC Bars + Dotted Activities + Pipeline & Rings) */}
          <DashboardCharts
            totalShipments={enrichedShipments.length}
            readyCount={pipelineSummary.readyToShip}
            inProgressCount={pipelineSummary.inProgress}
            draftCount={pipelineSummary.draft}
            shippedCount={pipelineSummary.shippedOrClosed}
            errorShipmentCount={shipmentsWithErrors.length}
            lcTotalLimit={portfolioSummary.totalLimit}
            lcTotalUsed={portfolioSummary.totalUsed}
            lcCurrency={primaryCurrency}
            openLcCount={portfolioSummary.openCount}
            lcTopBars={lcTopBars}
            recentActivities={(audits ?? []).map((a) => ({
              id: String(a.id),
              text: describeAuditText(
                String(a.action),
                (a.after as Record<string, unknown> | null) ?? null
              ),
              dateLabel: formatDhakaDate(String(a.created_at)),
            }))}
          />

          {/* 4. Bottom 3-Column Bento: Do First + At-Risk Shipments + Welcome Quick Launch */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Next Steps / Do First Highlight Card */}
            <div className="lg:col-span-4 rounded-3xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold font-display text-ink-1">Next steps</h2>
                <Link
                  href="/notifications"
                  className="text-xs font-medium text-ink-3 hover:text-ink-1"
                >
                  View all ↗
                </Link>
              </div>

              {doFirst ? (
                <Link
                  href={doFirst.href}
                  className="block rounded-2xl bg-[#EFC352]/90 hover:bg-[#EFC352] text-[#212121] p-4 space-y-3 transition-colors shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold leading-snug">{doFirst.title}</div>
                    <span className="px-2 py-0.5 rounded-full bg-white text-[#212121] text-[10px] font-bold shrink-0">
                      • Do first
                    </span>
                  </div>
                  <p className="text-xs text-[#212121]/80 leading-relaxed">{doFirst.desc}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="px-2.5 py-1 rounded-full bg-white/90 text-[11px] font-semibold">
                      {doFirst.pillA}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/90 text-[11px] font-mono">
                      {doFirst.pillB}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold">
                      <span>{doFirst.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ) : (
                <div className="rounded-2xl bg-[#D2E3AA]/45 dark:bg-[#165144]/35 border border-[#165144]/15 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#165144] dark:text-[#D2E3AA]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>All clear today</span>
                  </div>
                  <p className="text-xs text-ink-2">
                    Zero open errors and no documents waiting for review.
                  </p>
                </div>
              )}

              {/* Compact Setup Checklist if incomplete */}
              {setupCompletedCount < 3 && (
                <div className="rounded-2xl bg-surface-2/70 border border-line p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-ink-1">
                    Workspace setup ({setupCompletedCount}/3)
                  </div>
                  <div className="space-y-1.5">
                    <Link href="/documents" className="flex items-center gap-2 text-ink-2 hover:text-ink-1">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${lcRows.length > 0 ? 'text-[#41B784]' : 'text-ink-3'}`}
                      />
                      <span>Upload your first LC</span>
                    </Link>
                    <Link href="/shipments/new" className="flex items-center gap-2 text-ink-2 hover:text-ink-1">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${shipmentRows.length > 0 ? 'text-[#41B784]' : 'text-ink-3'}`}
                      />
                      <span>Create your first shipment</span>
                    </Link>
                    <Link href="/settings" className="flex items-center gap-2 text-ink-2 hover:text-ink-1">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${(memberCount ?? 1) > 1 ? 'text-[#41B784]' : 'text-ink-3'}`}
                      />
                      <span>Invite a commercial teammate</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Middle: At-Risk Shipments Table */}
            <div className="lg:col-span-5 rounded-3xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold font-display text-ink-1 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#EFC352]" />
                  <span>At-Risk Shipments</span>
                </h2>
                <Link
                  href="/shipments"
                  className="text-xs font-medium text-[#165144] dark:text-[#41B784] hover:underline"
                >
                  View all →
                </Link>
              </div>

              {atRiskShipments.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-3">
                  No shipments currently flagged with errors, warnings, or missing documents.
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {atRiskShipments.slice(0, 5).map((s) => (
                    <Link
                      key={s.id}
                      href={`/shipments/${s.id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-surface-2/50 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink-1">
                            {s.reference}
                          </span>
                          <ShipmentStatusChip status={s.status} />
                        </div>
                        <div className="text-[11px] text-ink-3 truncate mt-0.5">
                          {s.buyer_name || 'No buyer'} · Ship {formatDhakaDate(s.planned_ship_date)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-mono">
                        {s.errors > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#DD5555]/15 text-[#DD5555] font-semibold">
                            {s.errors}E
                          </span>
                        )}
                        {s.warnings > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352] font-semibold">
                            {s.warnings}W
                          </span>
                        )}
                        {s.missing.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line text-ink-3">
                            <FileWarning className="w-3 h-3 inline mr-0.5" />
                            {s.missing.length}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Welcome & Quick Actions Card (OrchestrateIQ bottom-right) */}
            <div className="lg:col-span-3 rounded-3xl bg-surface-1 border border-line p-5 flex flex-col justify-between gap-4 text-center">
              <div className="space-y-2.5 pt-2">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#165144] to-[#41B784] text-[#D2E3AA] flex items-center justify-center mx-auto shadow-md">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold font-display text-ink-1 capitalize">
                    Welcome, {userFirstName}
                  </h2>
                  <p className="text-xs text-ink-3 mt-0.5">What would you like to check today?</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 text-left">
                {[
                  { label: 'Upload Invoice / LC / B/L', href: '/documents', icon: FileUp },
                  { label: 'Create New Shipment', href: '/shipments/new', icon: PackagePlus },
                  { label: 'Check LC & UD Balances', href: '/bonds', icon: Landmark },
                  { label: 'Alert Channels & Billing', href: '/settings', icon: Users },
                ].map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.label}
                      href={act.href}
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface-2/80 hover:bg-[#D2E3AA]/40 dark:hover:bg-[#165144]/40 border border-line px-3 py-2 text-xs font-medium text-ink-1 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Icon className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
                        <span className="truncate">{act.label}</span>
                      </span>
                      <ArrowRight className="w-3 h-3 text-ink-3 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
