import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import BillingInvoiceView, { INVOICE_COLUMNS } from '@/components/workspace/BillingInvoiceView';
import { getTranslator } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

/** Customer-facing invoice for the active company. Platform Admins use /admin/invoices/[id]. */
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
  const { id } = await params;

  if (!ctx.activeCompany) {
    // Platform Admin without a workspace: open the admin view instead of company settings.
    if (ctx.isPlatformAdmin) redirect(`/admin/invoices/${encodeURIComponent(id)}`);
    redirect('/onboarding');
  }

  const sp = await searchParams;
  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from('billing_invoices')
    .select(INVOICE_COLUMNS)
    .eq('company_id', ctx.activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!invoice) {
    // Another company's invoice (e.g. an old admin link): admins get the admin view.
    if (ctx.isPlatformAdmin) redirect(`/admin/invoices/${encodeURIComponent(id)}`);
    notFound();
  }

  const { t } = await getTranslator();

  return (
    <BillingInvoiceView
      invoice={invoice as Record<string, unknown>}
      billedCompany={{
        id: ctx.activeCompany.id,
        name: ctx.activeCompany.name,
        legal_name: ctx.activeCompany.legal_name,
        bin_vat_number: ctx.activeCompany.bin_vat_number ?? null,
        billing_email: ctx.activeCompany.billing_email ?? null,
      }}
      fallbackEmail={ctx.user.email}
      backHref="/settings"
      backLabel={t('print.back_to_settings')}
      showPaidBanner={sp.paid === '1'}
    />
  );
}
