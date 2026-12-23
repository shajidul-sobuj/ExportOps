import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarClock, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import BalanceBar from '@/components/domain/BalanceBar';
import BalanceSummary from '@/components/domain/BalanceSummary';
import { LcBondStatusChip } from '@/components/domain/StatusChip';
import { BondCloseButton, DeleteUtilizationButton } from '@/components/workspace/BondDetailActions';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { daysUntilDhaka, deadlineTone, formatDaysLeft, formatDhakaDate, formatMoney } from '@/lib/format';
import { hasBengali } from '@/lib/discrepancies/labels';
import { cn } from '@/lib/utils';
import { getTranslator } from '@/lib/i18n/server';
import type { MessageKey } from '@/lib/i18n/translations';

export default async function BondEntryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany || !ctx.role) redirect('/login');

  const { id } = await params;
  const supabase = await createClient();
  const { t, tn, locale } = await getTranslator();
  const companyId = ctx.activeCompany.id;

  const [{ data: entry }, { data: balance }, { data: utilizations }] = await Promise.all([
    supabase.from('bond_entries').select('*').eq('company_id', companyId).eq('id', id).maybeSingle(),
    supabase
      .from('bond_balances')
      .select('*')
      .eq('company_id', companyId)
      .eq('bond_entry_id', id)
      .maybeSingle(),
    supabase
      .from('bond_utilizations')
      .select('id, qty_used, amount_used, currency, is_auto, used_on, note, shipment_id, shipments ( reference )')
      .eq('company_id', companyId)
      .eq('bond_entry_id', id)
      .order('used_on', { ascending: false }),
  ]);

  if (!entry) notFound();

  const allowed = Number(entry.allowed_qty ?? 0);
  const used = Number(balance?.used ?? 0);
  const remaining = Number(balance?.remaining ?? allowed - used);
  const isAdmin = canDeleteData(ctx.role);
  const expiryDays = daysUntilDhaka(entry.expiry_date as string | null);
  const unit = String(entry.unit ?? 'KG');
  const isOpen = String(entry.status) === 'open';
  const rows = utilizations ?? [];
  const qty = (n: number) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)} ${unit}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <nav aria-label={t('ship.breadcrumb')} className="flex items-center gap-1">
            <Link href="/bonds?tab=bonds" className="hover:text-ink-1 hover:underline">
              {t('bonds.title')}
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-ink-2">{t(KIND_KEYS[String(entry.kind)] ?? 'bond.entry')}</span>
          </nav>
        }
        title={<span className="font-mono tracking-normal">{entry.reference_no}</span>}
        description={
          entry.material_description ? (
            <span className={cn(hasBengali(String(entry.material_description)) && 'font-bengali leading-relaxed')}>
              {String(entry.material_description)}
            </span>
          ) : undefined
        }
        meta={
          <>
            <LcBondStatusChip status={String(entry.status)} />
            {entry.issuer && <Badge tone="neutral">{String(entry.issuer)}</Badge>}
            {isOpen && expiryDays !== null && (
              <Badge tone={deadlineTone(expiryDays) === 'neutral' ? 'neutral' : deadlineTone(expiryDays)} icon={CalendarClock}>
                {expiryDays < 0 ? t('lc.expired_ago', { days: tn('time.days', -expiryDays) }) : expiryDays === 0 ? t('lc.expires_today') : t('lc.expires_in', { days: tn('time.days', expiryDays) })}
              </Badge>
            )}
          </>
        }
        actions={<BondCloseButton bondId={String(entry.id)} status={String(entry.status)} />}
      />

      <BalanceSummary
        title={t('bonds.col_balance')}
        figures={[
          { label: t('bonds.col_allowed'), value: qty(allowed) },
          { label: t('bonds.col_used'), value: qty(used) },
          { label: t('bonds.col_remaining'), value: qty(remaining), tone: remaining < 0 ? 'err' : 'ok' },
          { label: t('bonds.col_expiry'), value: formatDhakaDate(entry.expiry_date), hint: isOpen && expiryDays !== null ? formatDaysLeft(expiryDays, locale) : undefined },
        ]}
        bar={<BalanceBar used={used} limit={allowed} label={t('bond.used_of_allowed')} />}
      />

      <Card>
        <CardHeader
          title={t('bond.recorded_use', { count: rows.length })}
                    action={
            isOpen ? (
              <Button size="sm" asChild>
                <Link href={`/bonds?tab=bonds&use=${entry.id}`}>{t('bonds.record_use')}</Link>
              </Button>
            ) : undefined
          }
        />
        {rows.length === 0 ? (
          <CardBody className="pt-0">
            <EmptyState
              compact
              title={t('bond.no_use')}
              action={
                isOpen ? (
                  <Button size="sm" asChild>
                    <Link href={`/bonds?tab=bonds&use=${entry.id}`}>{t('bonds.record_use')}</Link>
                  </Button>
                ) : undefined
              }
            />
          </CardBody>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <Th numeric>{t('bonds.f_date')}</Th>
                    <Th numeric>{t('bond.col_quantity')}</Th>
                    <Th>{t('hub.col_shipment')}</Th>
                    <Th>{t('bonds.f_note')}</Th>
                    {isAdmin && (
                      <Th>
                        <span className="sr-only">{t('hub.col_actions')}</span>
                      </Th>
                    )}
                  </tr>
                </THead>
                <TBody>
                  {rows.map((u) => {
                    const shipObj = (Array.isArray(u.shipments) ? u.shipments[0] : u.shipments) as { reference?: string } | null;
                    return (
                      <Tr key={u.id}>
                        <Td numeric className="whitespace-nowrap tabular-nums">{formatDhakaDate(u.used_on)}</Td>
                        <Td numeric className="font-semibold text-ink-1">
                          <span className="tabular-nums">{qty(Number(u.qty_used ?? 0))}</span>
                          {u.amount_used !== null && u.amount_used !== undefined && (
                            <span className="ml-2 font-mono text-xs font-normal tabular-nums text-ink-3">
                              {formatMoney(Number(u.amount_used), (u.currency as string | null) ?? undefined)}
                            </span>
                          )}
                        </Td>
                        <Td>
                          <span className="inline-flex items-center gap-1.5">
                            {shipObj?.reference ? (
                              <Link href={`/shipments/${u.shipment_id}`} className="font-mono text-brand hover:underline">
                                {shipObj.reference}
                              </Link>
                            ) : (
                              <span className="text-ink-3">—</span>
                            )}
                            {u.is_auto ? <Badge tone="info">{t('bond.auto_badge')}</Badge> : null}
                          </span>
                        </Td>
                        <Td className={cn('max-w-[320px] truncate', hasBengali(u.note as string | null) && 'font-bengali leading-relaxed')}>
                          {u.note || <span className="text-ink-3">—</span>}
                        </Td>
                        {isAdmin && (
                          <Td className="text-right">
                            <DeleteUtilizationButton bondId={String(entry.id)} utilizationId={String(u.id)} />
                          </Td>
                        )}
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            </div>

            <ul className="divide-y divide-line border-t border-line md:hidden">
              {rows.map((u) => {
                const shipObj = (Array.isArray(u.shipments) ? u.shipments[0] : u.shipments) as { reference?: string } | null;
                return (
                  <li key={u.id} className="space-y-1.5 p-4 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold tabular-nums text-ink-1">{qty(Number(u.qty_used ?? 0))}</p>
                        {u.amount_used !== null && u.amount_used !== undefined && (
                          <p className="font-mono text-xs tabular-nums text-ink-3">
                            {formatMoney(Number(u.amount_used), (u.currency as string | null) ?? undefined)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs tabular-nums text-ink-3">{formatDhakaDate(u.used_on)}</span>
                        {isAdmin && <DeleteUtilizationButton bondId={String(entry.id)} utilizationId={String(u.id)} />}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
                      {shipObj?.reference && (
                        <Link href={`/shipments/${u.shipment_id}`} className="font-mono text-brand hover:underline">
                          {shipObj.reference}
                        </Link>
                      )}
                      {u.is_auto ? <Badge tone="info" size="sm">{t('bond.auto_badge')}</Badge> : null}
                    </div>
                    {u.note && (
                      <p className={cn('text-xs text-ink-3 break-words', hasBengali(String(u.note)) && 'font-bengali leading-relaxed')}>
                        {String(u.note)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

const KIND_KEYS: Record<string, MessageKey> = {
  ud: 'bond.kind_ud_long',
  back_to_back_lc: 'kind.back_to_back_lc',
  bond_licence: 'kind.bond_licence',
};
