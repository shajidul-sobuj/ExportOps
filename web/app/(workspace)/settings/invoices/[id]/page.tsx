import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthContext } from '@/lib/auth/tenancy';
import { DEFAULT_PLAN_PRICES, type PaidPlan } from '@/lib/billing/sslcommerz';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';

export const dynamic = 'force-dynamic';

interface BilledCompanyInfo {
  id: string;
  name: string;
  legal_name: string | null;
  bin_vat_number: string | null;
  billing_email: string | null;
}

export default async function BillingInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany && !ctx.isPlatformAdmin) {
    redirect('/onboarding');
  }

  const { id } = await params;
  const sp = await searchParams;

  let invoice: Record<string, unknown> | null = null;
  let billedCompany: BilledCompanyInfo | null = null;
  let isAdminCrossTenantView = false;

  if (ctx.activeCompany) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('billing_invoices')
      .select(
        'id, company_id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at'
      )
      .eq('company_id', ctx.activeCompany.id)
      .eq('id', id)
      .maybeSingle();

    if (data) {
      invoice = data as Record<string, unknown>;
      billedCompany = {
        id: ctx.activeCompany.id,
        name: ctx.activeCompany.name,
        legal_name: ctx.activeCompany.legal_name,
        bin_vat_number: ctx.activeCompany.bin_vat_number ?? null,
        billing_email: ctx.activeCompany.billing_email ?? null,
      };
    }
  }

  // Platform Admins can open any customer company's invoice directly from /admin?tab=billing
  if (!invoice && ctx.isPlatformAdmin) {
    const admin = createAdminClient();
    const { data } = await admin
      .from('billing_invoices')
      .select(
        'id, company_id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at'
      )
      .eq('id', id)
      .maybeSingle();

    if (data) {
      invoice = data as Record<string, unknown>;
      isAdminCrossTenantView = true;
      const { data: co } = await admin
        .from('companies')
        .select('id, name, legal_name, bin_vat_number, billing_email')
        .eq('id', String(data.company_id))
        .maybeSingle();

      if (co) {
        billedCompany = {
          id: String(co.id),
          name: String(co.name),
          legal_name: (co.legal_name as string | null) ?? null,
          bin_vat_number: (co.bin_vat_number as string | null) ?? null,
          billing_email: (co.billing_email as string | null) ?? null,
        };
      }
    }
  }

  if (!invoice) {
    notFound();
  }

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

  const backHref = isAdminCrossTenantView ? '/admin?tab=billing' : '/settings';
  const backLabel = isAdminCrossTenantView ? 'Back to Admin Billing' : 'Back to Settings';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <PrintReportToolbar
        backHref={backHref}
        backLabel={backLabel}
        title={`Invoice ${String(invoice.invoice_number)}`}
      />

      {sp.paid === '1' && (
        <div className="print:hidden rounded-xl border border-[#41B784]/40 bg-[#41B784]/10 px-4 py-3 text-sm text-[#165144] dark:text-[#41B784] font-medium">
          Payment verified! Your workspace plan has been upgraded automatically.
        </div>
      )}

      <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 space-y-8 print:border-0 print:shadow-none print:p-0">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#165144] font-semibold">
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
            {Boolean(invoice.paid_at) && (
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
            <p className="text-xs text-slate-600">Pre-Shipment Export Document &amp; LC Platform</p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Billed To
            </p>
            <p className="font-semibold text-slate-900">
              {billedCompany?.legal_name || billedCompany?.name || 'Customer Workspace'}
            </p>
            {billedCompany?.bin_vat_number && (
              <p className="text-xs font-mono text-slate-600">
                BIN / VAT: {billedCompany.bin_vat_number}
              </p>
            )}
            <p className="text-xs text-slate-600">
              {billedCompany?.billing_email || (!isAdminCrossTenantView ? ctx.user.email : '—')}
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
          {Boolean(invoice.payment_reference) && (
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction / Reference:</span>
              <span className="font-mono font-medium text-slate-900">
                {String(invoice.payment_reference)}
              </span>
            </div>
          )}
          {Boolean(invoice.notes) && (
            <div className="pt-1 border-t border-slate-200">
              <span className="text-slate-500">Notes: </span>
              <span>{String(invoice.notes)}</span>
            </div>
          )}
          {!isPaid && (
            <p className="pt-2 text-[11px] text-slate-500">
              Quote invoice number{' '}
              <strong className="font-mono text-slate-800">{String(invoice.invoice_number)}</strong>{' '}
              on your bank transfer or bKash settlement reference. Your plan activates within 1 business day upon verification.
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
