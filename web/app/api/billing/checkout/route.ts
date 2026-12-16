import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_MUTATION } from '@/lib/security/rate-limit';
import {
  DEFAULT_PLAN_PRICES,
  generateInvoiceNumber,
  getPlanAmount,
  initiateSslCommerzCheckout,
} from '@/lib/billing/sslcommerz';
import { sendUpgradeRequestEmails } from '@/lib/email/resend';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';
import { getLocale } from '@/lib/i18n/server';

const CheckoutSchema = z.object({
  plan: z.enum(['starter', 'growth', 'enterprise']),
  currency: z.enum(['BDT', 'USD']).default('BDT'),
  payment_method: z.enum(['bank_transfer', 'bkash', 'sslcommerz']).default('bank_transfer'),
  payment_reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'billing_checkout', RATE_LIMIT_MUTATION);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid checkout input.');
  }

  const { plan, currency, payment_method, payment_reference, notes } = parsed.data;
  const amount = getPlanAmount(plan, currency);
  if (amount === null) {
    return apiError(
      400,
      'quote_required',
      'Enterprise is priced per company. Send an upgrade request and our team will contact you with a quote.'
    );
  }
  const invoiceNumber = generateInvoiceNumber();
  const gatewayTranId =
    payment_method === 'sslcommerz' ? `EO_${crypto.randomBytes(6).toString('hex').toUpperCase()}` : null;

  const supabase = await createClient();
  const { data: invoice, error: insertErr } = await supabase
    .from('billing_invoices')
    .insert({
      company_id: activeCompany.id,
      invoice_number: invoiceNumber,
      plan,
      currency,
      amount,
      payment_method,
      payment_reference: payment_reference || null,
      gateway_tran_id: gatewayTranId,
      status: 'pending',
      notes: notes || null,
      requested_by: user.id,
    })
    .select(
      'id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, notes, issued_at, paid_at'
    )
    .single();

  if (insertErr || !invoice) {
    return apiError(500, 'invoice_create_failed', 'Could not create billing invoice.');
  }

  // Also log a plan_requests entry so ops / admin queue stays unified
  await supabase.from('plan_requests').insert({
    company_id: activeCompany.id,
    requested_by: user.id,
    requested_plan: plan,
    message: `Invoice ${invoiceNumber} (${currency} ${amount} via ${payment_method})${notes ? ` — ${notes}` : ''}`,
    status: 'new',
  });

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'billing.invoice_created',
    entity: 'billing_invoice',
    entityId: String(invoice.id),
    after: { invoice_number: invoiceNumber, plan, currency, amount, payment_method },
  });

  await emitWorkspaceNotification({
    companyId: activeCompany.id,
    kind: 'billing_update',
    severity: 'info',
    message: `Proforma invoice ${invoiceNumber} issued for ${plan.toUpperCase()} (${currency} ${amount}).`,
    client: supabase,
  });

  if (user.email) {
    await sendUpgradeRequestEmails({
      companyName: activeCompany.name,
      requesterEmail: user.email,
      requestedPlan: plan,
      message: `Proforma Invoice ${invoiceNumber} (${currency} ${amount}, ${payment_method})`,
      locale: await getLocale(),
    });
  }

  let gatewayUrl: string | null = null;
  let gatewayNotice: string | null = null;

  if (payment_method === 'sslcommerz' && gatewayTranId) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
    const gw = await initiateSslCommerzCheckout({
      tranId: gatewayTranId,
      invoiceId: String(invoice.id),
      amount,
      currency,
      planLabel: DEFAULT_PLAN_PRICES[plan].label,
      companyName: activeCompany.name,
      customerEmail: activeCompany.billing_email || user.email || 'billing@exportops.local',
      customerPhone: activeCompany.whatsapp_phone || '+8801700000000',
      appUrl,
    });
    if (gw.ok) {
      gatewayUrl = gw.gatewayUrl;
    } else if (gw.skipped) {
      gatewayNotice =
        'SSLCommerz gateway credentials are not yet active on this server. Your proforma invoice has been generated for manual Bank Transfer / bKash settlement.';
    } else {
      gatewayNotice = 'Payment gateway could not be reached. You can still settle via proforma invoice.';
    }
  }

  return NextResponse.json(
    {
      invoice,
      invoice_url: `/settings/invoices/${invoice.id}`,
      gateway_url: gatewayUrl,
      notice: gatewayNotice,
    },
    { status: 201 }
  );
}
