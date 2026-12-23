import React from 'react';
import { DEFAULT_PLAN_PRICES, type PaidPlan } from '@/lib/billing/sslcommerz';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';

export interface BilledCompanyInfo {
  id: string;
  name: string;
  legal_name: string | null;
  bin_vat_number: string | null;
  billing_email: string | null;
}

export const INVOICE_COLUMNS =
  'id, company_id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at';

/**
 * Printable billing invoice, shared by the customer route (/settings/invoices/[id]) and the
 * Platform Admin route (/admin/invoices/[id]). Data loading and access checks stay in each page.
 */
export default function BillingInvoiceView({
  invoice,
  billedCompany,
  fallbackEmail,
  backHref,
  backLabel,
  showPaidBanner = false,
}: {
  invoice: Record<string, unknown>;
  billedCompany: BilledCompanyInfo | null;
  fallbackEmail?: string | null;
  backHref: string;
  backLabel: string;
  showPaidBanner?: boolean;
}) {
  const planKey =
    (invoice.plan as PaidPlan) in DEFAULT_PLAN_PRICES
      ? (invoice.plan as PaidPlan)
      : 'starter';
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
        backHref={backHref}
        backLabel={backLabel}
        title={`Invoice ${String(invoice.invoice_number)}`}
      />

      {showPaidBanner && (
        <div role="status" className="print:hidden rounded-xl border border-ok-solid/40 bg-ok-solid/10 px-4 py-3 text-sm text-ok font-medium">
          Payment verified. Your workspace plan has been upgraded automatically.
        </div>
      )}

      <article
        className="bg-white text-[#141a17] rounded-2xl border border-[#e2e7e4] shadow-sm p-6 sm:p-10 space-y-8 print:border-0 print:shadow-none print:p-0"
        style={{ colorScheme: 'light' }}
      >
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#141a17] pb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#165144] font-semibold">
              ExportOps · {isPaid ? 'Tax Receipt / Invoice' : 'Proforma Invoice'}
            </p>
            <h1 className="mt-1 text-2xl font-bold font-mono tabular-nums tracking-tight text-[#141a17]">
              {String(invoice.invoice_number)}
            </h1>
            <p className="mt-1 text-xs tabular-nums text-[#5a6661]">
              Issued: {formatDhakaDate(String(invoice.issued_at))} (Asia/Dhaka)
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span
              className={`inline-block rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider border ${
                isPaid
                  ? 'bg-[#edf7f2] border-[#9fd4bc] text-[#165144]'
                  : 'bg-[#fef9e7] border-[#e8c668] text-[#8a5c00]'
              }`}
            >
              {isPaid ? 'PAID' : String(invoice.status).toUpperCase()}
            </span>
            {Boolean(invoice.paid_at) && (
              <p className="mt-1.5 text-xs tabular-nums text-[#5a6661]">
                Paid on {formatDhakaDate(String(invoice.paid_at))}
              </p>
            )}
          </div>
        </header>

        {/* Bill From / Bill To */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5a6661]">
              Billed By
            </p>
            <p className="font-semibold text-[#141a17]">ExportOps Compliance Platform</p>
            <p className="text-xs text-[#3d4843]">Dhaka, Bangladesh</p>
            <p className="text-xs text-[#3d4843]">Pre-Shipment Export Document &amp; LC Platform</p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5a6661]">
              Billed To
            </p>
            <p className="font-semibold text-[#141a17] font-bengali leading-relaxed">
              {billedCompany?.legal_name || billedCompany?.name || 'Customer Workspace'}
            </p>
            {billedCompany?.bin_vat_number && (
              <p className="text-xs font-mono tabular-nums text-[#3d4843]">
                BIN / VAT: {billedCompany.bin_vat_number}
              </p>
            )}
            <p className="text-xs text-[#3d4843]">
              {billedCompany?.billing_email || fallbackEmail || '—'}
            </p>
          </div>
        </section>

        {/* Line Item Table */}
        <section className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums border-collapse">
            <thead>
              <tr className="border-y border-[#c6d0cb] bg-[#f2f5f3] text-left text-xs uppercase text-[#3d4843]">
                <th scope="col" className="py-2.5 px-3">Description</th>
                <th scope="col" className="py-2.5 px-3">Billing Cycle</th>
                <th scope="col" className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e7e4]">
              <tr>
                <td className="py-4 px-3">
                  <div className="font-semibold text-[#141a17]">{planMeta.label}</div>
                  <div className="text-xs text-[#5a6661] mt-0.5">{planMeta.summary}</div>
                </td>
                <td className="py-4 px-3 text-[#3d4843] whitespace-nowrap">30 Days</td>
                <td className="py-4 px-3 text-right font-mono font-semibold tabular-nums text-[#141a17] whitespace-nowrap">
                  {formatMoney(Number(invoice.amount), String(invoice.currency))}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#141a17]">
                <td colSpan={2} className="py-3 px-3 text-right font-semibold text-[#141a17]">
                  Total Due ({String(invoice.currency)})
                </td>
                <td className="py-3 px-3 text-right font-mono text-lg font-bold tabular-nums text-[#141a17] whitespace-nowrap">
                  {formatMoney(Number(invoice.amount), String(invoice.currency))}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Payment Details */}
        <section className="rounded-xl bg-[#f2f5f3] border border-[#e2e7e4] p-4 text-xs text-[#3d4843] space-y-1.5">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-[#5a6661]">Payment Method:</span>
            <span className="font-medium text-[#141a17]">{methodLabel}</span>
          </div>
          {Boolean(invoice.payment_reference) && (
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[#5a6661]">Transaction / Reference:</span>
              <span className="font-mono font-medium tabular-nums text-[#141a17]">
                {String(invoice.payment_reference)}
              </span>
            </div>
          )}
          {Boolean(invoice.notes) && (
            <div className="pt-1 border-t border-[#e2e7e4]">
              <span className="text-[#5a6661]">Notes: </span>
              <span>{String(invoice.notes)}</span>
            </div>
          )}
          {!isPaid && (
            <p className="pt-2 text-[11px] text-[#5a6661]">
              Quote invoice number{' '}
              <strong className="font-mono text-[#141a17]">{String(invoice.invoice_number)}</strong>{' '}
              on your bank transfer or bKash settlement reference. Your plan activates within 1 business day upon verification.
            </p>
          )}
        </section>

        <footer className="pt-4 border-t border-[#e2e7e4] text-[11px] text-[#5a6661] flex flex-wrap justify-between gap-2">
          <span>ExportOps · Export Compliance Control Tower</span>
          <span>Computer-generated invoice · No physical signature required</span>
        </footer>
      </article>
    </div>
  );
}
