import crypto from 'crypto';

export type PaidPlan = 'starter' | 'growth' | 'enterprise';
export type BillingCurrency = 'BDT' | 'USD';
export type PaymentMethod = 'bank_transfer' | 'bkash' | 'sslcommerz';

export const DEFAULT_PLAN_PRICES: Record<
  PaidPlan,
  { label: string; monthlyBdt: number; monthlyUsd: number; summary: string }
> = {
  starter: {
    label: 'Starter Plan (Monthly)',
    monthlyBdt: 15000,
    monthlyUsd: 129,
    summary: '100 shipments/mo · 500 AI docs/mo · 5 seats',
  },
  growth: {
    label: 'Growth Plan (Monthly)',
    monthlyBdt: 45000,
    monthlyUsd: 379,
    summary: '500 shipments/mo · 2,500 AI docs/mo · 15 seats',
  },
  enterprise: {
    label: 'Enterprise Plan (Monthly)',
    monthlyBdt: 120000,
    monthlyUsd: 999,
    summary: 'Unlimited shipments, docs & seats · Dedicated onboarding',
  },
};

export function isSslCommerzConfigured(): boolean {
  return Boolean(
    process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim()
  );
}

export function generateInvoiceNumber(now: Date = new Date()): string {
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EO-INV-${ym}-${rand}`;
}

export function getPlanAmount(plan: PaidPlan, currency: BillingCurrency): number {
  const entry = DEFAULT_PLAN_PRICES[plan];
  return currency === 'USD' ? entry.monthlyUsd : entry.monthlyBdt;
}

export async function initiateSslCommerzCheckout(params: {
  tranId: string;
  invoiceId: string;
  amount: number;
  currency: BillingCurrency;
  planLabel: string;
  companyName: string;
  customerEmail: string;
  customerPhone: string;
  appUrl: string;
}): Promise<{ ok: true; gatewayUrl: string } | { ok: false; skipped?: boolean; error: string }> {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePass = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  if (!storeId || !storePass) {
    return { ok: false, skipped: true, error: 'sslcommerz_not_configured' };
  }

  const sandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
  const baseApi = sandbox
    ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';
  const baseApp = params.appUrl.replace(/\/+$/, '');

  const form = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePass,
    total_amount: params.amount.toFixed(2),
    currency: params.currency,
    tran_id: params.tranId,
    success_url: `${baseApp}/api/billing/sslcommerz/callback?status=success&invoice_id=${encodeURIComponent(params.invoiceId)}`,
    fail_url: `${baseApp}/settings?billing=failed`,
    cancel_url: `${baseApp}/settings?billing=cancelled`,
    ipn_url: `${baseApp}/api/billing/sslcommerz/callback?status=ipn&invoice_id=${encodeURIComponent(params.invoiceId)}`,
    product_name: params.planLabel,
    product_category: 'SaaS Subscription',
    product_profile: 'non-physical-goods',
    cus_name: params.companyName,
    cus_email: params.customerEmail,
    cus_add1: 'Dhaka, Bangladesh',
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    cus_phone: params.customerPhone || '+8801700000000',
    shipping_method: 'NO',
    num_of_item: '1',
  });

  try {
    const res = await fetch(baseApi, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const json = (await res.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
    if (res.ok && json.status === 'SUCCESS' && json.GatewayPageURL) {
      return { ok: true, gatewayUrl: json.GatewayPageURL };
    }
    return { ok: false, error: json.failedreason || 'sslcommerz_init_failed' };
  } catch {
    return { ok: false, error: 'sslcommerz_network_error' };
  }
}

export async function validateSslCommerzTransaction(valId: string): Promise<{
  valid: boolean;
  tranId?: string;
  amount?: number;
}> {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePass = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  if (!storeId || !storePass || !valId) {
    return { valid: false };
  }

  const sandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
  const baseUrl = sandbox
    ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
    : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

  const url = `${baseUrl}?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePass)}&format=json`;
  try {
    const res = await fetch(url);
    if (!res.ok) return { valid: false };
    const data = (await res.json()) as { status?: string; tran_id?: string; amount?: string };
    const status = (data.status ?? '').toUpperCase();
    if (status === 'VALID' || status === 'VALIDATED') {
      return {
        valid: true,
        tranId: data.tran_id,
        amount: data.amount ? Number(data.amount) : undefined,
      };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}
