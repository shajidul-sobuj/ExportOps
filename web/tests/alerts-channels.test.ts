import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  enforceRateLimit: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/security/rate-limit', () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  RATE_LIMIT_MUTATION: { limit: 60, windowMs: 60_000 },
}));

import {
  buildWhatsAppDigestText,
  normalizeWhatsAppNumber,
  sendWhatsAppAlert,
} from '@/lib/alerts/whatsapp';
import { buildDigestEmail, type DigestAlertItem } from '@/lib/email/resend';
import { POST as postTestWhatsApp } from '@/app/api/alerts/test-whatsapp/route';

const SAMPLE_ALERTS: DigestAlertItem[] = [
  {
    id: 'a1',
    severity: 'error',
    message: 'LC-2026-0457 expires in 3 days',
    due_date: '2026-12-20',
    shipment_id: null,
    lc_id: 'lc-1',
    bond_entry_id: null,
  },
  {
    id: 'a2',
    severity: 'warning',
    message: 'Shipment SAMPLE-SHIP-002 missing Packing List',
    due_date: '2026-12-22',
    shipment_id: 'ship-1',
    lc_id: null,
    bond_entry_id: null,
  },
];

describe('Multi-channel alerts (WhatsApp + Bengali Email Digests)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    mocks.enforceRateLimit.mockReturnValue(null);
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: { id: 'u-admin', email: 'admin@factory.bd' },
        activeCompany: { id: 'comp-1', name: 'Dhaka Knitwear Ltd', preferred_locale: 'bn' },
        role: 'owner',
      },
    });
  });

  it('normalizes Bangladesh local mobile numbers and rejects invalid numbers', () => {
    expect(normalizeWhatsAppNumber('01711-223344')).toBe('8801711223344');
    expect(normalizeWhatsAppNumber('+880 1812 345678')).toBe('8801812345678');
    expect(normalizeWhatsAppNumber('12345')).toBeNull();
  });

  it('builds English and Bengali digest emails with Noto Sans Bengali support', () => {
    const en = buildDigestEmail({
      companyName: 'Dhaka Knitwear Ltd',
      alerts: SAMPLE_ALERTS,
      appUrl: 'https://app.exportops.bd',
      locale: 'en',
    });
    expect(en.subject).toContain('2 item(s) need attention');
    expect(en.html).toContain('Open in ExportOps');

    const bn = buildDigestEmail({
      companyName: 'Dhaka Knitwear Ltd',
      alerts: SAMPLE_ALERTS,
      appUrl: 'https://app.exportops.bd',
      locale: 'bn',
    });
    expect(bn.subject).toContain('২'.replace('২', '2'));
    expect(bn.subject).toContain('মনোযোগ প্রয়োজন');
    expect(bn.html).toContain('Noto Sans Bengali');
    expect(bn.html).toContain('জরুরি ত্রুটি');
    expect(bn.text).toContain('সতর্কতা');
  });

  it('formats WhatsApp digests cleanly in EN and BN and skips when token is unset', async () => {
    const bnText = buildWhatsAppDigestText({
      companyName: 'Dhaka Knitwear Ltd',
      alerts: SAMPLE_ALERTS,
      appUrl: 'https://app.exportops.bd',
      locale: 'bn',
    });
    expect(bnText).toContain('ExportOps সতর্কতা');
    expect(bnText).toContain('[ERR] LC-2026-0457 expires in 3 days');

    const res = await sendWhatsAppAlert({ to: '01711223344', body: bnText });
    expect(res).toEqual({ sent: false, skipped: true });
  });

  it('POST /api/alerts/test-whatsapp enforces admin RBAC and validates phone format', async () => {
    mocks.requireCompanyAuth.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: { code: 'forbidden' } }, { status: 403 }),
    });
    const denied = await postTestWhatsApp(
      new NextRequest('http://localhost/api/alerts/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '01711223344' }),
      })
    );
    expect(denied.status).toBe(403);

    const okRes = await postTestWhatsApp(
      new NextRequest('http://localhost/api/alerts/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '01711223344', locale: 'bn' }),
      })
    );
    const json = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(json.skipped).toBe(true);
    expect(json.normalized_phone).toBe('+8801711223344');
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'alerts.whatsapp_test' })
    );
  });
});
