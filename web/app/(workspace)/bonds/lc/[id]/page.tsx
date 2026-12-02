import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BalanceBar from '@/components/domain/BalanceBar';
import LcCloseButton from '@/components/workspace/LcCloseButton';
import { computeLcBalance, formatDhakaDate, formatMoney } from '@/lib/format';

export default async function LcDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const { id } = await params;
  const supabase = await createClient();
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

  return (
    <div className="space-y-6">
      <Link href="/bonds" className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to BondIQ</span>
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono text-ink-1">{lc.lc_number}</h1>
          <p className="mt-1 text-sm text-ink-3 font-bengali">
            {lc.applicant_name || 'Applicant not set'} → {lc.beneficiary_name || 'Beneficiary not set'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lc.document_id && (
            <Link
              href={`/documents/${lc.document_id}/review`}
              className="rounded-lg border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06]"
            >
              View original LC
            </Link>
          )}
          <LcCloseButton lcId={String(lc.id)} status={String(lc.status)} />
        </div>
      </div>

      <section className="rounded-2xl bg-surface-1 border border-line-strong p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-xs text-ink-3">LC Amount</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {formatMoney(calc.amount, lc.currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">Used (confirmed invoices)</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {formatMoney(calc.used, lc.currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">Remaining</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {formatMoney(calc.remaining, lc.currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-3">Remaining (+{calc.tolPlus}% tol.)</div>
            <div className="mt-1 font-mono font-semibold text-ink-1">
              {formatMoney(calc.remainingWithTolerance, lc.currency)}
            </div>
          </div>
        </div>
        <BalanceBar used={calc.used} limit={calc.amount} toleranceLimit={calc.maxWithTolerance} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink-1">LC Terms</h2>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-ink-3">Issue Date</dt>
              <dd className="mt-0.5 text-ink-1">{formatDhakaDate(lc.issue_date)}</dd>
            </div>
            <div>
              <dt className="text-ink-3">Expiry Date</dt>
              <dd className="mt-0.5 text-ink-1">{formatDhakaDate(lc.expiry_date)}</dd>
            </div>
            <div>
              <dt className="text-ink-3">Latest Shipment</dt>
              <dd className="mt-0.5 text-ink-1">{formatDhakaDate(lc.latest_shipment_date)}</dd>
            </div>
            <div>
              <dt className="text-ink-3">Presentation Period</dt>
              <dd className="mt-0.5 text-ink-1">
                {lc.presentation_days ? `${lc.presentation_days} days` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-3">Incoterm</dt>
              <dd className="mt-0.5 text-ink-1">{lc.incoterm || '—'}</dd>
            </div>
            <div>
              <dt className="text-ink-3">Ports</dt>
              <dd className="mt-0.5 text-ink-1">
                {lc.port_of_loading || '—'} → {lc.port_of_discharge || '—'}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-line space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-3 uppercase">Required Documents</h3>
            {requiredDocs.length === 0 ? (
              <p className="text-xs text-ink-3">None specified.</p>
            ) : (
              <ul className="list-disc list-inside text-xs text-ink-2 space-y-0.5">
                {requiredDocs.map((d, i) => (
                  <li key={i}>
                    {d.document} ({d.originals ?? 0} orig / {d.copies ?? 0} copies)
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-1">
            Linked Shipments ({(shipments ?? []).length})
          </h2>
          {(shipments ?? []).length === 0 ? (
            <p className="text-xs text-ink-3">No shipments linked to this LC yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {(shipments ?? []).map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                  <Link href={`/shipments/${s.id}`} className="font-mono text-emerald-400 hover:underline">
                    {s.reference}
                  </Link>
                  <span className="text-ink-3">{formatDhakaDate(s.planned_ship_date)}</span>
                  <span className="capitalize text-ink-2">{String(s.status).replaceAll('_', ' ')}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-line space-y-2">
            <h3 className="text-xs font-semibold uppercase text-ink-3">Audit Trail</h3>
            {(audits ?? []).length === 0 ? (
              <p className="text-xs text-ink-3">No audit events recorded yet.</p>
            ) : (
              <ul className="space-y-1 text-xs text-ink-3">
                {(audits ?? []).map((a) => (
                  <li key={a.id} className="flex justify-between">
                    <span className="font-mono text-ink-2">{a.action}</span>
                    <span>{formatDhakaDate(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
