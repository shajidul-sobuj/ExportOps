import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { amountsEqual2dp, validateSslCommerzTransaction } from '@/lib/billing/sslcommerz';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

function successResponse(request: NextRequest, invoiceId: string) {
  const statusParam = request.nextUrl.searchParams.get('status');
  if (statusParam === 'success') {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
    return NextResponse.redirect(`${appUrl}/settings/invoices/${invoiceId}?paid=1`, 303);
  }
  return NextResponse.json({ ok: true, invoice_id: invoiceId, status: 'paid' });
}

/**
 * SSLCommerz IPN / Success callback handler.
 * Verifies the transaction server-to-server via SSLCommerz Validation API and matches
 * amount, currency, and pending invoice state before upgrading the company plan.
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
  const validStatus = verification.status === 'VALID' || verification.status === 'VALIDATED';
  if (!verification.valid || !validStatus || verification.tranId !== tranId) {
    return apiError(403, 'verification_failed', 'SSLCommerz transaction verification failed.');
  }

  const admin = createAdminClient();
  let query = admin
    .from('billing_invoices')
    .select('id, company_id, plan, status, amount, currency, notes, gateway_tran_id, invoice_number')
    .eq('gateway_tran_id', tranId);
  if (invoiceId) {
    query = query.eq('id', invoiceId);
  }
  const { data: invoice } = await query.maybeSingle();

  if (!invoice) {
    return apiError(404, 'invoice_not_found', 'Matching invoice not found.');
  }

  // Idempotent replay: already-paid invoices return success without re-applying.
  if (invoice.status === 'paid') {
    return successResponse(request, String(invoice.id));
  }

  if (invoice.status !== 'pending') {
    console.warn('[sslcommerz/callback] ignoring callback for non-pending invoice', {
      invoice_id: invoice.id,
      tran_id: tranId,
      status: invoice.status,
    });
    return apiError(409, 'invoice_not_pending', 'Invoice is no longer pending.');
  }

  const expectedCurrency = String(invoice.currency ?? '').trim().toUpperCase();
  const validatedCurrency = String(verification.currency ?? '').trim().toUpperCase();
  const amountMatches = amountsEqual2dp(verification.amount, invoice.amount);
  const currencyMatches = Boolean(expectedCurrency) && validatedCurrency === expectedCurrency;

  if (!amountMatches || !currencyMatches) {
    const reasonCode = !amountMatches ? 'amount_mismatch' : 'currency_mismatch';
    const reasonDetail = !amountMatches
      ? `Validated amount ${verification.amount ?? 'missing'} did not match invoice amount ${String(invoice.amount)}`
      : `Validated currency ${validatedCurrency || 'missing'} did not match invoice currency ${expectedCurrency}`;

    const existingNotes =
      typeof invoice.notes === 'string' && invoice.notes.trim() ? invoice.notes.trim() : null;
    const failureNote = `SSLCommerz validation failed (${reasonCode}): ${reasonDetail}`;
    const nextNotes = existingNotes ? `${existingNotes}\n${failureNote}` : failureNote;

    // billing_invoices.status check constraint permits ('pending', 'paid', 'cancelled');
    // mark cancelled and persist the failure reason in notes + audit_log.
    await admin
      .from('billing_invoices')
      .update({ status: 'cancelled', notes: nextNotes })
      .eq('id', invoice.id)
      .eq('status', 'pending');

    await admin.from('audit_log').insert({
      company_id: invoice.company_id,
      user_id: null,
      action: 'billing.invoice_failed',
      entity: 'billing_invoice',
      entity_id: invoice.id,
      after: {
        reason: reasonCode,
        detail: reasonDetail,
        tran_id: tranId,
        invoice_number: invoice.invoice_number,
      },
    });

    console.warn('[sslcommerz/callback] validation mismatch; invoice marked cancelled', {
      invoice_id: invoice.id,
      tran_id: tranId,
      reason: reasonCode,
      detail: reasonDetail,
    });

    return apiError(422, reasonCode, reasonDetail);
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const { data: updatedInvoices, error: invUpdErr } = await admin
    .from('billing_invoices')
    .update({ status: 'paid', paid_at: nowIso, payment_reference: valId })
    .eq('id', invoice.id)
    .eq('status', 'pending')
    .select('id');

  if (invUpdErr) {
    return apiError(500, 'invoice_update_failed', 'Could not record payment status.');
  }

  // Concurrent callback already transitioned this invoice out of 'pending'.
  if (!updatedInvoices || updatedInvoices.length === 0) {
    return successResponse(request, String(invoice.id));
  }

  const { data: company, error: compReadErr } = await admin
    .from('companies')
    .select('plan, plan_expires_at')
    .eq('id', invoice.company_id)
    .maybeSingle();

  if (compReadErr) {
    return apiError(500, 'plan_upgrade_failed', 'Payment recorded but plan upgrade failed.');
  }

  let baseMs = nowMs;
  if (company && company.plan === invoice.plan && company.plan_expires_at) {
    const currentExpiryMs = Date.parse(String(company.plan_expires_at));
    if (Number.isFinite(currentExpiryMs) && currentExpiryMs > nowMs) {
      baseMs = currentExpiryMs;
    }
  }
  const nextExpiry = new Date(baseMs + 30 * 86_400_000).toISOString();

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

  return successResponse(request, String(invoice.id));
}
