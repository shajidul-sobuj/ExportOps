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
import { humanizeFindingField } from '@/lib/discrepancies/labels';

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

      {/* A4 Printable Bank Submission Compliance Pack (light-paper tokens preserved in both Light and Dark themes) */}
      <article
        className="rounded-2xl print:rounded-none bg-white text-[#141a17] border border-[#e2e7e4] print:border-0 p-5 sm:p-10 print:p-0 space-y-8 shadow-sm print:shadow-none"
        style={{ colorScheme: 'light' }}
      >
        {/* Report Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b-2 border-[#141a17]">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-widest text-[#165144] font-semibold">
              ExportOps · Pre-Shipment Compliance &amp; Bank Submission Pack
            </div>
            <h1 className="text-2xl font-extrabold font-display text-[#141a17] break-words">
              {ctx.activeCompany.name}
            </h1>
            {ctx.activeCompany.legal_name && (
              <p className="text-xs text-[#3d4843] font-bengali leading-relaxed">{ctx.activeCompany.legal_name}</p>
            )}
          </div>

          <div className="text-left sm:text-right text-xs space-y-1">
            <div className="font-mono font-bold text-base tabular-nums text-[#141a17]">
              {String(shipment.reference)}
            </div>
            <div className="text-[#3d4843] tabular-nums">Generated: {generatedOn} (Asia/Dhaka)</div>
            <div>
              {openErrors.length === 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#edf7f2] text-[#165144] border border-[#9fd4bc] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>0 Open Errors — Clear for Review</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fdf0f0] text-[#b02a2a] border border-[#f2b8b8] font-semibold tabular-nums">
                  <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {openErrors.length} Open Error{openErrors.length > 1 ? 's' : ''} — Hold
                  </span>
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Shipment & LC Summary Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 text-xs">
          <div className="rounded-xl border border-[#e2e7e4] p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#3d4843] flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5 text-[#165144]" aria-hidden="true" />
              <span>Shipment Summary</span>
            </h2>
            <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
              <div>
                <dt className="text-[#5a6661]">Buyer / Applicant</dt>
                <dd className="font-semibold text-[#141a17] font-bengali leading-relaxed break-words">
                  {(shipment.buyer_name as string | null) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5a6661]">Status</dt>
                <dd className="font-semibold text-[#141a17] capitalize">
                  {String(shipment.status).replaceAll('_', ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-[#5a6661]">Planned Ship Date</dt>
                <dd className="font-mono tabular-nums text-[#141a17]">
                  {formatDhakaDate(shipment.planned_ship_date as string | null)}
                </dd>
              </div>
              <div>
                <dt className="text-[#5a6661]">Route</dt>
                <dd className="text-[#141a17] break-words">
                  {(shipment.port_of_loading as string | null) || '—'} →{' '}
                  {(shipment.port_of_discharge as string | null) || '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#5a6661]">PO Numbers</dt>
                <dd className="font-mono tabular-nums text-[#141a17] break-words">
                  {Array.isArray(shipment.po_numbers) && shipment.po_numbers.length > 0
                    ? (shipment.po_numbers as string[]).join(', ')
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#e2e7e4] p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#3d4843] flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-[#165144]" aria-hidden="true" />
              <span>Linked Letter of Credit</span>
            </h2>
            {lcObj ? (
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
                <div>
                  <dt className="text-[#5a6661]">LC Number</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#141a17] break-all">
                    {String((lcObj as { lc_number?: string }).lc_number ?? '—')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5a6661]">LC Amount (+Tol)</dt>
                  <dd className="font-mono tabular-nums text-[#141a17]">
                    {formatMoney(
                      Number((lcObj as { amount?: number }).amount ?? 0),
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}{' '}
                    (+{Number((lcObj as { tol_plus?: number }).tol_plus ?? 0)}%)
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5a6661]">Cumulative Used</dt>
                  <dd className="font-mono tabular-nums text-[#141a17]">
                    {formatMoney(
                      lcUsed,
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5a6661]">Remaining</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      lcRemaining !== null && lcRemaining < 0 ? 'text-[#b02a2a]' : 'text-[#165144]'
                    }`}
                  >
                    {formatMoney(
                      lcRemaining,
                      String((lcObj as { currency?: string }).currency ?? 'USD')
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5a6661]">LC Expiry</dt>
                  <dd className="font-mono tabular-nums text-[#141a17]">
                    {formatDhakaDate((lcObj as { expiry_date?: string | null }).expiry_date ?? null)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5a6661]">Latest Shipment</dt>
                  <dd className="font-mono tabular-nums text-[#141a17]">
                    {formatDhakaDate(
                      (lcObj as { latest_shipment_date?: string | null }).latest_shipment_date ??
                        null
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-[#5a6661] py-4">No Letter of Credit linked to this shipment.</p>
            )}
          </div>
        </section>

        {/* Attached & Confirmed Documents */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#3d4843] flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-[#165144]" aria-hidden="true" />
            <span className="tabular-nums">Attached Documents ({(docs ?? []).length})</span>
          </h2>
          {(docs ?? []).length === 0 ? (
            <p className="text-xs text-[#5a6661]">No documents uploaded for this shipment.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#e2e7e4]">
              <table className="w-full text-left text-xs tabular-nums border-collapse">
                <thead className="bg-[#f2f5f3] text-[#3d4843] uppercase border-b border-[#e2e7e4]">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Filename</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Type</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                    <th scope="col" className="px-3 py-2 font-semibold text-right">Uploaded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e7e4]">
                  {(docs ?? []).map((d) => (
                    <tr key={String(d.id)}>
                      <td className="px-3 py-2 font-medium text-[#141a17]">
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#5a6661] shrink-0" aria-hidden="true" />
                          <span className="break-all">{String(d.original_filename)}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#3d4843] whitespace-nowrap">
                        {DOC_TYPE_LABELS[d.doc_type as DocType] ?? String(d.doc_type)}
                      </td>
                      <td className="px-3 py-2 capitalize font-mono text-[#141a17] whitespace-nowrap">
                        {String(d.status as DocStatus).replaceAll('_', ' ')}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-[#3d4843] text-right whitespace-nowrap">
                        {formatDhakaDate(String(d.created_at))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Deterministic rule checks */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#3d4843] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#165144]" aria-hidden="true" />
              <span>Discrepancy Check Results ({RULE_RANGE})</span>
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#3d4843]">
              {openErrors.length} open err · {openWarnings.length} open warn · {findingRows.length}{' '}
              total
            </span>
          </div>

          {findingRows.length === 0 ? (
            <div className="rounded-xl border border-[#9fd4bc] bg-[#edf7f2] p-4 text-xs text-[#165144] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#165144] shrink-0" aria-hidden="true" />
              <span>No problems found. Documents agree with each other and with the LC.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {findingRows.map((f) => (
                <div
                  key={String(f.id)}
                  className="rounded-xl border border-[#e2e7e4] p-3.5 text-xs space-y-1.5 break-inside-avoid"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold border ${
                          f.severity === 'error'
                            ? 'bg-[#fdf0f0] text-[#b02a2a] border-[#f2b8b8]'
                            : 'bg-[#fef9e7] text-[#8a5c00] border-[#e8c668]'
                        }`}
                      >
                        {f.severity === 'error' ? (
                          <AlertOctagon className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>
                          {String(f.rule_id)} · {String(f.severity)}
                        </span>
                      </span>
                      <span className="font-semibold text-[#141a17]">{String(f.title)}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#f2f5f3] text-[#3d4843] capitalize font-mono">
                      {String(f.status)}
                    </span>
                  </div>
                  {f.detail && <p className="text-[#3d4843] leading-relaxed">{String(f.detail)}</p>}
                  {(f.value_a !== null || f.value_b !== null) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3 pt-1 font-mono text-[11px] tabular-nums">
                      <div className="bg-[#f2f5f3] border border-[#e2e7e4] rounded p-2 min-w-0">
                        <span className="text-[#5a6661] block">
                          {humanizeFindingField(f.field_a as string | null, 'Doc A')}
                        </span>
                        <span className="text-[#141a17] font-bengali leading-relaxed break-words block mt-0.5">
                          {f.value_a !== null ? String(f.value_a) : '—'}
                        </span>
                      </div>
                      <div className="bg-[#f2f5f3] border border-[#e2e7e4] rounded p-2 min-w-0">
                        <span className="text-[#5a6661] block">
                          {humanizeFindingField(f.field_b as string | null, 'Doc B')}
                        </span>
                        <span className="text-[#141a17] font-bengali leading-relaxed break-words block mt-0.5">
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
        <footer className="pt-6 border-t border-[#e2e7e4] space-y-6 break-inside-avoid">
          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 sm:gap-8 text-xs">
            <div className="space-y-8">
              <div className="font-semibold text-[#3d4843]">Prepared &amp; Verified By (Commercial)</div>
              <div className="border-t border-[#5a6661] pt-1.5 text-[#5a6661]">
                Name, Signature &amp; Date
              </div>
            </div>
            <div className="space-y-8">
              <div className="font-semibold text-[#3d4843]">Approved For Bank Submission</div>
              <div className="border-t border-[#5a6661] pt-1.5 text-[#5a6661]">
                Commercial Manager / Authorised Signatory
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#5a6661] leading-relaxed tabular-nums">
            Audit events recorded: {(audits ?? []).length}. ExportOps flags possible discrepancies
            using deterministic rules ({RULE_RANGE}); your export team remains responsible for all final
            documents submitted to banks, buyers, and customs authorities.
          </p>
        </footer>
      </article>
    </div>
  );
}
