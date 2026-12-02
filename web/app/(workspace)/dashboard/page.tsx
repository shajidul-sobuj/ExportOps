import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  FileUp,
  PackagePlus,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BalanceBar from '@/components/domain/BalanceBar';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import { daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

function describeAuditAction(action: string, after: Record<string, unknown> | null): string {
  switch (action) {
    case 'document.confirm':
      return `Confirmed document${after?.invoice_number ? ` ${after.invoice_number}` : after?.lc_number ? ` ${after.lc_number}` : ''}`;
    case 'document.processed':
      return 'AI extraction completed and ready for review';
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
    case 'company.create':
      return 'Created company workspace';
    default:
      return action.replaceAll('.', ' ');
  }
}

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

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
  ] = await Promise.all([
    supabase
      .from('shipments')
      .select('id, reference, buyer_name, status, planned_ship_date, lc_id, documents ( doc_type, status )')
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
      .limit(10),
    supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('company_id', companyId),
  ]);

  const shipmentRows = shipments ?? [];
  const lcRows = lcs ?? [];
  const bondRows = bonds ?? [];

  // Map open error/warning counts per shipment
  const errCountByShip = new Map<string, number>();
  const warnCountByShip = new Map<string, number>();
  for (const d of openDiscrepancies ?? []) {
    const sid = String(d.shipment_id);
    if (d.severity === 'error') errCountByShip.set(sid, (errCountByShip.get(sid) ?? 0) + 1);
    if (d.severity === 'warning') warnCountByShip.set(sid, (warnCountByShip.get(sid) ?? 0) + 1);
  }

  // Enrich shipments with missing docs and risk scores
  const enrichedShipments = shipmentRows.map((s) => {
    const sid = String(s.id);
    const docs = Array.isArray(s.documents) ? s.documents : [];
    const confirmedTypes = new Set(
      docs
        .filter((d) => (d as { status?: string }).status === 'confirmed')
        .map((d) => String((d as { doc_type?: string }).doc_type))
    );
    const missing: string[] = [];
    if (!confirmedTypes.has('invoice')) missing.push('Invoice');
    if (!confirmedTypes.has('packing_list')) missing.push('Packing List');
    const errors = errCountByShip.get(sid) ?? 0;
    const warnings = warnCountByShip.get(sid) ?? 0;
    const daysLeft = daysUntilDhaka(s.planned_ship_date as string | null);
    return {
      id: sid,
      reference: String(s.reference),
      buyer_name: (s.buyer_name as string | null) ?? null,
      status: s.status as ShipmentStatus,
      planned_ship_date: (s.planned_ship_date as string | null) ?? null,
      daysLeft,
      errors,
      warnings,
      missing,
    };
  });

  const activeShipments = enrichedShipments.filter(
    (s) => s.status !== 'shipped' && s.status !== 'closed'
  );
  const shipmentsWithErrors = activeShipments.filter((s) => s.errors > 0);
  const shipmentsMissingDocs = activeShipments.filter((s) => s.missing.length > 0);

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
    .sort((a, b) => {
      const da = a.daysLeft ?? 9999;
      const db = b.daysLeft ?? 9999;
      if (da !== db) return da - db;
      return b.errors - a.errors;
    })
    .slice(0, 10);

  // Upcoming deadlines in next 30 days
  const deadlines: { label: string; kind: string; date: string; daysLeft: number; href: string }[] = [];
  for (const l of lcRows) {
    const expD = daysUntilDhaka(l.expiry_date as string | null);
    if (expD !== null && expD <= 30) {
      deadlines.push({
        label: `LC ${l.lc_number} expiry`,
        kind: 'LC expiry',
        date: String(l.expiry_date),
        daysLeft: expD,
        href: `/bonds/lc/${l.id}`,
      });
    }
    const shipD = daysUntilDhaka(l.latest_shipment_date as string | null);
    if (shipD !== null && shipD <= 30) {
      deadlines.push({
        label: `LC ${l.lc_number} latest shipment`,
        kind: 'Latest shipment',
        date: String(l.latest_shipment_date),
        daysLeft: shipD,
        href: `/bonds/lc/${l.id}`,
      });
    }
  }
  for (const b of bondRows) {
    const expD = daysUntilDhaka(b.expiry_date as string | null);
    if (expD !== null && expD <= 30) {
      deadlines.push({
        label: `${String(b.kind).toUpperCase()} ${b.reference_no} expiry`,
        kind: 'Bond expiry',
        date: String(b.expiry_date),
        daysLeft: expD,
        href: `/bonds/entry/${b.id}`,
      });
    }
  }
  deadlines.sort((a, b) => a.daysLeft - b.daysLeft);

  // Lowest 5 LC balances
  const lowestLcs = (lcBalances ?? [])
    .map((b) => ({
      id: String(b.lc_id),
      lc_number: String(b.lc_number),
      currency: (b.currency as string | null) ?? 'USD',
      amount: Number(b.amount ?? 0),
      tol_plus: Number(b.tol_plus ?? 0),
      used: Number(b.used ?? 0),
      remaining: Number(b.remaining ?? 0),
    }))
    .sort((a, b) => a.remaining - b.remaining)
    .slice(0, 5);

  const isBrandNew = shipmentRows.length === 0 && lcRows.length === 0 && bondRows.length === 0;
  const setupDone = lcRows.length > 0 && shipmentRows.length > 0 && (memberCount ?? 1) > 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-1">Control Tower</h1>
        <p className="mt-1 text-sm text-ink-3">
          What is at risk this week for{' '}
          <span className="text-ink-1 font-medium">{ctx.activeCompany.name}</span>.
        </p>
      </div>

      {/* 1. Attention row (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/shipments"
          className="rounded-xl bg-surface-1 border border-line hover:border-rose-500/40 p-4 transition-colors"
        >
          <div className="text-xs text-ink-3">Shipments with open errors</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono ${
              shipmentsWithErrors.length > 0 ? 'text-rose-400' : 'text-ink-1'
            }`}
          >
            {shipmentsWithErrors.length}
          </div>
        </Link>

        <Link
          href="/bonds"
          className="rounded-xl bg-surface-1 border border-line hover:border-amber-500/40 p-4 transition-colors"
        >
          <div className="text-xs text-ink-3">LCs expiring within 14 days</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono ${
              lcsExpiring14.length > 0 ? 'text-amber-300' : 'text-ink-1'
            }`}
          >
            {lcsExpiring14.length}
          </div>
        </Link>

        <Link
          href="/bonds"
          className="rounded-xl bg-surface-1 border border-line hover:border-amber-500/40 p-4 transition-colors"
        >
          <div className="text-xs text-ink-3">Bonds expiring within 14 days</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono ${
              bondsExpiring14.length > 0 ? 'text-amber-300' : 'text-ink-1'
            }`}
          >
            {bondsExpiring14.length}
          </div>
        </Link>

        <Link
          href="/shipments"
          className="rounded-xl bg-surface-1 border border-line hover:border-amber-500/40 p-4 transition-colors"
        >
          <div className="text-xs text-ink-3">Shipments missing required docs</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono ${
              shipmentsMissingDocs.length > 0 ? 'text-amber-300' : 'text-ink-1'
            }`}
          >
            {shipmentsMissingDocs.length}
          </div>
        </Link>
      </div>

      {isBrandNew ? (
        <section className="rounded-2xl bg-surface-1 border border-line-strong p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-ink-1">
              Nothing at risk right now. Upload an LC or create a shipment to get started.
            </h2>
            <p className="text-sm text-ink-3 max-w-md mx-auto">
              Upload a letter of credit or create your first shipment workspace to catch discrepancies before bank submission.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/bonds"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload an LC</span>
            </Link>
            <Link
              href="/shipments/new"
              className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm px-4 py-2.5"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Create a shipment</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* 2. At-risk shipments */}
          <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span>At-risk shipments</span>
              </h2>
              <Link href="/shipments" className="text-xs text-emerald-400 hover:underline">
                View all
              </Link>
            </div>
            {atRiskShipments.length === 0 ? (
              <div className="p-6 text-sm text-ink-3">
                All active shipments are clear of open errors and missing documents.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {atRiskShipments.map((s) => (
                  <Link
                    key={s.id}
                    href={`/shipments/${s.id}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/[0.02]"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold text-emerald-400">{s.reference}</span>
                        <ShipmentStatusChip status={s.status} />
                      </div>
                      <div className="text-xs text-ink-3">
                        {s.buyer_name || 'No buyer'} &middot; Ship {formatDhakaDate(s.planned_ship_date)}
                        {s.daysLeft !== null ? ` (${s.daysLeft}d)` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {s.errors > 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                          {s.errors} err
                        </span>
                      )}
                      {s.warnings > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {s.warnings} warn
                        </span>
                      )}
                      {s.missing.length > 0 && (
                        <span className="text-ink-3">Missing: {s.missing.join(', ')}</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3. Upcoming deadlines (30 days) */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-3">
              <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-emerald-400" />
                <span>Upcoming deadlines (next 30 days)</span>
              </h2>
              {deadlines.length === 0 ? (
                <p className="text-xs text-ink-3">No LC or bond deadlines in the next 30 days.</p>
              ) : (
                <div className="divide-y divide-line">
                  {deadlines.slice(0, 8).map((d, idx) => (
                    <Link
                      key={idx}
                      href={d.href}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs hover:text-emerald-300"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            d.daysLeft <= 3
                              ? 'bg-rose-400'
                              : d.daysLeft <= 14
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          }`}
                        />
                        <span className="truncate text-ink-1">{d.label}</span>
                      </div>
                      <span className="font-mono text-ink-3 shrink-0">
                        {formatDhakaDate(d.date)} ({d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d`})
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* 4. LC balances */}
            <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink-1">LC balances (lowest remaining)</h2>
                <Link href="/bonds" className="text-xs text-emerald-400 hover:underline">
                  All LCs
                </Link>
              </div>
              {lowestLcs.length === 0 ? (
                <p className="text-xs text-ink-3">No open LCs tracked yet.</p>
              ) : (
                <div className="space-y-3.5">
                  {lowestLcs.map((l) => (
                    <div key={l.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <Link href={`/bonds/lc/${l.id}`} className="font-mono text-emerald-400 hover:underline">
                          {l.lc_number}
                        </Link>
                        <span className="font-mono text-ink-2">
                          Rem: {formatMoney(l.remaining, l.currency)}
                        </span>
                      </div>
                      <BalanceBar
                        used={l.used}
                        limit={l.amount}
                        toleranceLimit={l.amount * (1 + l.tol_plus / 100)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* 5 & 6. Recent activity + Setup checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink-1">Recent activity</h2>
          {(audits ?? []).length === 0 ? (
            <p className="text-xs text-ink-3">No recent activity yet.</p>
          ) : (
            <ul className="divide-y divide-line text-xs">
              {(audits ?? []).map((a) => (
                <li key={a.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-ink-2">
                    {describeAuditAction(
                      String(a.action),
                      (a.after as Record<string, unknown> | null) ?? null
                    )}
                  </span>
                  <span className="text-ink-3 shrink-0">{formatDhakaDate(a.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {!setupDone && (
          <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink-1">Setup checklist</h2>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-ink-2">
                  <CheckCircle2
                    className={`w-4 h-4 ${lcRows.length > 0 ? 'text-emerald-400' : 'text-ink-3/40'}`}
                  />
                  <span>Upload your first LC</span>
                </span>
                {lcRows.length === 0 && (
                  <Link href="/bonds" className="text-emerald-400 hover:underline">
                    Upload
                  </Link>
                )}
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-ink-2">
                  <CheckCircle2
                    className={`w-4 h-4 ${shipmentRows.length > 0 ? 'text-emerald-400' : 'text-ink-3/40'}`}
                  />
                  <span>Create your first shipment</span>
                </span>
                {shipmentRows.length === 0 && (
                  <Link href="/shipments/new" className="text-emerald-400 hover:underline">
                    Create
                  </Link>
                )}
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-ink-2">
                  <Users
                    className={`w-4 h-4 ${(memberCount ?? 1) > 1 ? 'text-emerald-400' : 'text-ink-3/40'}`}
                  />
                  <span>Invite a teammate</span>
                </span>
                {(memberCount ?? 1) <= 1 && (
                  <Link href="/settings" className="text-emerald-400 hover:underline">
                    Invite
                  </Link>
                )}
              </li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
