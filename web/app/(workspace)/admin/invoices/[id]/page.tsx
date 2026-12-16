import { notFound, redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import BillingInvoiceView, {
  INVOICE_COLUMNS,
  type BilledCompanyInfo,
} from '@/components/workspace/BillingInvoiceView';

export const dynamic = 'force-dynamic';

/** Platform Admin view of any customer's invoice; stays inside the admin portal. */
export default async function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  const { id } = await params;
  if (!ctx) redirect(`/login?next=/admin/invoices/${encodeURIComponent(id)}`);
  if (!ctx.isPlatformAdmin) redirect('/dashboard');

  const admin = createAdminClient();
  const { data: invoice } = await admin
    .from('billing_invoices')
    .select(INVOICE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (!invoice) notFound();

  const { data: co } = await admin
    .from('companies')
    .select('id, name, legal_name, bin_vat_number, billing_email')
    .eq('id', String(invoice.company_id))
    .maybeSingle();

  const billedCompany: BilledCompanyInfo | null = co
    ? {
        id: String(co.id),
        name: String(co.name),
        legal_name: (co.legal_name as string | null) ?? null,
        bin_vat_number: (co.bin_vat_number as string | null) ?? null,
        billing_email: (co.billing_email as string | null) ?? null,
      }
    : null;

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <BillingInvoiceView
        invoice={invoice as Record<string, unknown>}
        billedCompany={billedCompany}
        backHref="/admin?tab=billing"
        backLabel="Back to Admin Billing"
      />
    </div>
  );
}
