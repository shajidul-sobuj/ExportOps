import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  Activity,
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
  buildSetupSteps,
  isSetupChecklistDismissed,
  SETUP_DISMISSED_COOKIE,
} from '@/lib/onboarding/setup-steps';
import {
  daysUntilDhaka,
  deadlineTone,
  formatDaysLeft,
  formatDhakaDate,
  formatMoney,
  formatRelativeDhakaTime,
  todayDhakaIso,
} from '@/lib/format';
import type { DocStatus, ShipmentStatus } from '@/lib/documents/constants';
import { getTranslator } from '@/lib/i18n/server';
import { docTypeLabel } from '@/lib/i18n/labels';
import type { Translator } from '@/lib/i18n/translations';

function describeAuditText(t: Translator['t'], action: string, after: Record<string, unknown> | null): string {
  const ref = (v: unknown) => (v ? String(v) : '');
  switch (action) {
    case 'document.confirm':
      return t('audit.document_confirmed', { ref: ref(after?.invoice_number ?? after?.lc_number) });
    case 'document.processed':
      return t('audit.document_processed');
    case 'shipment.create':
      return t('audit.shipment_created', { ref: ref(after?.reference) });
    case 'lc.updated':
      return t('audit.lc_updated');
    case 'lc.closed':
      return t('audit.lc_closed');
    case 'bond.create':
      return t('audit.bond_entry_added', { ref: ref(after?.reference_no) });
    case 'bond.utilization_override':
      return t('audit.bond_overdraw');
    case 'member.invite':
      return t('audit.member_invited', { email: after?.email ? String(after.email) : t('audit.a_teammate') });
    case 'billing.invoice_created':
      return t('audit.invoice_created', { ref: ref(after?.invoice_number) });
    case 'company.create':
      return t('audit.company_created');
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
  const [{ t, tn, locale }, cookieStore] = await Promise.all([getTranslator(), cookies()]);
  const companyId = ctx.activeCompany.id;
  const setupDismissed = isSetupChecklistDismissed(
    cookieStore.get(SETUP_DISMISSED_COOKIE)?.value,
    companyId
  );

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
      if (!confirmed.has('invoice') && !manual['Commercial Invoice']) missing.push(t('dash.missing_invoice'));
      if (!confirmed.has('packing_list') && !manual['Packing List']) missing.push(t('dash.missing_packing_list'));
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
      deadlines.push({ key: `lce-${l.id}`, label: String(l.lc_number), what: t('dash.deadline_lc_expiry'), href: `/bonds/lc/${l.id}`, date: String(l.expiry_date), days: exp });
    }
    const lsd = daysUntilDhaka(l.latest_shipment_date as string | null);
    if (lsd !== null && lsd <= 30) {
      deadlines.push({ key: `lcs-${l.id}`, label: String(l.lc_number), what: t('dash.deadline_latest_shipment'), href: `/bonds/lc/${l.id}`, date: String(l.latest_shipment_date), days: lsd });
    }
  }
  for (const b of bondRows) {
    const d = daysUntilDhaka(b.expiry_date as string | null);
    if (d !== null && d <= 30) {
      deadlines.push({ key: `b-${b.id}`, label: String(b.reference_no), what: t('dash.deadline_bond_expiry', { kind: String(b.kind).replaceAll('_', ' ').toUpperCase() }), href: `/bonds/entry/${b.id}`, date: String(b.expiry_date), days: d });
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

  const steps = buildSetupSteps({
    lcCount: lcRows.length,
    shipments: shipmentRows.map((s) => ({
      id: String(s.id),
      status: String(s.status),
      documents: Array.isArray(s.documents) ? (s.documents as { doc_type?: string; status?: string }[]) : [],
    })),
    openErrorsByShipment: errCount,
    memberCount: memberCount ?? 1,
  }).map((step) => ({ label: t(step.key), href: step.href, done: step.done }));
  const isBrandNew = shipmentRows.length === 0 && lcRows.length === 0 && bondRows.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dash.title')}
        description={`${ctx.activeCompany.name} · ${formatDhakaDate(todayDhakaIso())}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/documents">
                <FileUp className="h-4 w-4" aria-hidden="true" />
                {t('action.upload_document')}
              </Link>
            </Button>
            <Button asChild variant="primary">
              <Link href="/shipments/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t('nav.new_shipment')}
              </Link>
            </Button>
          </>
        }
      />

      <SetupChecklist steps={steps} companyId={companyId} initialDismissed={setupDismissed} />

      {/* 1. Attention row */}
      <section aria-label={t('dash.needs_attention')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t('dash.stat_errors')}
          value={withErrors.length}
          hint={withErrors.length ? withErrors.map((s) => s.reference).slice(0, 2).join(', ') : t('dash.stat_errors_none')}
          icon={AlertOctagon}
          tone={withErrors.length ? 'err' : 'neutral'}
          href="/shipments?filter=errors"
        />
        <StatCard
          label={t('dash.stat_lcs')}
          value={lcsSoon.length}
          hint={lcsSoon.length ? lcsSoon.map((l) => String(l.lc_number)).slice(0, 2).join(', ') : t('dash.stat_none_due')}
          icon={Landmark}
          tone={lcsSoon.length ? 'warn' : 'neutral'}
          href="/bonds"
        />
        <StatCard
          label={t('dash.stat_bonds')}
          value={bondsSoon.length}
          hint={bondsSoon.length ? bondsSoon.map((b) => String(b.reference_no)).slice(0, 2).join(', ') : t('dash.stat_none_due')}
          icon={Scale}
          tone={bondsSoon.length ? 'warn' : 'neutral'}
          href="/bonds?tab=bonds"
        />
        <StatCard
          label={t('dash.stat_missing')}
          value={withMissing.length}
          hint={withMissing.length ? tn('count.shipments', withMissing.length) : t('dash.stat_all_present')}
          icon={FileText}
          tone={withMissing.length ? 'warn' : 'neutral'}
          href="/shipments?filter=missing"
        />
      </section>

      {/* Review queue: the fastest path to the activation moment */}
      {pendingDocs.length > 0 && (
        <Card>
          <CardHeader
            title={t('dash.review_title')}
            description={t('dash.review_desc')}
            icon={<ScanSearch className="h-4 w-4" />}
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/documents?status=needs_review">{t('dash.review_queue')}</Link>
              </Button>
            }
          />
          <ul className="divide-y divide-line border-t border-line">
            {pendingDocs.map((d) => (
              <li key={String(d.id)} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-1" title={String(d.original_filename)}>
                    {String(d.original_filename)}
                  </p>
                  <p className="text-xs text-ink-3">
                    {docTypeLabel(locale, d.doc_type as string)} · {formatRelativeDhakaTime(String(d.created_at), undefined, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <DocStatusChip status={d.status as DocStatus} />
                  <Button asChild size="sm" variant={d.status === 'failed' ? 'secondary' : 'primary'}>
                    <Link href={`/documents/${d.id}/review`}>{d.status === 'failed' ? t('action.open') : t('action.review')}</Link>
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
          title={t('dash.risk_title')}
          description={t('dash.risk_desc')}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/shipments">
                {t('action.view_all')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          }
        />
        {atRisk.length === 0 ? (
          <EmptyState
            compact
            icon={Inbox}
            title={t('dash.risk_empty')}
            description={isBrandNew ? t('dash.risk_empty_new') : t('dash.risk_empty_ok')}
            action={
              isBrandNew ? (
                <>
                  <Button asChild size="sm">
                    <Link href="/bonds">{t('dash.upload_lc')}</Link>
                  </Button>
                  <Button asChild size="sm" variant="primary">
                    <Link href="/shipments/new">{t('dash.create_shipment')}</Link>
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
                    <Th>{t('dash.col_reference')}</Th>
                    <Th>{t('dash.col_buyer')}</Th>
                    <Th numeric>{t('dash.col_ship_date')}</Th>
                    <Th numeric>{t('dash.col_days_left')}</Th>
                    <Th>{t('dash.col_status')}</Th>
                    <Th>{t('dash.col_findings')}</Th>
                    <Th>{t('dash.col_missing')}</Th>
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
                      <Td numeric className="font-mono">{formatDhakaDate(s.shipDate)}</Td>
                      <Td numeric>
                        <span className="inline-flex items-center justify-end gap-1.5 tabular-nums">
                          <Dot tone={deadlineTone(s.days)} />
                          {formatDaysLeft(s.days, locale)}
                        </span>
                      </Td>
                      <Td><ShipmentStatusChip status={s.status} /></Td>
                      <Td>
                        <span className="inline-flex gap-1.5">
                          {s.errors > 0 && <Badge tone="err" size="sm">{tn('count.errors', s.errors)}</Badge>}
                          {s.warnings > 0 && <Badge tone="warn" size="sm">{tn('count.warnings', s.warnings)}</Badge>}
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
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Dot tone={deadlineTone(s.days)} />
                        {formatDhakaDate(s.shipDate)} · {formatDaysLeft(s.days, locale)}
                      </span>
                      {s.errors > 0 && <Badge tone="err" size="sm">{tn('count.errors', s.errors)}</Badge>}
                      {s.warnings > 0 && <Badge tone="warn" size="sm">{tn('count.warnings', s.warnings)}</Badge>}
                      {s.missing.length > 0 && <span>{t('dash.missing_list', { list: s.missing.join(', ') })}</span>}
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
          <CardHeader title={t('dash.deadlines_title')} description={t('dash.deadlines_desc')} icon={<CalendarClock className="h-4 w-4" />} />
          {deadlines.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarClock}
              title={t('dash.deadlines_empty')}
              description={t('dash.deadlines_empty_desc')}
              action={
                <Button asChild size="sm" variant="secondary">
                  <Link href="/bonds">{t('dash.deadlines_cta')}</Link>
                </Button>
              }
            />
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
                      {formatDaysLeft(d.days, locale)}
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
            title={t('dash.balances_title')}
            description={t('dash.balances_desc')}
            icon={<Landmark className="h-4 w-4" />}
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/bonds">{t('dash.balances_all')}</Link>
              </Button>
            }
          />
          {lowestBalances.length === 0 ? (
            <EmptyState
              compact
              icon={Landmark}
              title={t('dash.balances_empty')}
              description={t('dash.balances_empty_desc')}
              action={
                <Button asChild size="sm" variant="secondary">
                  <Link href="/bonds">{t('dash.upload_lc')}</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {lowestBalances.map((b) => (
                <li key={b.id}>
                  <Link href={`/bonds/lc/${b.id}`} className="block space-y-2 px-5 py-3 hover:bg-surface-2/40">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-mono text-sm font-medium text-ink-1" title={b.lcNumber}>
                        {b.lcNumber}
                      </span>
                      <span className={`shrink-0 text-sm tabular-nums ${b.tone === 'err' ? 'font-semibold text-err' : b.tone === 'warn' ? 'font-medium text-warn' : 'text-ink-2'}`}>
                        {b.remaining < 0 ? t('dash.balance_over', { amount: formatMoney(Math.abs(b.remaining), b.currency) }) : t('dash.balance_left', { amount: formatMoney(b.remaining, b.currency) })}
                      </span>
                    </div>
                    <ProgressBar value={b.used} max={Math.max(b.limit, b.used)} marker={b.amount} tone={b.tone} label={t('dash.balance_used_label', { lc: b.lcNumber })} />
                    <p className="text-xs tabular-nums text-ink-3">
                      {t('dash.balance_used', { used: formatMoney(b.used, b.currency), amount: formatMoney(b.amount, b.currency) })}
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
        <CardHeader title={t('dash.activity_title')} />
        {(audits ?? []).length === 0 ? (
          <EmptyState
            compact
            icon={Activity}
            title={t('dash.activity_empty')}
            description={t('dash.activity_empty_desc')}
            action={
              <Button asChild size="sm" variant="secondary">
                <Link href="/documents">{t('action.upload_document')}</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {(audits ?? []).map((a) => (
              <li key={String(a.id)} className="flex flex-col gap-0.5 px-5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="min-w-0 text-ink-1">{describeAuditText(t, String(a.action), (a.after as Record<string, unknown> | null) ?? null).replace(/\s{2,}/g, ' ').trim()}</span>
                <time dateTime={String(a.created_at)} className="shrink-0 text-xs tabular-nums text-ink-3">
                  {formatRelativeDhakaTime(String(a.created_at), undefined, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
