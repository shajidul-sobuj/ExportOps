import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateSslCommerzTransaction } from '@/lib/billing/sslcommerz';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

/**
 * SSLCommerz IPN / Success callback handler.
 * Verifies the transaction server-to-server via SSLCommerz Validation API before upgrading the company plan.
 */
export async function POST(request: NextRequest) {
  const invoiceId = request.nextUrl.searchParams.get('invoice_id') ?? '';
  let valId = '';
  let tranId = '';

  const contentType = request.headers.get('content-type') ?? '';
  try {
    if (contentType.includes('application/json')) {
      const json = await readJsonBody<{ val_id?: string; tran_id?: string }>(request);
      valId = String(json.val_id ?? '').trim();
      tranId = String(json.tran_id ?? '').trim();
    } else {
      const form = await request.formData();
      valId = String(form.get('val_id') ?? '').trim();
      tranId = String(form.get('tran_id') ?? '').trim();
    }
  } catch {
    return apiError(400, 'invalid_payload', 'Could not parse payment callback payload.');
  }

  if (!valId || !tranId) {
    return apiError(400, 'missing_params', 'Missing val_id or tran_id.');
  }

  const verification = await validateSslCommerzTransaction(valId);
  if (!verification.valid || verification.tranId !== tranId) {
    return apiError(403, 'verification_failed', 'SSLCommerz transaction verification failed.');
  }

  const admin = createAdminClient();
  let query = admin
    .from('billing_invoices')
    .select('id, company_id, plan, status, gateway_tran_id, invoice_number')
    .eq('gateway_tran_id', tranId);
  if (invoiceId) {
    query = query.eq('id', invoiceId);
  }
  const { data: invoice } = await query.maybeSingle();

  if (!invoice) {
    return apiError(404, 'invoice_not_found', 'Matching invoice not found.');
  }

  if (invoice.status !== 'paid') {
    const nowIso = new Date().toISOString();
    const nextExpiry = new Date(Date.now() + 30 * 86_400_000).toISOString();

    const { error: invUpdErr } = await admin
      .from('billing_invoices')
      .update({ status: 'paid', paid_at: nowIso, payment_reference: valId })
      .eq('id', invoice.id);

    if (invUpdErr) {
      return apiError(500, 'invoice_update_failed', 'Could not record payment status.');
    }

    const { error: compUpdErr } = await admin
      .from('companies')
      .update({ plan: invoice.plan, plan_expires_at: nextExpiry })
      .eq('id', invoice.company_id);

    if (compUpdErr) {
      return apiError(500, 'plan_upgrade_failed', 'Payment recorded but plan upgrade failed.');
    }

    await admin.from('audit_log').insert({
      company_id: invoice.company_id,
      user_id: null,
      action: 'billing.invoice_paid',
      entity: 'billing_invoice',
      entity_id: invoice.id,
      after: { plan: invoice.plan, tran_id: tranId, invoice_number: invoice.invoice_number },
    });
  }

  const statusParam = request.nextUrl.searchParams.get('status');
  if (statusParam === 'success') {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
    return NextResponse.redirect(`${appUrl}/settings/invoices/${invoice.id}?paid=1`, 303);
  }

  return NextResponse.json({ ok: true, invoice_id: invoice.id, status: 'paid' });
}
