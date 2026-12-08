import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarClock, History, Scale, Ship } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import BalanceBar from '@/components/domain/BalanceBar';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import CircularRing from '@/components/domain/CircularRing';
import { LcBondStatusChip } from '@/components/domain/StatusChip';
import {
  BondCloseButton,
  DeleteUtilizationButton,
} from '@/components/workspace/BondDetailActions';
import { daysUntilDhaka, formatDhakaDate } from '@/lib/format';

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
  const usedPct = allowed > 0 ? Math.round((used / allowed) * 100) : 0;
  const expiryDays = daysUntilDhaka(entry.expiry_date as string | null);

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

      <section className="rounded-3xl bg-surface-1 border border-line p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="flex items-center gap-5 shrink-0">
            <div className="flex flex-col items-center gap-1">
              <CircularRing
                percent={usedPct}
                centerText={`${usedPct}%`}
                subText="used"
                tone={remaining < 0 ? 'err' : usedPct >= 90 ? 'warn' : 'ok'}
              />
              <span className="text-[11px] font-medium text-ink-3">Entitlement</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <CircularRing
                percent={expiryDays === null ? 50 : Math.max(5, Math.min(100, Math.round((expiryDays / 90) * 100)))}
                centerText={expiryDays === null ? '—' : expiryDays < 0 ? '0d' : `${expiryDays}d`}
                subText={expiryDays !== null && expiryDays < 0 ? 'expired' : 'left'}
                tone={expiryDays !== null && expiryDays <= 7 ? 'err' : expiryDays !== null && expiryDays <= 14 ? 'warn' : 'forest'}
              />
              <span className="text-[11px] font-medium text-ink-3">UD Validity</span>
            </div>
          </div>

          <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Allowed</div>
              <div className="mt-1 font-mono font-semibold text-ink-1">
                {allowed} {entry.unit}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Used</div>
              <div className="mt-1 font-mono font-semibold text-ink-1">
                {used} {entry.unit}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Remaining</div>
              <div
                className={`mt-1 font-mono font-semibold ${
                  remaining < 0 ? 'text-[#DD5555]' : 'text-[#165144] dark:text-[#41B784]'
                }`}
              >
                {remaining} {entry.unit}
              </div>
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
