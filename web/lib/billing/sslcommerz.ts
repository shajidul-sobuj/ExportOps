import crypto from 'crypto';

import type { BillingCurrency } from './plan-prices';

export type { PaidPlan, BillingCurrency, PaymentMethod } from './plan-prices';
export { DEFAULT_PLAN_PRICES, getPlanAmount, formatPlanPrice } from './plan-prices';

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

export interface SslCommerzValidationResult {
  valid: boolean;
  status?: string;
  tranId?: string;
  /** Validated decimal amount string as returned by SSLCommerz (compare via amountsEqual2dp). */
  amount?: string;
  /** Uppercased 3-letter currency code returned by SSLCommerz. */
  currency?: string;
}

/**
 * Parse a decimal amount (string or finite number) into integer minor units (1/100),
 * rounded half-up to 2 decimal places without binary floating-point comparison.
 */
export function toMinorUnits2dp(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined) return null;
  let raw: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    raw = value.toFixed(6);
  } else {
    raw = value.trim();
  }
  if (!raw) return null;

  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return null;

  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = BigInt(match[2]);
  const fracPadded = (match[3] ?? '').padEnd(3, '0');
  let minor = intPart * 100n + BigInt(fracPadded.slice(0, 2));
  if (Number(fracPadded[2]) >= 5) {
    minor += 1n;
  }
  return sign * minor;
}

/** Compare two monetary amounts as decimals rounded to 2 decimal places. */
export function amountsEqual2dp(
  a: string | number | null | undefined,
  b: string | number | null | undefined
): boolean {
  const minorA = toMinorUnits2dp(a);
  const minorB = toMinorUnits2dp(b);
  return minorA !== null && minorB !== null && minorA === minorB;
}

export async function validateSslCommerzTransaction(valId: string): Promise<SslCommerzValidationResult> {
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
    const data = (await res.json()) as {
      status?: string;
      tran_id?: string;
      amount?: string | number;
      currency?: string;
      currency_type?: string;
    };
    const status = (data.status ?? '').trim().toUpperCase();
    const rawCurrency = (data.currency ?? data.currency_type ?? '').trim().toUpperCase();
    const rawAmount =
      data.amount !== undefined && data.amount !== null ? String(data.amount).trim() : undefined;

    if (status === 'VALID' || status === 'VALIDATED') {
      return {
        valid: true,
        status,
        tranId: data.tran_id ? String(data.tran_id).trim() : undefined,
        amount: rawAmount || undefined,
        currency: rawCurrency || undefined,
      };
    }
    return { valid: false, status: status || undefined };
  } catch {
    return { valid: false };
  }
}
