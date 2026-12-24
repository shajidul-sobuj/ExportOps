import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';
import { getAuthContext } from '@/lib/auth/tenancy';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { getLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n/translations';
import type { buildOrderDocuments } from '@/lib/orders/build-docs';
import { createClient } from '@/lib/supabase/server';

type Docs = ReturnType<typeof buildOrderDocuments>;
const qty = (n: number | null) => (n === null ? '' : n.toLocaleString('en-US'));
const kg = (n: number | null) => (n === null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 }));

/** Printable frozen version. Bank documents stay English in both languages (docs/BN_GLOSSARY.md). */
export default async function IssuedDocumentPage({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const [ctx, locale] = await Promise.all([getAuthContext(), getLocale()]);
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect('/onboarding');
  const { id, docId } = await params;
  if (![id, docId].every((v) => z.string().uuid().safeParse(v).success)) notFound();

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from('issued_documents')
    .select('*')
    .eq('company_id', ctx.activeCompany.id)
    .eq('order_id', id)
    .eq('id', docId)
    .maybeSingle();
  if (!doc) notFound();
  const { t } = createTranslator(locale);

  const inv = doc.kind === 'invoice' ? (doc.frozen_values as Docs['invoice']) : null;
  const pl = doc.kind === 'packing_list' ? (doc.frozen_values as Docs['packing_list']) : null;
  const facts: [string, string | null | undefined][] = [
    [inv ? 'Invoice no.' : 'Packing list no.', String(doc.number)],
    ['Date', formatDhakaDate(String(doc.issued_on))],
    ['PO no.', (inv ?? pl)?.po_numbers.join(', ')],
    ['LC no.', inv?.lc_number],
    ['LC date', inv?.lc_date ? formatDhakaDate(inv.lc_date) : null],
    ['Terms', inv?.incoterm],
    ['Port of loading', (inv ?? pl)?.port_of_loading],
    ['Port of discharge', (inv ?? pl)?.port_of_discharge],
    ['Country of origin', inv?.country_of_origin],
  ];
  const cell = 'border border-[#c9d1cc] px-2 py-1.5 align-top';
  const right = `${cell} text-right tabular-nums whitespace-nowrap`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PrintReportToolbar backHref={`/orders/${id}`} backLabel={t('order.back')} title={t('order.version', { number: Number(doc.version) })} />
      <article className="space-y-6 rounded-2xl border border-[#e2e7e4] bg-white p-5 text-sm text-[#141a17] shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none" style={{ colorScheme: 'light' }}>
        <header className="border-b-2 border-[#141a17] pb-4 text-center">
          <p className="text-base font-bold">{inv?.seller_name ?? pl?.exporter_name}</p>
          <h1 className="mt-1 text-xl font-bold uppercase tracking-wide">{inv ? 'Commercial Invoice' : 'Packing List'}</h1>
        </header>

        <section className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold text-[#3d4843]">Buyer / consignee</h2>
            <p className="mt-1 font-semibold">{inv?.buyer_name ?? pl?.consignee_name}</p>
            {inv?.buyer_address && <p className="whitespace-pre-wrap">{inv.buyer_address}</p>}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-[#3d4843]">{k}</dt>
                <dd className="break-words font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="overflow-x-auto print:overflow-visible">
          {inv && (
            <table className="w-full border-collapse text-xs">
              <thead className="bg-[#f1f4f2] text-left">
                <tr>
                  {['Style', 'Description', 'HS code'].map((h) => <th key={h} className={cell}>{h}</th>)}
                  {[`Quantity (${inv.quantity_unit})`, `Unit price (${inv.currency})`, `Amount (${inv.currency})`].map((h) => <th key={h} className={right}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {inv.line_items.map((l, i) => (
                  <tr key={i} className="break-inside-avoid">
                    <td className={cell}>{l.style_number}</td>
                    <td className={cell}>{l.description}</td>
                    <td className={cell}>{l.hs_code}</td>
                    <td className={right}>{qty(l.quantity)}</td>
                    <td className={right}>{(l.unit_price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</td>
                    <td className={right}>{formatMoney(l.amount ?? 0)}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td className={cell} colSpan={3}>Total</td>
                  <td className={right}>{qty(inv.total_quantity)}</td>
                  <td className={right} />
                  <td className={right}>{formatMoney(inv.total_amount ?? 0, inv.currency ?? undefined)}</td>
                </tr>
              </tbody>
            </table>
          )}
          {pl && (
            <table className="w-full border-collapse text-xs">
              <thead className="bg-[#f1f4f2] text-left">
                <tr>
                  {['Carton no.', 'Style', 'Colour / size'].map((h) => <th key={h} className={cell}>{h}</th>)}
                  {['Cartons', `Quantity (${pl.quantity_unit})`, 'Net weight (kg)', 'Gross weight (kg)'].map((h) => <th key={h} className={right}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {pl.carton_lines.map((l, i) => (
                  <tr key={i} className="break-inside-avoid">
                    <td className={`${cell} tabular-nums`}>{l.carton_from}–{l.carton_to}</td>
                    <td className={cell}>{l.style_number}</td>
                    <td className={cell}>{l.color}</td>
                    <td className={right}>{qty((l.carton_to ?? 0) - (l.carton_from ?? 0) + 1)}</td>
                    <td className={right}>{qty(l.quantity_pcs)}</td>
                    <td className={right}>{kg(l.net_weight_kg)}</td>
                    <td className={right}>{kg(l.gross_weight_kg)}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td className={cell} colSpan={3}>Total</td>
                  <td className={right}>{qty(pl.total_cartons)}</td>
                  <td className={right}>{qty(pl.total_quantity)}</td>
                  <td className={right}>{kg(pl.net_weight_kg)}</td>
                  <td className={right}>{kg(pl.gross_weight_kg)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        <footer className="flex justify-end pt-16">
          <p className="w-56 border-t border-[#141a17] pt-2 text-center text-xs">Authorised signature</p>
        </footer>
      </article>
    </div>
  );
}
