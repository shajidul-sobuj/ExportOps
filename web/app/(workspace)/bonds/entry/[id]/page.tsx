import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import BalanceBar from '@/components/domain/BalanceBar';
import {
  BondCloseButton,
  DeleteUtilizationButton,
} from '@/components/workspace/BondDetailActions';
import { formatDhakaDate } from '@/lib/format';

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

  return (
    <div className="space-y-6">
      <Link href="/bonds" className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to BondIQ</span>
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono text-ink-1">{entry.reference_no}</h1>
          <p className="mt-1 text-sm text-ink-3">
            {entry.issuer || 'Issuer not specified'} &middot; Expiry {formatDhakaDate(entry.expiry_date)}
          </p>
        </div>
        <BondCloseButton bondId={String(entry.id)} status={String(entry.status)} />
      </div>

      <section className="rounded-2xl bg-surface-1 border border-line-strong p-5 space-y-4">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs text-ink-3">Allowed</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {allowed} {entry.unit}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">Used</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {used} {entry.unit}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">Remaining</div>
            <div
              className={`mt-1 font-mono font-semibold ${
                remaining < 0 ? 'text-rose-400' : 'text-ink-1'
              }`}
            >
              {remaining} {entry.unit}
            </div>
          </div>
        </div>
        <BalanceBar used={used} limit={allowed} />
      </section>

      <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="text-sm font-semibold text-ink-1">
            Utilization history ({(utilizations ?? []).length})
          </h2>
        </div>

        {(utilizations ?? []).length === 0 ? (
          <div className="p-6 text-xs text-ink-3">No utilizations recorded yet.</div>
        ) : (
          <div className="divide-y divide-line">
            {(utilizations ?? []).map((u) => {
              const shipObj = Array.isArray(u.shipments) ? u.shipments[0] : u.shipments;
              return (
                <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-ink-1">
                      {u.qty_used} {entry.unit}
                    </span>{' '}
                    <span className="text-ink-3">on {formatDhakaDate(u.used_on)}</span>
                    {shipObj && (shipObj as { reference?: string }).reference && (
                      <Link
                        href={`/shipments/${u.shipment_id}`}
                        className="ml-2 font-mono text-emerald-400 hover:underline"
                      >
                        {(shipObj as { reference?: string }).reference}
                      </Link>
                    )}
                    {u.note && <p className="mt-0.5 text-ink-3">{u.note}</p>}
                  </div>
                  {isAdmin && (
                    <DeleteUtilizationButton bondId={String(entry.id)} utilizationId={String(u.id)} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
