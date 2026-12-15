import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarClock, ChevronRight, FileText } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BalanceBar from '@/components/domain/BalanceBar';
import BalanceSummary, { TermRow } from '@/components/domain/BalanceSummary';
import { LcBondStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import LcCloseButton from '@/components/workspace/LcCloseButton';
import LcEditModalButton from '@/components/workspace/LcEditModalButton';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { hasBengali } from '@/lib/discrepancies/labels';
import { humanizeAction } from '@/lib/audit/labels';
import {
  computeLcBalance,
  daysUntilDhaka,
  deadlineTone,
  formatDhakaDate,
  formatDhakaDateTime,
  formatMoney,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ShipmentStatus } from '@/lib/documents/constants';
import { getTranslator } from '@/lib/i18n/server';
import type { Translator } from '@/lib/i18n/translations';

export default async function LcDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const { id } = await params;
  const supabase = await createClient();
  const { t, tn, locale } = await getTranslator();
  const companyId = ctx.activeCompany.id;

  const [{ data: lc }, { data: balance }, { data: shipments }, { data: audits }] = await Promise.all([
    supabase.from('lcs').select('*').eq('company_id', companyId).eq('id', id).maybeSingle(),
    supabase.from('lc_balances').select('*').eq('company_id', companyId).eq('lc_id', id).maybeSingle(),
    supabase
      .from('shipments')
      .select('id, reference, buyer_name, status, planned_ship_date')
      .eq('company_id', companyId)
      .eq('lc_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('audit_log')
      .select('id, action, created_at')
      .eq('company_id', companyId)
      .eq('entity_id', id)
      .order('created_at', { ascending: false })
      .limit(15),
  ]);

  if (!lc) notFound();

  const calc = computeLcBalance({
    amount: Number(lc.amount ?? 0),
    tolPlus: Number(lc.tol_plus ?? 0),
    used: Number(balance?.used ?? 0),
    status: String(lc.status),
  });

  const requiredDocs = Array.isArray(lc.required_documents)
    ? (lc.required_documents as { document?: string; originals?: number; copies?: number }[])
    : [];
  const expiryDays = daysUntilDhaka(lc.expiry_date as string | null);
  const currency = String(lc.currency ?? 'USD');
  const linked = shipments ?? [];
  const applicant = (lc.applicant_name as string | null) ?? null;
  const beneficiary = (lc.beneficiary_name as string | null) ?? null;
  const isOpen = String(lc.status) === 'open';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <nav aria-label={t('ship.breadcrumb')} className="flex items-center gap-1">
            <Link href="/bonds" className="hover:text-ink-1 hover:underline">
              {t('bonds.title')}
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-ink-2">{t('lc.breadcrumb_lc')}</span>
          </nav>
        }
        title={<span className="font-mono tracking-normal">{lc.lc_number}</span>}
        description={
          <span className={cn((hasBengali(applicant) || hasBengali(beneficiary)) && 'font-bengali leading-relaxed')}>
            {t('lc.applicant_to', { applicant: applicant || t('bonds.applicant_not_set'), beneficiary: beneficiary || t('lc.beneficiary_not_set') })}
          </span>
        }
        meta={
          <>
            <LcBondStatusChip status={String(lc.status)} />
            {isOpen && expiryDays !== null && (
              <Badge tone={deadlineTone(expiryDays) === 'neutral' ? 'neutral' : deadlineTone(expiryDays)} icon={CalendarClock}>
                {expiryDays < 0 ? t('lc.expired_ago', { days: tn('time.days', -expiryDays) }) : expiryDays === 0 ? t('lc.expires_today') : t('lc.expires_in', { days: tn('time.days', expiryDays) })}
              </Badge>
            )}
          </>
        }
        actions={
          <>
            {lc.document_id && (
              <Button asChild>
                <Link href={`/documents/${lc.document_id}/review`}>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  {t('lc.original')}
                </Link>
              </Button>
            )}
            <LcEditModalButton
              lc={{
                id: String(lc.id),
                lc_number: String(lc.lc_number),
                currency,
                amount: Number(lc.amount ?? 0),
                tol_plus: Number(lc.tol_plus ?? 0),
                tol_minus: Number(lc.tol_minus ?? 0),
                expiry_date: (lc.expiry_date as string | null) ?? null,
                latest_shipment_date: (lc.latest_shipment_date as string | null) ?? null,
                presentation_days:
                  lc.presentation_days !== null && lc.presentation_days !== undefined ? Number(lc.presentation_days) : null,
                incoterm: (lc.incoterm as string | null) ?? null,
                port_of_loading: (lc.port_of_loading as string | null) ?? null,
                port_of_discharge: (lc.port_of_discharge as string | null) ?? null,
              }}
            />
            <LcCloseButton lcId={String(lc.id)} status={String(lc.status)} />
          </>
        }
      />

      <BalanceSummary
        title={t('bonds.col_balance')}
        figures={[
          { label: t('lc.amount'), value: formatMoney(calc.amount, currency) },
          { label: t('bonds.col_used'), value: formatMoney(calc.used, currency), hint: t('lc.used_hint') },
          {
            label: t('bonds.col_remaining'),
            value: formatMoney(calc.remaining, currency),
            tone: calc.remaining < 0 ? 'err' : 'neutral',
          },
          {
            label: t('lc.with_tolerance', { pct: calc.tolPlus }),
            value: formatMoney(calc.remainingWithTolerance, currency),
            tone: calc.remainingWithTolerance < 0 ? 'err' : 'ok',
          },
        ]}
        bar={
          <BalanceBar
            used={calc.used}
            limit={calc.amount}
            toleranceLimit={calc.maxWithTolerance}
            label={t('lc.used_of_amount')}
            detail={
              calc.tolPlus > 0
                ? t('lc.marker_detail', { max: formatMoney(calc.maxWithTolerance, currency) })
                : undefined
            }
          />
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader title={t('lc.terms')} />
            <CardBody className="pt-0">
              <dl className="divide-y divide-line">
                <TermRow label={t('lc.t_issue')}>{formatDhakaDate(lc.issue_date)}</TermRow>
                <TermRow label={t('lc.t_expiry')}>
                  {formatDhakaDate(lc.expiry_date)}
                  {lc.expiry_place ? <span className="text-ink-3"> · {String(lc.expiry_place)}</span> : null}
                </TermRow>
                <TermRow label={t('lc.t_latest_ship')}>{formatDhakaDate(lc.latest_shipment_date)}</TermRow>
                <TermRow label={t('lc.t_presentation')}>{lc.presentation_days ? t('lc.days_count', { count: Number(lc.presentation_days) }) : '—'}</TermRow>
                <TermRow label={t('lc.t_tolerance')}>
                  +{Number(lc.tol_plus ?? 0)}% / −{Number(lc.tol_minus ?? 0)}%
                </TermRow>
                <TermRow label={t('lc.t_partial')}>{yesNo(t, lc.partial_allowed)}</TermRow>
                <TermRow label={t('lc.t_transhipment')}>{yesNo(t, lc.transhipment_allowed)}</TermRow>
                <TermRow label={t('lc.t_incoterm')} mono>
                  {lc.incoterm || '—'}
                </TermRow>
                <TermRow label={t('ship.route')}>
                  {lc.port_of_loading || '—'} → {lc.port_of_discharge || '—'}
                </TermRow>
                <TermRow label={t('lc.t_issuing_bank')}>{lc.issuing_bank || '—'}</TermRow>
                <TermRow label={t('lc.t_advising_bank')}>{lc.advising_bank || '—'}</TermRow>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('ship.required_documents')} description={t('lc.req_docs_desc')} />
            <CardBody className="pt-0">
              {requiredDocs.length === 0 ? (
                <p className="text-sm text-ink-3">{t('lc.none_listed')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {requiredDocs.map((d, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="text-ink-1">{d.document}</span>
                      <span className="shrink-0 text-xs tabular-nums text-ink-3">
                        {t('lc.originals_copies', { originals: d.originals ?? 0, copies: d.copies ?? 0 })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('lc.linked_shipments', { count: linked.length })} />
            {linked.length === 0 ? (
              <CardBody className="pt-0">
                <p className="text-sm text-ink-3">{t('lc.no_linked')}</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {linked.map((s) => (
                  <li key={s.id}>
                    <Link href={`/shipments/${s.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/40">
                      <span className="min-w-0">
                        <span className="block font-mono text-sm font-semibold text-brand">{s.reference}</span>
                        <span className={cn('block truncate text-xs text-ink-3', hasBengali(s.buyer_name) && 'font-bengali')}>
                          {s.buyer_name || t('ship.buyer_not_set')} · {t('ships.ships_on', { date: formatDhakaDate(s.planned_ship_date) })}
                        </span>
                      </span>
                      <ShipmentStatusChip status={s.status as ShipmentStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title={t('ship.tab_activity')} />
            <CardBody className="pt-0">
              {(audits ?? []).length === 0 ? (
                <p className="text-sm text-ink-3">{t('lc.no_changes')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {(audits ?? []).map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="text-ink-1">{humanizeAction(String(a.action), locale)}</span>
                      <time className="shrink-0 text-xs tabular-nums text-ink-3" dateTime={String(a.created_at)}>
                        {formatDhakaDateTime(a.created_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

function yesNo(t: Translator['t'], v: unknown): string {
  if (v === true) return t('lc.allowed');
  if (v === false) return t('lc.not_allowed');
  return '—';
}
