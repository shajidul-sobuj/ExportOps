import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClipboardList, Plus } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { getAuthContext } from '@/lib/auth/tenancy';
import { formatDhakaDate } from '@/lib/format';
import { getLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n/translations';
import { createClient } from '@/lib/supabase/server';

export default async function OrdersPage() {
  const [ctx, locale] = await Promise.all([getAuthContext(), getLocale()]);
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  const { t } = createTranslator(locale);

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;
  const [{ data: orders, error }, { data: shipments }] = await Promise.all([
    supabase.from('orders').select('id, po_number, buyer_name, shipment_id, currency, created_at').eq('company_id', companyId).order('created_at', { ascending: false }),
    supabase.from('shipments').select('id, reference').eq('company_id', companyId),
  ]);
  if (error) throw new Error('Could not load orders', { cause: error });
  const reference = new Map((shipments ?? []).map((s) => [String(s.id), String(s.reference)]));

  const newButton = (
    <Button asChild variant="primary">
      <Link href="/orders/new">
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('order.new')}
      </Link>
    </Button>
  );
  return (
    <div className="space-y-6">
      <PageHeader title={t('order.title')} description={t('order.desc')} actions={newButton} />
      <Card>
        {(orders ?? []).length === 0 ? (
          <EmptyState icon={ClipboardList} title={t('order.empty')} description={t('order.desc')} />
        ) : (
          <Table>
            <THead>
              <Tr>
                <Th>{t('order.po')}</Th>
                <Th>{t('order.buyer')}</Th>
                <Th>{t('order.shipment')}</Th>
                <Th>{t('order.issue_date')}</Th>
              </Tr>
            </THead>
            <TBody>
              {(orders ?? []).map((o) => (
                <Tr key={String(o.id)}>
                  <Td>
                    <Link href={`/orders/${o.id}`} className="rounded font-mono font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                      {String(o.po_number)}
                    </Link>
                  </Td>
                  <Td>{String(o.buyer_name)}</Td>
                  <Td className="font-mono">{o.shipment_id ? (reference.get(String(o.shipment_id)) ?? '—') : '—'}</Td>
                  <Td className="whitespace-nowrap tabular-nums">{formatDhakaDate(String(o.created_at))}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
