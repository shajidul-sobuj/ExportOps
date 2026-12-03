import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarClock, History, Scale, Ship } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import BalanceBar from '@/components/domain/BalanceBar';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import { LcBondStatusChip } from '@/components/domain/StatusChip';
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
      <Breadcrumbs
        items={[
          { label: 'BondIQ', href: '/bonds' },
          { label: 'Bonds & UDs', href: '/bonds' },
          { label: String(entry.reference_no), mono: true },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-mono text-ink-1">{entry.reference_no}</h1>
              <LcBondStatusChip status={String(entry.status)} />
            </div>
            <p className="mt-1 text-sm text-ink-3 inline-flex items-center gap-2 flex-wrap">
              <span>{entry.issuer || 'Issuer not specified'}</span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Expiry {formatDhakaDate(entry.expiry_date)}</span>
              </span>
            </p>
          </div>
        </div>
        <BondCloseButton bondId={String(entry.id)} status={String(entry.status)} />
      </div>

      <section className="rounded-2xl bg-surface-1 border border-line-strong p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="rounded-xl bg-surface-2/60 border border-line p-3.5">
            <div className="text-xs text-ink-3">Allowed</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {allowed} {entry.unit}
            </div>
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-3.5">
            <div className="text-xs text-ink-3">Used</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {used} {entry.unit}
            </div>
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-3.5">
            <div className="text-xs text-ink-3">Remaining</div>
            <div
              className={`mt-1 font-mono font-semibold ${
                remaining < 0 ? 'text-rose-400' : 'text-emerald-300'
              }`}
            >
              {remaining} {entry.unit}
            </div>
          </div>
        </div>
        <BalanceBar used={used} limit={allowed} />
      </section>

      <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-ink-1">
            Utilization history ({(utilizations ?? []).length})
          </h2>
        </div>

        {(utilizations ?? []).length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-3">No utilizations recorded yet.</div>
        ) : (
          <div className="divide-y divide-line">
            {(utilizations ?? []).map((u) => {
              const shipObj = Array.isArray(u.shipments) ? u.shipments[0] : u.shipments;
              return (
                <div
                  key={u.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-ink-1">
                        {u.qty_used} {entry.unit}
                      </span>
                      <span className="text-ink-3">on {formatDhakaDate(u.used_on)}</span>
                      {shipObj && (shipObj as { reference?: string }).reference && (
                        <Link
                          href={`/shipments/${u.shipment_id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 font-mono text-emerald-400 hover:underline"
                        >
                          <Ship className="w-3 h-3" />
                          <span>{(shipObj as { reference?: string }).reference}</span>
                        </Link>
                      )}
                    </div>
                    {u.note && <p className="text-ink-3">{u.note}</p>}
                  </div>
                  {isAdmin && (
                    <DeleteUtilizationButton
                      bondId={String(entry.id)}
                      utilizationId={String(u.id)}
                    />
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
