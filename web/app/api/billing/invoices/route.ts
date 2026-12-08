import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { isSslCommerzConfigured } from '@/lib/billing/sslcommerz';
import { apiError } from '@/lib/api/response';

export async function GET() {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('billing_invoices')
    .select(
      'id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at'
    )
    .eq('company_id', auth.ctx.activeCompany.id)
    .order('issued_at', { ascending: false })
    .limit(50);

  if (error) {
    return apiError(500, 'invoices_fetch_failed', 'Could not load billing invoices.');
  }

  return NextResponse.json({
    invoices: data ?? [],
    sslcommerz_enabled: isSslCommerzConfigured(),
  });
}
