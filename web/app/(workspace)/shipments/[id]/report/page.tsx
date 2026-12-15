import { notFound, redirect } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Landmark,
  ShieldCheck,
  Ship,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';
import { DOC_TYPE_LABELS, type DocStatus, type DocType } from '@/lib/documents/constants';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { RULE_RANGE } from '@/lib/discrepancies/rule-catalogue';

export default async function ShipmentReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const { id } = await params;
  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  const [{ data: shipment }, { data: docs }, { data: discrepancies }, { data: audits }] =
    await Promise.all([
      supabase
        .from('shipments')
        .select('*, lcs ( id, lc_number, currency, amount, tol_plus, expiry_date, latest_shipment_date, required_documents )')
        .eq('company_id', companyId)
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('documents')
        .select('id, doc_type, status, original_filename, page_count, created_at')
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('discrepancies')
        .select('*')
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select('id, action, created_at')
        .eq('company_id', companyId)
        .eq('entity_id', id)
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

  if (!shipment) notFound();

  const lcObj = Array.isArray(shipment.lcs) ? shipment.lcs[0] : shipment.lcs;
  let lcRemaining: number | null = null;
  let lcUsed: number | null = null;
  if (shipment.lc_id) {
    const { data: bal } = await supabase
      .from('lc_balances')
      .select('used, remaining')
      .eq('company_id', companyId)
      .eq('lc_id', shipment.lc_id)
      .maybeSingle();
    if (bal) {
      lcUsed = Number(bal.used ?? 0);
      lcRemaining = Number(bal.remaining ?? 0);
    }
  }

  const findingRows = discrepancies ?? [];
  const openErrors = findingRows.filter((f) => f.status === 'open' && f.severity === 'error');
  const openWarnings = findingRows.filter((f) => f.status === 'open' && f.severity === 'warning');
  const generatedOn = formatDhakaDate(new Date().toISOString());

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PrintReportToolbar shipmentId={String(shipment.id)} reference={String(shipment.reference)} />

      {/* A4 Printable Bank Submission Compliance Pack */}
      <article className="rounded-2xl print:rounded-none bg-white text-slate-900 border border-slate-200 print:border-0 p-6 sm:p-10 print:p-0 space-y-8 shadow-sm print:shadow-none">
        {/* Report Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b-2 border-slate-900">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-700 font-semibold">
              ExportOps · Pre-Shipment Compliance &amp; Bank Submission Pack
            </div>
            <h1 className="text-2xl font-extrabold font-display text-slate-900">
              {ctx.activeCompany.name}
            </h1>
            {ctx.activeCompany.legal_name && (
              <p className="text-xs text-slate-600 font-bengali">{ctx.activeCompany.legal_name}</p>
            )}
          </div>

          <div className="text-right text-xs space-y-1">
            <div className="font-mono font-bold text-base text-slate-900">
              {String(shipment.reference)}
            </div>
            <div className="text-slate-600">Generated: {generatedOn} (Asia/Dhaka)</div>
            <div>
              {openErrors.length === 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>0 Open Errors — Clear for Review</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-err border border-rose-300 font-semibold">
                  <AlertOctagon className="w-3.5 h-3.5" />
                  <span>
                    {openErrors.length} Open Error{openErrors.length > 1 ? 's' : ''} — Hold
                  </span>
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Shipment & LC Summary Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5 text-emerald-700" />
              <span>Shipment Summary</span>
            </h2>
            <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
              <div>
                <dt className="text-slate-500">Buyer / Applicant</dt>
                <dd className="font-semibold text-slate-900 font-bengali">
                  {(shipment.buyer_name as string | null) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold text-slate-900 capitalize">
                  {String(shipment.status).replaceAll('_', ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Planned Ship Date</dt>
                <dd className="font-mono text-slate-900">
                  {formatDhakaDate(shipment.planned_ship_date as string | null)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Route</dt>
                <dd className="text-slate-900">
                  {(shipment.port_of_loading as string | null) || '—'} →{' '}
                  {(shipment.port_of_discharge as string | null) || '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">PO Numbers</dt>
                <dd className="font-mono text-slate-900">
                  {Array.isArray(shipment.po_numbers) && shipment.po_numbers.length > 0
                    ? (shipment.po_numbers as string[]).join(', ')
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-emerald-700" />
              <span>Linked Letter of Credit</span>
            </h2>
            {lcObj ? (
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
                <div>
                  <dt className="text-slate-500">LC Number</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {String((lcObj as { lc_number?: string }).lc_number ?? '—')}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">LC Amount (+Tol)</dt>
                  <dd className="font-mono text-slate-900">
                    {formatMoney(
                      Number((lcObj as { amount?: number }).amount ?? 0),
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}{' '}
                    (+{Number((lcObj as { tol_plus?: number }).tol_plus ?? 0)}%)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Cumulative Used</dt>
                  <dd className="font-mono text-slate-900">
                    {formatMoney(
                      lcUsed,
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Remaining</dt>
                  <dd
                    className={`font-mono font-semibold ${
                      lcRemaining !== null && lcRemaining < 0 ? 'text-err' : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(
                      lcRemaining,
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">LC Expiry</dt>
                  <dd className="font-mono text-slate-900">
                    {formatDhakaDate((lcObj as { expiry_date?: string | null }).expiry_date ?? null)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Latest Shipment</dt>
                  <dd className="font-mono text-slate-900">
                    {formatDhakaDate(
                      (lcObj as { latest_shipment_date?: string | null }).latest_shipment_date ??
                        null
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-slate-500 py-4">No Letter of Credit linked to this shipment.</p>
            )}
          </div>
        </section>

        {/* Attached & Confirmed Documents */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-emerald-700" />
            <span>Attached Documents ({(docs ?? []).length})</span>
          </h2>
          {(docs ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No documents uploaded for this shipment.</p>
          ) : (
            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">Filename</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(docs ?? []).map((d) => (
                  <tr key={String(d.id)}>
                    <td className="px-3 py-2 font-medium text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{String(d.original_filename)}</span>
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {DOC_TYPE_LABELS[d.doc_type as DocType] ?? String(d.doc_type)}
                    </td>
                    <td className="px-3 py-2 capitalize font-mono text-slate-800">
                      {String(d.status as DocStatus).replaceAll('_', ' ')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {formatDhakaDate(String(d.created_at))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Deterministic rule checks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Discrepancy Check Results ({RULE_RANGE})</span>
            </h2>
            <span className="text-xs font-mono text-slate-600">
              {openErrors.length} open err · {openWarnings.length} open warn · {findingRows.length}{' '}
              total
            </span>
          </div>

          {findingRows.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>No problems found. Documents agree with each other and with the LC.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {findingRows.map((f) => (
                <div
                  key={String(f.id)}
                  className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5 break-inside-avoid"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold border ${
                          f.severity === 'error'
                            ? 'bg-rose-50 text-err border-rose-200'
                            : 'bg-amber-50 text-warn border-amber-200'
                        }`}
                      >
                        {f.severity === 'error' ? (
                          <AlertOctagon className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        <span>
                          {String(f.rule_id)} · {String(f.severity)}
                        </span>
                      </span>
                      <span className="font-semibold text-slate-900">{String(f.title)}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 capitalize font-mono">
                      {String(f.status)}
                    </span>
                  </div>
                  {f.detail && <p className="text-slate-600">{String(f.detail)}</p>}
                  {(f.value_a !== null || f.value_b !== null) && (
                    <div className="grid grid-cols-2 gap-3 pt-1 font-mono text-[11px]">
                      <div className="bg-slate-50 border border-slate-200 rounded p-2">
                        <span className="text-slate-500 block">{String(f.field_a ?? 'Doc A')}</span>
                        <span className="text-slate-900 font-bengali">
                          {f.value_a !== null ? String(f.value_a) : '—'}
                        </span>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2">
                        <span className="text-slate-500 block">{String(f.field_b ?? 'Doc B')}</span>
                        <span className="text-slate-900 font-bengali">
                          {f.value_b !== null ? String(f.value_b) : '—'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sign-off & Disclaimer */}
        <footer className="pt-6 border-t border-slate-200 space-y-6 break-inside-avoid">
          <div className="grid grid-cols-2 gap-8 text-xs">
            <div className="space-y-8">
              <div className="font-semibold text-slate-700">Prepared &amp; Verified By (Commercial)</div>
              <div className="border-t border-slate-400 pt-1.5 text-slate-500">
                Name, Signature &amp; Date
              </div>
            </div>
            <div className="space-y-8">
              <div className="font-semibold text-slate-700">Approved For Bank Submission</div>
              <div className="border-t border-slate-400 pt-1.5 text-slate-500">
                Commercial Manager / Authorised Signatory
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Audit events recorded: {(audits ?? []).length}. ExportOps flags possible discrepancies
            using deterministic rules ({RULE_RANGE}); your export team remains responsible for all final
            documents submitted to banks, buyers, and customs authorities.
          </p>
        </footer>
      </article>
    </div>
  );
}
