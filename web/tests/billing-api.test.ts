import { beforeEach, describe, expect, it, vi } from 'vitest';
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
import { generateInvoiceNumber, getPlanAmount } from '@/lib/billing/sslcommerz';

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

  it('generates formatted invoice numbers and plan pricing amounts', () => {
    expect(generateInvoiceNumber(new Date('2026-12-08T00:00:00Z'))).toMatch(/^EO-INV-202612-[A-F0-9]{6}$/);
    expect(getPlanAmount('starter', 'BDT')).toBe(6000);
    expect(getPlanAmount('growth', 'USD')).toBe(129);
    expect(getPlanAmount('enterprise', 'USD')).toBeNull();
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

  it('POST /api/billing/checkout creates proforma invoice with SSLCommerz graceful fallback', async () => {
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

    const planRequestInsert = vi.fn().mockResolvedValue({ data: null, error: null });

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'billing_invoices') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: fakeInvoice, error: null }),
              }),
            }),
          };
        }
        if (table === 'plan_requests') {
          return { insert: planRequestInsert };
        }
        return {
          insert: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }),
    });

    const res = await postBillingCheckout(
      new NextRequest('http://localhost/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: 'growth',
          currency: 'BDT',
          payment_method: 'sslcommerz',
        }),
      })
    );

    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.invoice.id).toBe('inv-123');
    expect(json.invoice_url).toBe('/settings/invoices/inv-123');
    expect(json.gateway_url).toBeNull();
    expect(json.notice).toContain('proforma invoice');
    expect(planRequestInsert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'new', requested_plan: 'growth' })
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'billing.invoice_created', entityId: 'inv-123' })
    );
  });

  it('POST /api/billing/checkout refuses enterprise (custom quote) without creating an invoice', async () => {
    const from = vi.fn();
    mocks.createClient.mockResolvedValue({ from });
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
});
