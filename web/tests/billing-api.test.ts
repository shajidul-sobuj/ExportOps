import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  enforceRateLimit: vi.fn(),
  sendUpgradeRequestEmails: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/security/rate-limit', () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  RATE_LIMIT_MUTATION: { limit: 60, windowMs: 60_000 },
}));

vi.mock('@/lib/email/resend', () => ({
  sendUpgradeRequestEmails: mocks.sendUpgradeRequestEmails,
}));

import { GET as getBillingInvoices } from '@/app/api/billing/invoices/route';
import { POST as postBillingCheckout } from '@/app/api/billing/checkout/route';
import { POST as postSslCallback } from '@/app/api/billing/sslcommerz/callback/route';
import {
  amountsEqual2dp,
  generateInvoiceNumber,
  getPlanAmount,
  toMinorUnits2dp,
} from '@/lib/billing/sslcommerz';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';

describe('Billing & Self-Serve Checkout APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SSLCOMMERZ_STORE_ID;
    delete process.env.SSLCOMMERZ_STORE_PASSWORD;
    mocks.enforceRateLimit.mockReturnValue(null);
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.sendUpgradeRequestEmails.mockResolvedValue(undefined);
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: { id: 'u-owner', email: 'owner@dhaka.bd' },
        activeCompany: {
          id: COMPANY_ID,
          name: 'Dhaka Apparel Ltd',
          plan: 'pilot',
          billing_email: 'accounts@dhaka.bd',
          whatsapp_phone: '+8801711223344',
        },
        role: 'owner',
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates formatted invoice numbers and plan pricing amounts', () => {
    expect(generateInvoiceNumber(new Date('2026-12-08T00:00:00Z'))).toMatch(/^EO-INV-202612-[A-F0-9]{6}$/);
    expect(getPlanAmount('starter', 'BDT')).toBe(6000);
    expect(getPlanAmount('growth', 'USD')).toBe(129);
    expect(getPlanAmount('enterprise', 'USD')).toBeNull();
  });

  it('compares decimal amounts rounded to 2dp without float equality issues', () => {
    expect(toMinorUnits2dp('6000.00')).toBe(600000n);
    expect(toMinorUnits2dp(19.99)).toBe(1999n);
    expect(toMinorUnits2dp('19.994')).toBe(1999n);
    expect(toMinorUnits2dp('19.995')).toBe(2000n);
    expect(toMinorUnits2dp('bad')).toBeNull();
    expect(amountsEqual2dp('6000.00', 6000)).toBe(true);
    expect(amountsEqual2dp('129.004', '129.00')).toBe(true);
    expect(amountsEqual2dp('6000.01', 6000)).toBe(false);
    expect(amountsEqual2dp(undefined, 6000)).toBe(false);
  });

  it('GET /api/billing/invoices returns company-scoped invoices', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data: [{ id: 'inv-1', invoice_number: 'EO-INV-202612-AAA111', status: 'pending' }],
                error: null,
              }),
            }),
          }),
        }),
      })),
    });

    const res = await getBillingInvoices();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.invoices).toHaveLength(1);
    expect(json.sslcommerz_enabled).toBe(false);
  });

  it('POST /api/billing/checkout rejects non-admin roles', async () => {
    mocks.requireCompanyAuth.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: { code: 'forbidden' } }, { status: 403 }),
    });
    const res = await postBillingCheckout(
      new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'starter' }),
      })
    );
    expect(res.status).toBe(403);
    expect(mocks.requireCompanyAuth).toHaveBeenCalledWith({ roles: ['owner', 'admin'] });
  });

  it('POST /api/billing/checkout creates proforma invoice via admin client and ignores client-supplied amount', async () => {
    const fakeInvoice = {
      id: 'inv-123',
      invoice_number: 'EO-INV-202612-ABCDEF',
      plan: 'growth',
      currency: 'BDT',
      amount: 15500,
      payment_method: 'sslcommerz',
      payment_reference: null,
      status: 'pending',
      notes: null,
      issued_at: '2026-12-08T00:00:00Z',
      paid_at: null,
    };

    const invoiceInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({ data: fakeInvoice, error: null }),
      }),
    });
    const planRequestInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const userFrom = vi.fn((table: string) => {
      if (table === 'billing_invoices') {
        throw new Error('User client must not insert into billing_invoices');
      }
      if (table === 'plan_requests') {
        return { insert: planRequestInsert };
      }
      return {
        insert: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
    });

    mocks.createClient.mockResolvedValue({ from: userFrom });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return { insert: invoiceInsert };
        }
        throw new Error(`Unexpected admin table ${table}`);
      }),
    });

    const res = await postBillingCheckout(
      new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: 'growth',
          currency: 'BDT',
          amount: 1,
          payment_method: 'sslcommerz',
          payment_reference: 'client-spoofed-ref',
        }),
      })
    );

    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.invoice.id).toBe('inv-123');
    expect(json.invoice_url).toBe('/settings/invoices/inv-123');
    expect(json.gateway_url).toBeNull();
    expect(json.notice).toContain('proforma invoice');
    expect(mocks.createAdminClient).toHaveBeenCalledTimes(1);
    expect(invoiceInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        company_id: COMPANY_ID,
        plan: 'growth',
        currency: 'BDT',
        amount: 15500,
        payment_method: 'sslcommerz',
        payment_reference: null,
        status: 'pending',
      })
    );
    expect(planRequestInsert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'new', requested_plan: 'growth' })
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'billing.invoice_created', entityId: 'inv-123' })
    );
  });

  it('POST /api/billing/checkout returns 409 when duplicate payment_reference hits unique index', async () => {
    mocks.createClient.mockResolvedValue({ from: vi.fn() });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: '23505', message: 'duplicate key value' },
            }),
          }),
        }),
      })),
    });

    const res = await postBillingCheckout(
      new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: 'starter',
          currency: 'BDT',
          payment_method: 'bkash',
          payment_reference: 'BKASH-DUP-1',
        }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe('duplicate_reference');
  });

  it('POST /api/billing/checkout refuses enterprise (custom quote) without creating an invoice', async () => {
    const from = vi.fn();
    mocks.createClient.mockResolvedValue({ from });
    mocks.createAdminClient.mockReturnValue({ from });
    const res = await postBillingCheckout(
      new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'enterprise', currency: 'USD', payment_method: 'bank_transfer' }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error.code).toBe('quote_required');
    expect(from).not.toHaveBeenCalled();
  });

  it('POST /api/billing/sslcommerz/callback rejects unverified transactions with 403', async () => {
    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'fake-val', tran_id: 'EO_TEST123' }),
      })
    );
    expect(res.status).toBe(403);
  });

  function setupSslCallbackMock(params: {
    validationPayload: Record<string, unknown>;
    invoice: Record<string, unknown>;
    existingRefInvoiceId?: string | null;
    updatedInvoiceRows?: Array<{ id: string }>;
    invoiceUpdateError?: { code?: string; message: string } | null;
    company?: { plan: string; plan_expires_at: string | null } | null;
  }) {
    process.env.SSLCOMMERZ_STORE_ID = 'test-store';
    process.env.SSLCOMMERZ_STORE_PASSWORD = 'test-password';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(params.validationPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const invoiceUpdates: Record<string, unknown>[] = [];
    const companyReads: string[] = [];
    const companyUpdates: Record<string, unknown>[] = [];
    const auditInserts: Record<string, unknown>[] = [];
    const updatedRows = params.updatedInvoiceRows ?? [{ id: String(params.invoice.id) }];
    const companyRow =
      params.company !== undefined
        ? params.company
        : { plan: 'pilot', plan_expires_at: null };

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return {
            select: vi.fn(() => {
              const filters: Record<string, unknown> = {};
              const selectChain = {
                eq: vi.fn((col: string, val: unknown) => {
                  filters[col] = val;
                  return selectChain;
                }),
                maybeSingle: vi.fn(async () => {
                  if ('payment_reference' in filters) {
                    return {
                      data: params.existingRefInvoiceId
                        ? { id: params.existingRefInvoiceId }
                        : null,
                      error: null,
                    };
                  }
                  return { data: params.invoice, error: null };
                }),
              };
              return selectChain;
            }),
            update: vi.fn((patch: Record<string, unknown>) => {
              invoiceUpdates.push(patch);
              const secondEqResult = Object.assign(
                Promise.resolve({ error: params.invoiceUpdateError ?? null }),
                {
                  select: vi.fn().mockResolvedValue({
                    data: params.invoiceUpdateError ? null : updatedRows,
                    error: params.invoiceUpdateError ?? null,
                  }),
                }
              );
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue(secondEqResult),
                }),
              };
            }),
          };
        }
        if (table === 'companies') {
          return {
            select: vi.fn((cols: string) => {
              companyReads.push(cols);
              return {
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: companyRow, error: null }),
                }),
              };
            }),
            update: vi.fn((patch: Record<string, unknown>) => {
              companyUpdates.push(patch);
              return {
                eq: vi.fn().mockResolvedValue({ error: null }),
              };
            }),
          };
        }
        if (table === 'audit_log') {
          return {
            insert: vi.fn((row: Record<string, unknown>) => {
              auditInserts.push(row);
              return Promise.resolve({ error: null });
            }),
          };
        }
        return {};
      }),
    });

    return { invoiceUpdates, companyReads, companyUpdates, auditInserts };
  }

  it('POST /api/billing/sslcommerz/callback fails invoice and skips upgrade on amount mismatch', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_AMT123',
        amount: '500.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-amt',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'pending',
        amount: '6000.00',
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_AMT123',
        invoice_number: 'EO-INV-202612-AMT001',
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-amt', tran_id: 'EO_AMT123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(422);
    expect(json.error.code).toBe('amount_mismatch');
    expect(invoiceUpdates).toHaveLength(1);
    expect(invoiceUpdates[0].status).toBe('cancelled');
    expect(String(invoiceUpdates[0].notes)).toContain('amount_mismatch');
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toContainEqual(
      expect.objectContaining({
        action: 'billing.invoice_failed',
        entity_id: 'inv-amt',
        after: expect.objectContaining({ reason: 'amount_mismatch' }),
      })
    );
    expect(warnSpy).toHaveBeenCalled();
  });

  it('POST /api/billing/sslcommerz/callback fails invoice and skips upgrade on currency mismatch', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_CUR123',
        amount: '129.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-cur',
        company_id: COMPANY_ID,
        plan: 'growth',
        status: 'pending',
        amount: 129,
        currency: 'USD',
        notes: 'Requested by finance',
        gateway_tran_id: 'EO_CUR123',
        invoice_number: 'EO-INV-202612-CUR001',
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-cur', tran_id: 'EO_CUR123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(422);
    expect(json.error.code).toBe('currency_mismatch');
    expect(invoiceUpdates).toHaveLength(1);
    expect(invoiceUpdates[0].status).toBe('cancelled');
    expect(String(invoiceUpdates[0].notes)).toContain('Requested by finance');
    expect(String(invoiceUpdates[0].notes)).toContain('currency_mismatch');
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toContainEqual(
      expect.objectContaining({
        action: 'billing.invoice_failed',
        entity_id: 'inv-cur',
        after: expect.objectContaining({ reason: 'currency_mismatch' }),
      })
    );
    expect(warnSpy).toHaveBeenCalled();
  });

  it('POST /api/billing/sslcommerz/callback is idempotent on replay of already-paid invoice', async () => {
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALIDATED',
        tran_id: 'EO_PAID123',
        amount: '6000.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-paid',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'paid',
        amount: '6000.00',
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_PAID123',
        invoice_number: 'EO-INV-202612-PAID01',
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-paid', tran_id: 'EO_PAID123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, invoice_id: 'inv-paid', status: 'paid' });
    expect(invoiceUpdates).toHaveLength(0);
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toHaveLength(0);
  });

  it('POST /api/billing/sslcommerz/callback upgrades company on validated happy path', async () => {
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_OK123',
        amount: '15500.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-ok',
        company_id: COMPANY_ID,
        plan: 'growth',
        status: 'pending',
        amount: 15500,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_OK123',
        invoice_number: 'EO-INV-202612-OK001',
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-ok', tran_id: 'EO_OK123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, invoice_id: 'inv-ok', status: 'paid' });
    expect(invoiceUpdates).toHaveLength(1);
    expect(invoiceUpdates[0]).toMatchObject({ status: 'paid', payment_reference: 'val-ok' });
    expect(companyUpdates).toHaveLength(1);
    expect(companyUpdates[0]).toMatchObject({ plan: 'growth' });
    expect(typeof companyUpdates[0].plan_expires_at).toBe('string');
    expect(auditInserts).toContainEqual(
      expect.objectContaining({
        action: 'billing.invoice_paid',
        entity_id: 'inv-ok',
        after: expect.objectContaining({ plan: 'growth', tran_id: 'EO_OK123' }),
      })
    );
  });

  it('POST /api/billing/sslcommerz/callback returns success without touching companies or audit_log when concurrent callback wins the race', async () => {
    const { invoiceUpdates, companyReads, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_RACE123',
        amount: '6000.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-race',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'pending',
        amount: 6000,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_RACE123',
        invoice_number: 'EO-INV-202612-RACE01',
      },
      updatedInvoiceRows: [],
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-race', tran_id: 'EO_RACE123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, invoice_id: 'inv-race', status: 'paid' });
    expect(invoiceUpdates).toHaveLength(1);
    expect(companyReads).toHaveLength(0);
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toHaveLength(0);
  });

  it('POST /api/billing/sslcommerz/callback preserves remaining days on same-plan renewal with future expiry', async () => {
    const fixedNow = Date.parse('2026-12-23T00:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(fixedNow);

    const existingExpiry = '2027-01-02T00:00:00.000Z'; // 10 days in the future
    const { companyUpdates } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_REN123',
        amount: '15500.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-ren',
        company_id: COMPANY_ID,
        plan: 'growth',
        status: 'pending',
        amount: 15500,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_REN123',
        invoice_number: 'EO-INV-202612-REN01',
      },
      company: {
        plan: 'growth',
        plan_expires_at: existingExpiry,
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-ren', tran_id: 'EO_REN123' }),
      })
    );

    expect(res.status).toBe(200);
    expect(companyUpdates).toHaveLength(1);
    const expectedExpiry = new Date(Date.parse(existingExpiry) + 30 * 86_400_000).toISOString();
    expect(companyUpdates[0]).toEqual({ plan: 'growth', plan_expires_at: expectedExpiry });
  });

  it('POST /api/billing/sslcommerz/callback uses now + 30 days when changing plans or renewing an expired plan', async () => {
    const fixedNow = Date.parse('2026-12-23T00:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(fixedNow);
    const expectedNowPlus30 = new Date(fixedNow + 30 * 86_400_000).toISOString();

    // Case 1: Different plan with future expiry -> does not carry over remaining days
    const upgradeMock = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_UPG123',
        amount: '15500.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-upg',
        company_id: COMPANY_ID,
        plan: 'growth',
        status: 'pending',
        amount: 15500,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_UPG123',
        invoice_number: 'EO-INV-202612-UPG01',
      },
      company: {
        plan: 'starter',
        plan_expires_at: '2027-01-10T00:00:00.000Z',
      },
    });

    const upgRes = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-upg', tran_id: 'EO_UPG123' }),
      })
    );
    expect(upgRes.status).toBe(200);
    expect(upgradeMock.companyUpdates[0]).toEqual({
      plan: 'growth',
      plan_expires_at: expectedNowPlus30,
    });

    // Case 2: Same plan but already expired -> uses now + 30 days
    const expiredMock = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_EXP123',
        amount: '6000.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-exp',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'pending',
        amount: 6000,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_EXP123',
        invoice_number: 'EO-INV-202612-EXP01',
      },
      company: {
        plan: 'starter',
        plan_expires_at: '2026-12-01T00:00:00.000Z',
      },
    });

    const expRes = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-exp', tran_id: 'EO_EXP123' }),
      })
    );
    expect(expRes.status).toBe(200);
    expect(expiredMock.companyUpdates[0]).toEqual({
      plan: 'starter',
      plan_expires_at: expectedNowPlus30,
    });
  });

  it('POST /api/billing/sslcommerz/callback rejects tampered invoice amount that disagrees with server plan price', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_TAMP123',
        amount: '1.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-tamp',
        company_id: COMPANY_ID,
        plan: 'growth',
        status: 'pending',
        amount: 1,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_TAMP123',
        invoice_number: 'EO-INV-202612-TAMP01',
      },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-tamp', tran_id: 'EO_TAMP123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(422);
    expect(json.error.code).toBe('amount_mismatch');
    expect(invoiceUpdates).toHaveLength(1);
    expect(invoiceUpdates[0].status).toBe('cancelled');
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toContainEqual(
      expect.objectContaining({
        action: 'billing.invoice_failed',
        entity_id: 'inv-tamp',
        after: expect.objectContaining({ reason: 'amount_mismatch' }),
      })
    );
    expect(warnSpy).toHaveBeenCalled();
  });

  it('POST /api/billing/sslcommerz/callback rejects with 409 when payment_reference (val_id) was already used', async () => {
    const { invoiceUpdates, companyUpdates, auditInserts } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_REUSE123',
        amount: '6000.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-new',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'pending',
        amount: 6000,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_REUSE123',
        invoice_number: 'EO-INV-202612-NEW01',
      },
      existingRefInvoiceId: 'inv-previous',
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-already-used', tran_id: 'EO_REUSE123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(409);
    expect(json.error.code).toBe('payment_reference_used');
    expect(invoiceUpdates).toHaveLength(0);
    expect(companyUpdates).toHaveLength(0);
    expect(auditInserts).toHaveLength(0);
  });

  it('POST /api/billing/sslcommerz/callback returns 409 when concurrent update violates payment_reference uniqueness', async () => {
    const { companyUpdates } = setupSslCallbackMock({
      validationPayload: {
        status: 'VALID',
        tran_id: 'EO_UNIQ123',
        amount: '6000.00',
        currency: 'BDT',
      },
      invoice: {
        id: 'inv-uniq',
        company_id: COMPANY_ID,
        plan: 'starter',
        status: 'pending',
        amount: 6000,
        currency: 'BDT',
        notes: null,
        gateway_tran_id: 'EO_UNIQ123',
        invoice_number: 'EO-INV-202612-UNIQ01',
      },
      invoiceUpdateError: { code: '23505', message: 'duplicate key value violates unique constraint' },
    });

    const res = await postSslCallback(
      new NextRequest('http://localhost/api/billing/sslcommerz/callback?status=ipn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ val_id: 'val-race-dup', tran_id: 'EO_UNIQ123' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(409);
    expect(json.error.code).toBe('payment_reference_used');
    expect(companyUpdates).toHaveLength(0);
  });
});
