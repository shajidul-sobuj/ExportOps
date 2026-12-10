import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileUp,
  Landmark,
  MapPin,
  PackagePlus,
  Scale,
  ScanSearch,
  ShieldCheck,
  Ship,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import ControlTowerTimeline, {
  type TimelineRowItem,
} from '@/components/workspace/ControlTowerTimeline';
import DashboardCharts from '@/components/workspace/DashboardCharts';
import ExportRouteMap from '@/components/workspace/ExportRouteMap';
import ShipmentProgressScheduler, {
  type ScheduledShipmentRow,
} from '@/components/workspace/ShipmentProgressScheduler';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import { DOC_TYPE_LABELS, type DocType, type ShipmentStatus } from '@/lib/documents/constants';

function describeAuditText(action: string, after: Record<string, unknown> | null): string {
  switch (action) {
    case 'document.confirm':
      return `Confirmed document${after?.invoice_number ? ` ${after.invoice_number}` : after?.lc_number ? ` ${after.lc_number}` : ''}`;
    case 'document.processed':
      return 'Document extraction completed and ready for review';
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
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) {
    if (ctx.isPlatformAdmin) redirect('/admin');
    redirect('/onboarding');
  }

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
      .select(
        'id, reference, buyer_name, status, port_of_loading, port_of_discharge, planned_ship_date, lc_id, manual_checklist, documents ( doc_type, status )'
      )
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
    const manualChecklist =
      (s.manual_checklist as Record<string, boolean> | null) ?? {};
    const confirmedTypes = new Set(
      docs
        .filter((d) => (d as { status?: string }).status === 'confirmed')
        .map((d) => String((d as { doc_type?: string }).doc_type))
    );
    const scannedOrUploadedTypes = new Set(
      docs.map((d) => String((d as { doc_type?: string }).doc_type))
    );
    const missing: string[] = [];
    if (!confirmedTypes.has('invoice') && !manualChecklist['Commercial Invoice']) {
      missing.push('Invoice');
    }
    if (!confirmedTypes.has('packing_list') && !manualChecklist['Packing List']) {
      missing.push('Packing List');
    }
    const errors = errCountByShip.get(sid) ?? 0;
    const warnings = warnCountByShip.get(sid) ?? 0;
    const daysLeft = daysUntilDhaka(s.planned_ship_date as string | null);

    const hasInvoice =
      scannedOrUploadedTypes.has('invoice') || Boolean(manualChecklist['Commercial Invoice']);
    const hasPackingList =
      scannedOrUploadedTypes.has('packing_list') || Boolean(manualChecklist['Packing List']);
    const hasLc = Boolean(s.lc_id) || Boolean(manualChecklist['Letter of Credit']);
    const hasBl =
      scannedOrUploadedTypes.has('bill_of_lading') || Boolean(manualChecklist['Bill of Lading']);

    const completedSteps: string[] = ['Shipment Created'];
    const remainingSteps: string[] = [];

    if (hasInvoice) completedSteps.push('Invoice OCR');
    else remainingSteps.push('Scan Invoice');

    if (hasPackingList) completedSteps.push('Packing List OCR');
    else remainingSteps.push('Scan Packing List');

    if (hasLc) completedSteps.push('L/C Linked');
    else remainingSteps.push('Link / Scan L/C');

    if (hasBl) completedSteps.push('B/L Verified');
    else remainingSteps.push('Upload B/L');

    if (errors > 0) {
      remainingSteps.push(`Fix ${errors} Rule Error${errors > 1 ? 's' : ''}`);
    } else if (hasInvoice && hasPackingList) {
      completedSteps.push('OCR Checks Clear');
    }

    const totalTasks = completedSteps.length + remainingSteps.length;
    const progressPercent = totalTasks > 0 ? Math.round((completedSteps.length / totalTasks) * 100) : 0;

    return {
      id: sid,
      reference: String(s.reference),
      buyer_name: (s.buyer_name as string | null) ?? null,
      status: s.status as ShipmentStatus,
      port_of_loading: (s.port_of_loading as string | null) ?? null,
      port_of_discharge: (s.port_of_discharge as string | null) ?? null,
      planned_ship_date: (s.planned_ship_date as string | null) ?? null,
      daysLeft,
      errors,
      warnings,
      missing,
      completedSteps,
      remainingSteps,
      progressPercent,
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

  // 6-Tile KPI Cluster (disciplined neutral + semantic accents)
  const sixTiles = [
    {
      label: 'Active Shipments',
      sub: activeShipments.length === 1 ? '1 active order' : `${activeShipments.length} in pipeline`,
      count: activeShipments.length,
      href: '/shipments',
      icon: Ship,
      circle: 'bg-surface-2 border border-line text-ink-2',
    },
    {
      label: 'Open Errors',
      sub: shipmentsWithErrors.length > 0 ? 'Action required' : 'All checks clear',
      count: shipmentsWithErrors.length,
      href: '/shipments',
      icon: AlertOctagon,
      circle:
        shipmentsWithErrors.length > 0
          ? 'bg-[#DD5555]/12 border border-[#DD5555]/25 text-[#DD5555]'
          : 'bg-surface-2 border border-line text-ink-3',
    },
    {
      label: 'Needs Review',
      sub: pendingDocs.length > 0 ? 'Review Studio' : 'Queue clear',
      count: pendingDocs.length,
      href: '/documents',
      icon: ScanSearch,
      circle:
        pendingDocs.length > 0
          ? 'bg-[#EFC352]/15 border border-[#EFC352]/30 text-amber-800 dark:text-[#EFC352]'
          : 'bg-surface-2 border border-line text-ink-3',
    },
    {
      label: 'LCs ≤ 14 Days',
      sub: 'Expiring soon',
      count: lcsExpiring14.length,
      href: '/bonds',
      icon: Landmark,
      circle: 'bg-surface-2 border border-line text-ink-2',
    },
    {
      label: 'Bonds ≤ 14 Days',
      sub: 'UD / Bond ledger',
      count: bondsExpiring14.length,
      href: '/bonds',
      icon: Scale,
      circle: 'bg-surface-2 border border-line text-ink-2',
    },
    {
      label: 'Bank-Ready',
      sub: 'Cleared R01–R28',
      count: readyShipments.length,
      href: '/shipments',
      icon: ShieldCheck,
      circle: 'bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/20 dark:border-[#41B784]/30 text-[#165144] dark:text-[#41B784]',
    },
  ];

  const userFirstName = (ctx.user.email ?? 'there').split('@')[0].split('.')[0];

  const focusShipment = atRiskShipments[0] ?? activeShipments[0] ?? enrichedShipments[0] ?? null;

  interface LiveAlertCard {
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    tone: 'err' | 'warn';
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
  }

  const liveAlerts: LiveAlertCard[] = [];
  if (shipmentsWithErrors[0]) {
    const s = shipmentsWithErrors[0];
    liveAlerts.push({
      id: `err-${s.id}`,
      title: `${s.errors} Open Rule Error${s.errors > 1 ? 's' : ''}`,
      subtitle: `${s.reference} · ${s.buyer_name || 'Export Shipment'}`,
      badge: 'High Risk',
      tone: 'err',
      primaryCta: { label: 'Inspect', href: `/shipments/${s.id}` },
      secondaryCta: { label: 'Bank Pack', href: `/shipments/${s.id}/report` },
    });
  }
  if (pendingDocs[0]) {
    const d = pendingDocs[0];
    liveAlerts.push({
      id: `doc-${d.id}`,
      title: `Verify ${DOC_TYPE_LABELS[d.doc_type as DocType] ?? 'Document'}`,
      subtitle: String(d.original_filename),
      badge: 'Review',
      tone: 'warn',
      primaryCta: { label: 'Review Now', href: `/documents/${d.id}/review` },
      secondaryCta: { label: 'All Docs', href: '/documents' },
    });
  }
  if (lcsExpiring14[0] && liveAlerts.length < 3) {
    const l = lcsExpiring14[0];
    liveAlerts.push({
      id: `lc-${l.id}`,
      title: `LC Expiring Soon`,
      subtitle: `${String(l.lc_number)} · ${formatDhakaDate(String(l.expiry_date))}`,
      badge: 'BondIQ',
      tone: 'warn',
      primaryCta: { label: 'Open LC', href: `/bonds/lc/${l.id}` },
      secondaryCta: { label: 'All LCs', href: '/bonds' },
    });
  }
  if (bondsExpiring14[0] && liveAlerts.length < 3) {
    const b = bondsExpiring14[0];
    liveAlerts.push({
      id: `bond-${b.id}`,
      title: `UD / Bond Expiring`,
      subtitle: `${String(b.reference_no)} · ${formatDhakaDate(String(b.expiry_date))}`,
      badge: 'BondIQ',
      tone: 'warn',
      primaryCta: { label: 'Inspect Bond', href: `/bonds/entry/${b.id}` },
      secondaryCta: { label: 'BondIQ', href: '/bonds' },
    });
  }

  const operationsRows = (activeShipments.length > 0 ? activeShipments : enrichedShipments)
    .slice()
    .sort((a, b) => b.errors - a.errors || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* 1. MarineX Command Header + 3-Panel Hero (2x3 KPIs | Live Corridor Map | Live Alerts) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold font-display text-ink-1 capitalize tracking-tight">
              Welcome back, {userFirstName}!
            </h1>
            <div className="inline-flex items-center gap-2.5 flex-wrap">
              {nextDeadlineDays !== null && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D2E3AA]/70 dark:bg-[#165144]/50 text-[#165144] dark:text-[#D2E3AA] text-xs font-semibold">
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

        {/* 3-Panel MarineX Hero Command Grid */}
        <section
          aria-label="Control Tower metrics and live route command"
          className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
        >
          {/* Left Panel: 2x3 Compact KPI Cluster */}
          <div className="xl:col-span-4 grid grid-cols-2 gap-3">
            {sixTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.label}
                  href={tile.href}
                  className="rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-3.5 flex flex-col justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-ink-3 font-medium truncate">{tile.label}</span>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${tile.circle}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div>
                    <div className="text-3xl font-bold font-mono text-ink-1 tabular-nums leading-none">
                      {tile.count}
                    </div>
                    <div className="text-[11px] text-ink-3 mt-1.5 truncate">{tile.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Center Panel: Embedded Live Export Route Map */}
          <div className="xl:col-span-5 rounded-2xl bg-surface-1 border border-line p-3 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#41B784] shrink-0" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink-2 truncate">
                  Active Export Corridor
                </h2>
              </div>
              <Link
                href="/shipments"
                className="text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline shrink-0"
              >
                Full Map →
              </Link>
            </div>

            <div className="flex-1 flex flex-col justify-center">
              <ExportRouteMap
                compact
                portOfLoading={focusShipment?.port_of_loading ?? 'Chattogram, Bangladesh'}
                portOfDischarge={focusShipment?.port_of_discharge ?? 'Hamburg, Germany'}
                status={focusShipment?.status ?? 'in_progress'}
                openErrors={focusShipment?.errors ?? 0}
                reference={focusShipment?.reference ?? 'READY-TO-TRACK'}
                daysLeft={focusShipment?.daysLeft ?? null}
              />
            </div>
          </div>

          {/* Right Panel: Actionable Live Alerts Feed (2-Button MarineX Rows) */}
          <div className="xl:col-span-3 rounded-2xl bg-surface-1 border border-line p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                <h2 className="text-sm font-bold font-display text-ink-1">Alerts</h2>
                {liveAlerts.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DD5555]/15 text-[#DD5555] font-mono text-[10px] font-bold">
                    {liveAlerts.length}
                  </span>
                )}
              </div>
              <Link
                href="/notifications"
                className="text-xs font-medium text-ink-3 hover:text-ink-1"
              >
                All ↗
              </Link>
            </div>

            {liveAlerts.length === 0 ? (
              <div className="flex-1 rounded-xl bg-[#D2E3AA]/35 dark:bg-[#165144]/30 border border-[#165144]/15 p-4 flex flex-col items-center justify-center text-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-[#165144] dark:text-[#41B784]" />
                <div className="text-xs font-bold text-ink-1">All clear right now</div>
                <p className="text-[11px] text-ink-3 leading-relaxed">
                  Zero open compliance errors or urgent expiry alerts.
                </p>
                <div className="grid grid-cols-2 gap-1.5 w-full pt-1">
                  <Link
                    href="/documents"
                    className="text-center rounded-lg bg-surface-1 border border-line hover:bg-surface-2 px-2 py-1.5 text-[11px] font-semibold text-ink-1 transition-colors"
                  >
                    Upload Doc
                  </Link>
                  <Link
                    href="/shipments/new"
                    className="text-center rounded-lg bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] px-2 py-1.5 text-[11px] font-semibold transition-colors"
                  >
                    New Shipment
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-2.5">
                {liveAlerts.map((al) => (
                  <div
                    key={al.id}
                    className="rounded-xl bg-surface-2/80 border border-line p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            al.tone === 'err'
                              ? 'bg-[#DD5555]/15 text-[#DD5555]'
                              : 'bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352]'
                          }`}
                        >
                          {al.tone === 'err' ? (
                            <AlertOctagon className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-ink-1 truncate">{al.title}</div>
                          <div className="text-[11px] text-ink-3 truncate">{al.subtitle}</div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                          al.tone === 'err'
                            ? 'bg-[#DD5555]/15 text-[#DD5555]'
                            : 'bg-[#EFC352]/25 text-[#9a6b00] dark:text-[#EFC352]'
                        }`}
                      >
                        {al.badge}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <Link
                        href={al.primaryCta.href}
                        className="text-center rounded-lg bg-surface-1 hover:bg-[#D2E3AA]/40 dark:hover:bg-[#165144]/50 border border-line-strong px-2 py-1.5 text-[11px] font-semibold text-ink-1 transition-colors truncate"
                      >
                        {al.primaryCta.label}
                      </Link>
                      <Link
                        href={al.secondaryCta.href}
                        className="text-center rounded-lg bg-surface-1/60 hover:bg-surface-1 border border-line px-2 py-1.5 text-[11px] font-medium text-ink-2 hover:text-ink-1 transition-colors truncate"
                      >
                        {al.secondaryCta.label}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Brand-New Workspace Empty State (Section 12.4 exact microcopy) */}
      {isBrandNew ? (
        <section className="rounded-2xl bg-surface-1 border border-line p-10 text-center space-y-5">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-5 py-2.5 transition-colors"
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
          {/* 1.5 Control Tower Shipment OCR Tracker & Scheduler (Completed vs Remaining) */}
          {activeShipments.length > 0 && (
            <ShipmentProgressScheduler
              shipments={activeShipments.map(
                (s): ScheduledShipmentRow => ({
                  id: s.id,
                  reference: s.reference,
                  buyerName: s.buyer_name,
                  status: s.status,
                  portOfLoading: s.port_of_loading,
                  portOfDischarge: s.port_of_discharge,
                  plannedShipDate: s.planned_ship_date,
                  daysLeft: s.daysLeft,
                  completedSteps: s.completedSteps,
                  remainingSteps: s.remainingSteps,
                  openErrors: s.errors,
                  progressPercent: s.progressPercent,
                })
              )}
            />
          )}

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

          {/* 4. Bottom 2-Column Bento: Next Steps & Quick Launch (Left) + MarineX Current Operations Table (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Next Steps / Do First Highlight Card + Quick Launch */}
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
                <div className="rounded-2xl bg-[#D2E3AA]/45 dark:bg-[#165144]/35 border border-[#165144]/15 p-4 space-y-1.5">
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

              {/* Quick Launch Grid */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {[
                  { label: 'Upload Docs', href: '/documents', icon: FileUp },
                  { label: 'New Shipment', href: '/shipments/new', icon: PackagePlus },
                  { label: 'LC & UD Ledger', href: '/bonds', icon: Landmark },
                  { label: 'Alerts & Plan', href: '/settings', icon: Users },
                ].map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.label}
                      href={act.href}
                      className="flex items-center gap-2 rounded-xl bg-surface-2/80 hover:bg-[#D2E3AA]/40 dark:hover:bg-[#165144]/40 border border-line px-3 py-2 text-xs font-medium text-ink-1 transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" />
                      <span className="truncate">{act.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Right: MarineX Current Operations Table with Dotted Routes & Risk Dot Indicators */}
            <div className="lg:col-span-8 rounded-3xl bg-surface-1 border border-line overflow-hidden">
              <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Ship className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
                  <h2 className="text-base font-bold font-display text-ink-1">
                    Current Operations
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line font-mono text-[11px] text-ink-2">
                    {operationsRows.length} active
                  </span>
                </div>
                <Link
                  href="/shipments"
                  className="text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
                >
                  Open Tracking →
                </Link>
              </div>

              {operationsRows.length === 0 ? (
                <div className="py-12 px-5 text-center text-xs text-ink-3">
                  No active shipments in operations right now.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-surface-2/60 text-[11px] text-ink-3 border-b border-line">
                      <tr>
                        <th className="text-left px-5 py-3 font-medium">Shipment</th>
                        <th className="text-left px-4 py-3 font-medium">Route</th>
                        <th className="text-left px-4 py-3 font-medium">Status</th>
                        <th className="text-left px-4 py-3 font-medium">Cut-off</th>
                        <th className="text-right px-5 py-3 font-medium">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {operationsRows.map((s) => {
                        const riskLevel: 'High' | 'Medium' | 'Low' =
                          s.errors > 0 || (s.daysLeft !== null && s.daysLeft < 0)
                            ? 'High'
                            : s.warnings > 0 || s.missing.length > 0 || (s.daysLeft !== null && s.daysLeft <= 5)
                              ? 'Medium'
                              : 'Low';
                        const riskDotColor =
                          riskLevel === 'High'
                            ? '#DD5555'
                            : riskLevel === 'Medium'
                              ? '#EFC352'
                              : '#41B784';
                        const originLabel = (s.port_of_loading || 'Chattogram').split(',')[0];
                        const destLabel = (s.port_of_discharge || 'Destination TBD').split(',')[0];

                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-surface-2/50 transition-colors"
                          >
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/shipments/${s.id}`}
                                className="font-mono font-bold text-ink-1 hover:text-[#165144] dark:hover:text-[#41B784] transition-colors block"
                              >
                                {s.reference}
                              </Link>
                              <div className="text-[11px] text-ink-3 truncate max-w-[160px] font-bengali">
                                {s.buyer_name || 'Buyer not set'}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="inline-flex items-center gap-2 text-ink-2 whitespace-nowrap">
                                <MapPin className="w-3 h-3 text-ink-3 shrink-0" />
                                <span className="font-medium">{originLabel}</span>
                                <span
                                  aria-hidden="true"
                                  className="inline-block w-8 border-b border-dotted border-ink-3/60"
                                />
                                <span className="font-medium text-ink-1">{destLabel}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <ShipmentStatusChip status={s.status} />
                            </td>
                            <td className="px-4 py-3.5 font-mono whitespace-nowrap">
                              <div className="text-ink-1">{formatDhakaDate(s.planned_ship_date)}</div>
                              <div
                                className={`text-[10px] ${
                                  s.daysLeft !== null && s.daysLeft < 0
                                    ? 'text-[#DD5555] font-semibold'
                                    : s.daysLeft !== null && s.daysLeft <= 5
                                      ? 'text-[#9a6b00] dark:text-[#EFC352]'
                                      : 'text-ink-3'
                                }`}
                              >
                                {s.daysLeft === null
                                  ? 'Unscheduled'
                                  : s.daysLeft < 0
                                    ? `${Math.abs(s.daysLeft)}d overdue`
                                    : s.daysLeft === 0
                                      ? 'Today'
                                      : `${s.daysLeft}d left`}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <Link
                                href={`/shipments/${s.id}`}
                                className="inline-flex items-center gap-1.5 font-semibold text-ink-1 hover:underline"
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: riskDotColor }}
                                />
                                <span>{riskLevel}</span>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
