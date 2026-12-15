import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  CalendarClock,
  FileText,
  FileUp,
  Inbox,
  Landmark,
  Plus,
  Scale,
  ScanSearch,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { DocStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dot,
  EmptyState,
  PageHeader,
  ProgressBar,
  StatCard,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '@/components/ui';
import SetupChecklist from '@/components/workspace/SetupChecklist';
import {
  daysUntilDhaka,
  deadlineTone,
  formatDaysLeft,
  formatDhakaDate,
  formatMoney,
  formatRelativeDhakaTime,
  todayDhakaIso,
} from '@/lib/format';
import { DOC_TYPE_LABELS, type DocStatus, type DocType, type ShipmentStatus } from '@/lib/documents/constants';

function describeAuditText(action: string, after: Record<string, unknown> | null): string {
  switch (action) {
    case 'document.confirm':
      return `Confirmed document${after?.invoice_number ? ` ${after.invoice_number}` : after?.lc_number ? ` ${after.lc_number}` : ''}`;
    case 'document.processed':
      return 'A document was read and is ready for review';
    case 'shipment.create':
      return `Created shipment ${after?.reference ?? ''}`.trim();
    case 'lc.updated':
      return 'Updated LC terms';
    case 'lc.closed':
      return 'Closed an LC';
    case 'bond.create':
      return `Added bond entry ${after?.reference_no ?? ''}`.trim();
    case 'bond.utilization_override':
      return 'Recorded bond use above the remaining balance';
    case 'member.invite':
      return `Invited ${after?.email ?? 'a teammate'}`;
    case 'billing.invoice_created':
      return `Created invoice ${after?.invoice_number ?? ''}`.trim();
    case 'company.create':
      return 'Created the company workspace';
    default:
      return action.replaceAll('.', ' ').replaceAll('_', ' ');
  }
}

interface DeadlineItem {
  key: string;
  label: string;
  what: string;
  href: string;
  date: string;
  days: number;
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
        'id, reference, buyer_name, status, planned_ship_date, lc_id, manual_checklist, documents ( doc_type, status )'
      )
      .eq('company_id', companyId)
      .order('planned_ship_date', { ascending: true })
      .limit(500),
    supabase.from('discrepancies').select('shipment_id, severity, status').eq('company_id', companyId).eq('status', 'open'),
    supabase
      .from('lcs')
      .select('id, lc_number, applicant_name, currency, amount, expiry_date, latest_shipment_date, status')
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
    supabase.from('memberships').select('user_id', { count: 'exact', head: true }).eq('company_id', companyId),
    supabase
      .from('documents')
      .select('id, doc_type, status, original_filename, created_at')
      .eq('company_id', companyId)
      .in('status', ['needs_review', 'failed'])
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const shipmentRows = shipments ?? [];
  const lcRows = lcs ?? [];
  const bondRows = bonds ?? [];
  const pendingDocs = actionDocs ?? [];

  const errCount = new Map<string, number>();
  const warnCount = new Map<string, number>();
  for (const d of openDiscrepancies ?? []) {
    const sid = String(d.shipment_id);
    if (d.severity === 'error') errCount.set(sid, (errCount.get(sid) ?? 0) + 1);
    if (d.severity === 'warning') warnCount.set(sid, (warnCount.get(sid) ?? 0) + 1);
  }

  const active = shipmentRows
    .filter((s) => s.status !== 'shipped' && s.status !== 'closed')
    .map((s) => {
      const sid = String(s.id);
      const docs = Array.isArray(s.documents) ? (s.documents as { doc_type?: string; status?: string }[]) : [];
      const manual = (s.manual_checklist as Record<string, boolean> | null) ?? {};
      const confirmed = new Set(docs.filter((d) => d.status === 'confirmed').map((d) => String(d.doc_type)));
      const missing: string[] = [];
      if (!confirmed.has('invoice') && !manual['Commercial Invoice']) missing.push('Invoice');
      if (!confirmed.has('packing_list') && !manual['Packing List']) missing.push('Packing list');
      return {
        id: sid,
        reference: String(s.reference),
        buyer: (s.buyer_name as string | null) ?? null,
        status: s.status as ShipmentStatus,
        shipDate: (s.planned_ship_date as string | null) ?? null,
        days: daysUntilDhaka(s.planned_ship_date as string | null),
        errors: errCount.get(sid) ?? 0,
        warnings: warnCount.get(sid) ?? 0,
        missing,
      };
    });

  const withErrors = active.filter((s) => s.errors > 0);
  const withMissing = active.filter((s) => s.missing.length > 0);
  const lcsSoon = lcRows.filter((l) => {
    const d = daysUntilDhaka(l.expiry_date as string | null);
    return d !== null && d <= 14;
  });
  const bondsSoon = bondRows.filter((b) => {
    const d = daysUntilDhaka(b.expiry_date as string | null);
    return d !== null && d <= 14;
  });

  const atRisk = active
    .filter((s) => s.errors > 0 || s.warnings > 0 || s.missing.length > 0)
    .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999) || b.errors - a.errors || b.warnings - a.warnings)
    .slice(0, 10);

  // Upcoming deadlines (next 30 days): LC expiries, latest shipment dates, bond expiries.
  const deadlines: DeadlineItem[] = [];
  for (const l of lcRows) {
    const exp = daysUntilDhaka(l.expiry_date as string | null);
    if (exp !== null && exp <= 30) {
      deadlines.push({ key: `lce-${l.id}`, label: String(l.lc_number), what: 'LC expires', href: `/bonds/lc/${l.id}`, date: String(l.expiry_date), days: exp });
    }
    const lsd = daysUntilDhaka(l.latest_shipment_date as string | null);
    if (lsd !== null && lsd <= 30) {
      deadlines.push({ key: `lcs-${l.id}`, label: String(l.lc_number), what: 'Latest shipment date', href: `/bonds/lc/${l.id}`, date: String(l.latest_shipment_date), days: lsd });
    }
  }
  for (const b of bondRows) {
    const d = daysUntilDhaka(b.expiry_date as string | null);
    if (d !== null && d <= 30) {
      deadlines.push({ key: `b-${b.id}`, label: String(b.reference_no), what: `${String(b.kind).replaceAll('_', ' ').toUpperCase()} expires`, href: `/bonds/entry/${b.id}`, date: String(b.expiry_date), days: d });
    }
  }
  deadlines.sort((a, b) => a.days - b.days);

  const lowestBalances = (lcBalances ?? [])
    .map((b) => {
      const amount = Number(b.amount ?? 0);
      const tol = Number(b.tol_plus ?? 0);
      const used = Number(b.used ?? 0);
      const remaining = Number(b.remaining ?? 0);
      const limit = amount * (1 + tol / 100);
      return {
        id: String(b.lc_id),
        lcNumber: String(b.lc_number),
        currency: String(b.currency ?? 'USD'),
        amount,
        limit,
        used,
        remaining,
        tone: used > limit ? ('err' as const) : used > amount || (amount > 0 && remaining / amount < 0.1) ? ('warn' as const) : ('brand' as const),
      };
    })
    .sort((a, b) => a.remaining - b.remaining)
    .slice(0, 5);

  const steps = [
    { label: 'Upload your first LC', href: '/bonds', done: lcRows.length > 0 },
    { label: 'Create your first shipment', href: '/shipments/new', done: shipmentRows.length > 0 },
    { label: 'Invite a teammate', href: '/settings#members', done: (memberCount ?? 1) > 1 },
  ];
  const isBrandNew = shipmentRows.length === 0 && lcRows.length === 0 && bondRows.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`${ctx.activeCompany.name} · ${formatDhakaDate(todayDhakaIso())}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/documents">
                <FileUp className="h-4 w-4" aria-hidden="true" />
                Upload document
              </Link>
            </Button>
            <Button asChild variant="primary">
              <Link href="/shipments/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                New shipment
              </Link>
            </Button>
          </>
        }
      />

      <SetupChecklist steps={steps} companyId={companyId} />

      {/* 1. Attention row */}
      <section aria-label="Needs attention" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Shipments with errors"
          value={withErrors.length}
          hint={withErrors.length ? withErrors.map((s) => s.reference).slice(0, 2).join(', ') : 'No open errors'}
          icon={AlertOctagon}
          tone={withErrors.length ? 'err' : 'neutral'}
          href="/shipments?filter=errors"
        />
        <StatCard
          label="LCs expiring ≤ 14 days"
          value={lcsSoon.length}
          hint={lcsSoon.length ? lcsSoon.map((l) => String(l.lc_number)).slice(0, 2).join(', ') : 'None due'}
          icon={Landmark}
          tone={lcsSoon.length ? 'warn' : 'neutral'}
          href="/bonds"
        />
        <StatCard
          label="Bonds expiring ≤ 14 days"
          value={bondsSoon.length}
          hint={bondsSoon.length ? bondsSoon.map((b) => String(b.reference_no)).slice(0, 2).join(', ') : 'None due'}
          icon={Scale}
          tone={bondsSoon.length ? 'warn' : 'neutral'}
          href="/bonds?tab=bonds"
        />
        <StatCard
          label="Missing documents"
          value={withMissing.length}
          hint={withMissing.length ? `${withMissing.length} shipment${withMissing.length === 1 ? '' : 's'}` : 'All present'}
          icon={FileText}
          tone={withMissing.length ? 'warn' : 'neutral'}
          href="/shipments?filter=missing"
        />
      </section>

      {/* Review queue: the fastest path to the activation moment */}
      {pendingDocs.length > 0 && (
        <Card>
          <CardHeader
            title="Waiting for your review"
            description="Check what was read against the page, then confirm. Nothing is final until you confirm."
            icon={<ScanSearch className="h-4 w-4" />}
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/documents?status=needs_review">Open review queue</Link>
              </Button>
            }
          />
          <ul className="divide-y divide-line border-t border-line">
            {pendingDocs.map((d) => (
              <li key={String(d.id)} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-1" title={String(d.original_filename)}>
                    {String(d.original_filename)}
                  </p>
                  <p className="text-xs text-ink-3">
                    {DOC_TYPE_LABELS[d.doc_type as DocType] ?? 'Document'} · {formatRelativeDhakaTime(String(d.created_at))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <DocStatusChip status={d.status as DocStatus} />
                  <Button asChild size="sm" variant={d.status === 'failed' ? 'secondary' : 'primary'}>
                    <Link href={`/documents/${d.id}/review`}>{d.status === 'failed' ? 'Open' : 'Review'}</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 2. At-risk shipments */}
      <Card>
        <CardHeader
          title="At-risk shipments"
          description="Open findings or missing documents, soonest ship date first"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/shipments">
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          }
        />
        {atRisk.length === 0 ? (
          <EmptyState
            compact
            icon={Inbox}
            title="Nothing at risk right now."
            description={isBrandNew ? 'Upload an LC or create a shipment to get started.' : 'Every active shipment has its documents and no open findings.'}
            action={
              isBrandNew ? (
                <>
                  <Button asChild size="sm">
                    <Link href="/bonds">Upload an LC</Link>
                  </Button>
                  <Button asChild size="sm" variant="primary">
                    <Link href="/shipments/new">Create a shipment</Link>
                  </Button>
                </>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <Th>Reference</Th>
                    <Th>Buyer</Th>
                    <Th>Ship date</Th>
                    <Th>Days left</Th>
                    <Th>Status</Th>
                    <Th>Findings</Th>
                    <Th>Missing</Th>
                  </tr>
                </THead>
                <TBody>
                  {atRisk.map((s) => (
                    <Tr key={s.id}>
                      <Td>
                        <Link href={`/shipments/${s.id}`} className="font-mono text-sm font-medium text-ink-1 hover:text-brand hover:underline">
                          {s.reference}
                        </Link>
                      </Td>
                      <Td className="max-w-[220px] truncate" title={s.buyer ?? undefined}>{s.buyer ?? '—'}</Td>
                      <Td className="whitespace-nowrap">{formatDhakaDate(s.shipDate)}</Td>
                      <Td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Dot tone={deadlineTone(s.days)} />
                          {formatDaysLeft(s.days)}
                        </span>
                      </Td>
                      <Td><ShipmentStatusChip status={s.status} /></Td>
                      <Td>
                        <span className="inline-flex gap-1.5">
                          {s.errors > 0 && <Badge tone="err" size="sm">{s.errors} error{s.errors === 1 ? '' : 's'}</Badge>}
                          {s.warnings > 0 && <Badge tone="warn" size="sm">{s.warnings} warning{s.warnings === 1 ? '' : 's'}</Badge>}
                          {s.errors === 0 && s.warnings === 0 && <span className="text-ink-3">—</span>}
                        </span>
                      </Td>
                      <Td className="text-xs">{s.missing.length ? s.missing.join(', ') : <span className="text-ink-3">—</span>}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="divide-y divide-line border-t border-line md:hidden">
              {atRisk.map((s) => (
                <li key={s.id}>
                  <Link href={`/shipments/${s.id}`} className="block space-y-2 px-5 py-3.5 hover:bg-surface-2/40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-medium text-ink-1">{s.reference}</span>
                      <ShipmentStatusChip status={s.status} />
                    </div>
                    <p className="truncate text-sm text-ink-2">{s.buyer ?? '—'}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-2">
                      <span className="inline-flex items-center gap-1.5">
                        <Dot tone={deadlineTone(s.days)} />
                        {formatDhakaDate(s.shipDate)} · {formatDaysLeft(s.days)}
                      </span>
                      {s.errors > 0 && <Badge tone="err" size="sm">{s.errors} error{s.errors === 1 ? '' : 's'}</Badge>}
                      {s.warnings > 0 && <Badge tone="warn" size="sm">{s.warnings} warning{s.warnings === 1 ? '' : 's'}</Badge>}
                      {s.missing.length > 0 && <span>Missing: {s.missing.join(', ')}</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 3. Upcoming deadlines */}
        <Card>
          <CardHeader title="Deadlines in the next 30 days" description="LC expiry, latest shipment and bond expiry dates" icon={<CalendarClock className="h-4 w-4" />} />
          {deadlines.length === 0 ? (
            <EmptyState compact title="No deadlines in the next 30 days." />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {deadlines.slice(0, 8).map((d) => (
                <li key={d.key}>
                  <Link href={d.href} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/40">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Dot tone={deadlineTone(d.days)} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-1">
                          <span className="font-mono">{d.label}</span>
                        </span>
                        <span className="block text-xs text-ink-3">{d.what} · {formatDhakaDate(d.date)}</span>
                      </span>
                    </span>
                    <span className={`shrink-0 text-sm tabular-nums ${deadlineTone(d.days) === 'err' ? 'font-semibold text-err' : deadlineTone(d.days) === 'warn' ? 'font-medium text-warn' : 'text-ink-2'}`}>
                      {formatDaysLeft(d.days)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 4. LC balances */}
        <Card>
          <CardHeader
            title="Lowest LC balances"
            description="Bar includes the + tolerance; the tick marks the LC amount"
            icon={<Landmark className="h-4 w-4" />}
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/bonds">All LCs</Link>
              </Button>
            }
          />
          {lowestBalances.length === 0 ? (
            <EmptyState compact title="No open LCs yet." description="Upload an LC to track its balance." />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {lowestBalances.map((b) => (
                <li key={b.id}>
                  <Link href={`/bonds/lc/${b.id}`} className="block space-y-2 px-5 py-3 hover:bg-surface-2/40">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-sm font-medium text-ink-1">{b.lcNumber}</span>
                      <span className={`text-sm tabular-nums ${b.tone === 'err' ? 'font-semibold text-err' : b.tone === 'warn' ? 'font-medium text-warn' : 'text-ink-2'}`}>
                        {b.remaining < 0 ? `${formatMoney(Math.abs(b.remaining), b.currency)} over` : `${formatMoney(b.remaining, b.currency)} left`}
                      </span>
                    </div>
                    <ProgressBar value={b.used} max={Math.max(b.limit, b.used)} marker={b.amount} tone={b.tone} label={`${b.lcNumber} balance used`} />
                    <p className="text-xs tabular-nums text-ink-3">
                      Used {formatMoney(b.used, b.currency)} of {formatMoney(b.amount, b.currency)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* 5. Recent activity */}
      <Card>
        <CardHeader title="Recent activity" />
        {(audits ?? []).length === 0 ? (
          <EmptyState compact title="No activity yet." />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {(audits ?? []).map((a) => (
              <li key={String(a.id)} className="flex flex-col gap-0.5 px-5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="min-w-0 text-ink-1">{describeAuditText(String(a.action), (a.after as Record<string, unknown> | null) ?? null)}</span>
                <time dateTime={String(a.created_at)} className="shrink-0 text-xs text-ink-3">
                  {formatRelativeDhakaTime(String(a.created_at))}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
