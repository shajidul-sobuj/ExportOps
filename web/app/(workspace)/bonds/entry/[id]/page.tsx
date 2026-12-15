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
import { daysUntilDhaka, deadlineTone, formatDaysLeft, formatDhakaDate } from '@/lib/format';

export default async function BondEntryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany || !ctx.role) redirect('/login');

  const { id } = await params;
  const supabase = await createClient();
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
      .select('id, qty_used, used_on, note, shipment_id, shipments ( reference )')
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
          <nav aria-label="Breadcrumb" className="flex items-center gap-1">
            <Link href="/bonds?tab=bonds" className="hover:text-ink-1 hover:underline">
              LCs &amp; Bonds
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-ink-2">{KIND_LABELS[String(entry.kind)] ?? 'Bond entry'}</span>
          </nav>
        }
        title={<span className="font-mono tracking-normal">{entry.reference_no}</span>}
        description={entry.material_description ? String(entry.material_description) : undefined}
        meta={
          <>
            <LcBondStatusChip status={String(entry.status)} />
            {entry.issuer && <Badge tone="neutral">{String(entry.issuer)}</Badge>}
            {isOpen && expiryDays !== null && (
              <Badge tone={deadlineTone(expiryDays) === 'neutral' ? 'neutral' : deadlineTone(expiryDays)} icon={CalendarClock}>
                {expiryDays < 0 ? `Expired ${formatDaysLeft(expiryDays)}` : `Expires in ${formatDaysLeft(expiryDays)}`}
              </Badge>
            )}
          </>
        }
        actions={<BondCloseButton bondId={String(entry.id)} status={String(entry.status)} />}
      />

      <BalanceSummary
        figures={[
          { label: 'Allowed', value: qty(allowed) },
          { label: 'Used', value: qty(used) },
          { label: 'Remaining', value: qty(remaining), tone: remaining < 0 ? 'err' : 'ok' },
          { label: 'Expiry', value: formatDhakaDate(entry.expiry_date), hint: isOpen && expiryDays !== null ? formatDaysLeft(expiryDays) : undefined },
        ]}
        bar={<BalanceBar used={used} limit={allowed} label="Used of allowed quantity" />}
      />

      <Card>
        <CardHeader
          title={`Recorded use (${rows.length})`}
                    action={
            isOpen ? (
              <Button size="sm" asChild>
                <Link href={`/bonds?tab=bonds&use=${entry.id}`}>Record use</Link>
              </Button>
            ) : undefined
          }
        />
        {rows.length === 0 ? (
          <CardBody className="pt-0">
            <EmptyState compact title="No use recorded yet" />
          </CardBody>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Date</Th>
                <Th numeric>Quantity</Th>
                <Th>Shipment</Th>
                <Th>Note</Th>
                {isAdmin && (
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                )}
              </tr>
            </THead>
            <TBody>
              {rows.map((u) => {
                const shipObj = (Array.isArray(u.shipments) ? u.shipments[0] : u.shipments) as { reference?: string } | null;
                return (
                  <Tr key={u.id}>
                    <Td className="whitespace-nowrap">{formatDhakaDate(u.used_on)}</Td>
                    <Td numeric className="font-semibold text-ink-1">
                      {qty(Number(u.qty_used ?? 0))}
                    </Td>
                    <Td>
                      {shipObj?.reference ? (
                        <Link href={`/shipments/${u.shipment_id}`} className="font-mono text-brand hover:underline">
                          {shipObj.reference}
                        </Link>
                      ) : (
                        <span className="text-ink-3">—</span>
                      )}
                    </Td>
                    <Td className="max-w-[320px] truncate">{u.note || <span className="text-ink-3">—</span>}</Td>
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
        )}
      </Card>
    </div>
  );
}

const KIND_LABELS: Record<string, string> = {
  ud: 'Utilization declaration',
  back_to_back_lc: 'Back-to-back LC',
  bond_licence: 'Bond licence',
};
