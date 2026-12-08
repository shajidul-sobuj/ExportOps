import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { DEFAULT_PLAN_PRICES, type PaidPlan } from '@/lib/billing/sslcommerz';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';

export default async function BillingInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) {
    redirect('/login');
  }

  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: invoice } = await supabase
    .from('billing_invoices')
    .select(
      'id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at'
    )
    .eq('company_id', ctx.activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!invoice) {
    notFound();
  }

  const planKey = (invoice.plan as PaidPlan) in DEFAULT_PLAN_PRICES ? (invoice.plan as PaidPlan) : 'starter';
  const planMeta = DEFAULT_PLAN_PRICES[planKey];
  const isPaid = invoice.status === 'paid';
  const methodLabel =
    invoice.payment_method === 'sslcommerz'
      ? 'SSLCommerz Online Gateway'
      : invoice.payment_method === 'bkash'
        ? 'bKash Merchant Payment'
        : 'Bank Wire / EFT Transfer';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <PrintReportToolbar
        backHref="/settings"
        backLabel="Back to Settings"
        title={`Invoice ${String(invoice.invoice_number)}`}
      />

      {sp.paid === '1' && (
        <div className="print:hidden rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 font-medium">
          Payment verified! Your workspace plan has been upgraded automatically.
        </div>
      )}

      <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 space-y-8 print:border-0 print:shadow-none print:p-0">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-emerald-700 font-semibold">
              ExportOps · {isPaid ? 'Tax Receipt / Invoice' : 'Proforma Invoice'}
            </p>
            <h1 className="mt-1 text-2xl font-bold font-mono tracking-tight text-slate-900">
              {String(invoice.invoice_number)}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Issued: {formatDhakaDate(String(invoice.issued_at))} (Asia/Dhaka)
            </p>
          </div>
          <div className="text-right">
            <span
              className={`inline-block rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider border ${
                isPaid
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
              }`}
            >
              {isPaid ? 'PAID' : String(invoice.status).toUpperCase()}
            </span>
            {invoice.paid_at && (
              <p className="mt-1.5 text-xs text-slate-500">
                Paid on {formatDhakaDate(String(invoice.paid_at))}
              </p>
            )}
          </div>
        </header>

        {/* Bill From / Bill To */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Billed By
            </p>
            <p className="font-semibold text-slate-900">ExportOps Compliance Platform</p>
            <p className="text-xs text-slate-600">Dhaka, Bangladesh</p>
            <p className="text-xs text-slate-600">AI Pre-Shipment Document &amp; LC Control Tower</p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Billed To
            </p>
            <p className="font-semibold text-slate-900">
              {ctx.activeCompany.legal_name || ctx.activeCompany.name}
            </p>
            {ctx.activeCompany.bin_vat_number && (
              <p className="text-xs font-mono text-slate-600">
                BIN / VAT: {ctx.activeCompany.bin_vat_number}
              </p>
            )}
            <p className="text-xs text-slate-600">
              {ctx.activeCompany.billing_email || ctx.user.email}
            </p>
          </div>
        </section>

        {/* Line Item Table */}
        <section>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-50 text-left text-xs uppercase text-slate-600">
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Billing Cycle</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-4 px-3">
                  <div className="font-semibold text-slate-900">{planMeta.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{planMeta.summary}</div>
                </td>
                <td className="py-4 px-3 text-slate-600">30 Days</td>
                <td className="py-4 px-3 text-right font-mono font-semibold text-slate-900">
                  {formatMoney(Number(invoice.amount), String(invoice.currency))}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900">
                <td colSpan={2} className="py-3 px-3 text-right font-semibold text-slate-900">
                  Total Due ({String(invoice.currency)})
                </td>
                <td className="py-3 px-3 text-right font-mono text-lg font-bold text-slate-900">
                  {formatMoney(Number(invoice.amount), String(invoice.currency))}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Payment Details */}
        <section className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Method:</span>
            <span className="font-medium text-slate-900">{methodLabel}</span>
          </div>
          {invoice.payment_reference && (
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction / Reference:</span>
              <span className="font-mono font-medium text-slate-900">
                {String(invoice.payment_reference)}
              </span>
            </div>
          )}
          {invoice.notes && (
            <div className="pt-1 border-t border-slate-200">
              <span className="text-slate-500">Notes: </span>
              <span>{String(invoice.notes)}</span>
            </div>
          )}
          {!isPaid && (
            <p className="pt-2 text-[11px] text-slate-500">
              Quote invoice number <strong className="font-mono text-slate-800">{String(invoice.invoice_number)}</strong> on your bank transfer or bKash settlement reference. Your plan activates within 1 business day upon verification.
            </p>
          )}
        </section>

        <footer className="pt-4 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
          <span>ExportOps · Export Compliance Control Tower</span>
          <span>Computer-generated invoice · No physical signature required</span>
        </footer>
      </article>
    </div>
  );
}
