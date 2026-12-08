import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  Calendar,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  History,
  Landmark,
  Navigation,
  Ship,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BalanceBar from '@/components/domain/BalanceBar';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import CircularRing from '@/components/domain/CircularRing';
import { LcBondStatusChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import LcCloseButton from '@/components/workspace/LcCloseButton';
import LcEditModalButton from '@/components/workspace/LcEditModalButton';
import { computeLcBalance, daysUntilDhaka, formatDhakaDate, formatMoney } from '@/lib/format';
import type { ShipmentStatus } from '@/lib/documents/constants';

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
  const expiryDays = daysUntilDhaka(lc.expiry_date as string | null);
  const usedPct = calc.amount > 0 ? Math.round((calc.used / calc.amount) * 100) : 0;
  const expiryPct = expiryDays === null ? 50 : Math.max(5, Math.min(100, Math.round((expiryDays / 60) * 100)));

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'BondIQ', href: '/bonds' },
          { label: 'LCs', href: '/bonds' },
          { label: String(lc.lc_number), mono: true },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-mono text-ink-1">{lc.lc_number}</h1>
              <LcBondStatusChip status={String(lc.status)} />
            </div>
            <p className="mt-1 text-sm text-ink-3 font-bengali flex items-center gap-1.5 flex-wrap">
              <span>{lc.applicant_name || 'Applicant not set'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-ink-3" />
              <span>{lc.beneficiary_name || 'Beneficiary not set'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lc.document_id && (
            <Link
              href={`/documents/${lc.document_id}/review`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06] transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>View original LC</span>
              <ExternalLink className="w-3 h-3 text-ink-3" />
            </Link>
          )}
          <LcEditModalButton
            lc={{
              id: String(lc.id),
              lc_number: String(lc.lc_number),
              currency: String(lc.currency ?? 'USD'),
              amount: Number(lc.amount ?? 0),
              tol_plus: Number(lc.tol_plus ?? 0),
              tol_minus: Number(lc.tol_minus ?? 0),
              expiry_date: (lc.expiry_date as string | null) ?? null,
              latest_shipment_date: (lc.latest_shipment_date as string | null) ?? null,
              presentation_days:
                lc.presentation_days !== null && lc.presentation_days !== undefined
                  ? Number(lc.presentation_days)
                  : null,
              incoterm: (lc.incoterm as string | null) ?? null,
              port_of_loading: (lc.port_of_loading as string | null) ?? null,
              port_of_discharge: (lc.port_of_discharge as string | null) ?? null,
            }}
          />
          <LcCloseButton lcId={String(lc.id)} status={String(lc.status)} />
        </div>
      </div>

      <section className="rounded-3xl bg-surface-1 border border-line p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {/* Brainie-style Circular Utilization & Expiry Countdown Rings */}
          <div className="flex items-center gap-5 shrink-0">
            <div className="flex flex-col items-center gap-1">
              <CircularRing
                percent={usedPct}
                centerText={`${usedPct}%`}
                subText="used"
                tone={calc.remainingWithTolerance < 0 ? 'err' : usedPct >= 85 ? 'warn' : 'ok'}
              />
              <span className="text-[11px] font-medium text-ink-3">LC Utilized</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <CircularRing
                percent={expiryPct}
                centerText={expiryDays === null ? '—' : expiryDays < 0 ? '0d' : `${expiryDays}d`}
                subText={expiryDays !== null && expiryDays < 0 ? 'expired' : 'left'}
                tone={expiryDays !== null && expiryDays <= 3 ? 'err' : expiryDays !== null && expiryDays <= 14 ? 'warn' : 'forest'}
              />
              <span className="text-[11px] font-medium text-ink-3">Expiry</span>
            </div>
          </div>

          <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">LC Amount</div>
              <div className="mt-1 font-mono font-semibold text-ink-1">
                {formatMoney(calc.amount, lc.currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Used (confirmed)</div>
              <div className="mt-1 font-mono font-semibold text-ink-1">
                {formatMoney(calc.used, lc.currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Remaining</div>
              <div
                className={`mt-1 font-mono font-semibold ${
                  calc.remaining < 0 ? 'text-[#DD5555]' : 'text-[#165144] dark:text-[#41B784]'
                }`}
              >
                {formatMoney(calc.remaining, lc.currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-2/60 border border-line p-3.5">
              <div className="text-xs text-ink-3">Incl. +{calc.tolPlus}% tol.</div>
              <div
                className={`mt-1 font-mono font-semibold ${
                  calc.remainingWithTolerance < 0 ? 'text-[#DD5555]' : 'text-ink-1'
                }`}
              >
                {formatMoney(calc.remainingWithTolerance, lc.currency)}
              </div>
            </div>
          </div>
        </div>
        <BalanceBar used={calc.used} limit={calc.amount} toleranceLimit={calc.maxWithTolerance} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>LC Terms</span>
          </h2>
          <dl className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-ink-3 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>Issue Date</span>
              </dt>
              <dd className="mt-1 text-ink-1 font-medium">{formatDhakaDate(lc.issue_date)}</dd>
            </div>
            <div>
              <dt className="text-ink-3 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-amber-400" />
                <span>Expiry Date</span>
              </dt>
              <dd className="mt-1 text-ink-1 font-medium">{formatDhakaDate(lc.expiry_date)}</dd>
            </div>
            <div>
              <dt className="text-ink-3 flex items-center gap-1">
                <Ship className="w-3 h-3" />
                <span>Latest Shipment</span>
              </dt>
              <dd className="mt-1 text-ink-1 font-medium">
                {formatDhakaDate(lc.latest_shipment_date)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-3 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>Presentation Period</span>
              </dt>
              <dd className="mt-1 text-ink-1 font-medium">
                {lc.presentation_days ? `${lc.presentation_days} days` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-3">Incoterm</dt>
              <dd className="mt-1 text-ink-1 font-mono font-medium">{lc.incoterm || '—'}</dd>
            </div>
            <div>
              <dt className="text-ink-3 flex items-center gap-1">
                <Navigation className="w-3 h-3" />
                <span>Ports</span>
              </dt>
              <dd className="mt-1 text-ink-1 font-medium">
                {lc.port_of_loading || '—'} → {lc.port_of_discharge || '—'}
              </dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-line space-y-2">
            <h3 className="text-xs font-semibold text-ink-3 uppercase tracking-wider flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Required Documents</span>
            </h3>
            {requiredDocs.length === 0 ? (
              <p className="text-xs text-ink-3">None specified.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-ink-2">
                {requiredDocs.map((d, i) => (
                  <li
                    key={i}
                    className="rounded-lg bg-surface-2/60 border border-line px-3 py-2 flex items-center justify-between"
                  >
                    <span className="font-medium text-ink-1">{d.document}</span>
                    <span className="font-mono text-[11px] text-ink-3">
                      {d.originals ?? 0} orig / {d.copies ?? 0} copies
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-surface-1 border border-line p-5 space-y-5">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
              <Ship className="w-4 h-4 text-emerald-400" />
              <span>Linked Shipments ({(shipments ?? []).length})</span>
            </h2>
            {(shipments ?? []).length === 0 ? (
              <p className="text-xs text-ink-3">No shipments linked to this LC yet.</p>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                {(shipments ?? []).map((s) => (
                  <div
                    key={s.id}
                    className="px-3.5 py-2.5 bg-surface-2/40 flex items-center justify-between gap-2 text-xs"
                  >
                    <Link
                      href={`/shipments/${s.id}`}
                      className="font-mono font-semibold text-emerald-400 hover:underline"
                    >
                      {s.reference}
                    </Link>
                    <span className="text-ink-3">{formatDhakaDate(s.planned_ship_date)}</span>
                    <ShipmentStatusChip status={s.status as ShipmentStatus} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-line space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              <span>Audit Trail</span>
            </h3>
            {(audits ?? []).length === 0 ? (
              <p className="text-xs text-ink-3">No audit events recorded yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-ink-3">
                {(audits ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-ink-2">
                      <Activity className="w-3 h-3 text-ink-3" />
                      <span>{a.action}</span>
                    </span>
                    <span className="font-mono text-[11px]">{formatDhakaDate(a.created_at)}</span>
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
