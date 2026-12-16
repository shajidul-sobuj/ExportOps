import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  buildNewsletterConfirmEmail,
  createNewsletterToken,
  verifyNewsletterToken,
} from '@/lib/email/newsletter';
import { isValidEmailAddress } from '@/lib/email/newsletter-validation';
import { POST as subscribePost } from '@/app/api/newsletter/subscribe/route';
import { POST as unsubscribePost } from '@/app/api/newsletter/unsubscribe/route';
import { resetRateLimiterForTests } from '@/lib/security/rate-limit';

describe('Newsletter validation, double opt-in tokens & API routes', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetRateLimiterForTests();
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('validates email format cleanly', () => {
    expect(isValidEmailAddress('ops@dhakarmg.com')).toBe(true);
    expect(isValidEmailAddress('  Name+tag@example.co.uk  ')).toBe(true);
    expect(isValidEmailAddress('')).toBe(false);
    expect(isValidEmailAddress('not-an-email')).toBe(false);
    expect(isValidEmailAddress('missing@tld')).toBe(false);
    expect(isValidEmailAddress('has spaces@example.com')).toBe(false);
  });

  it('signs and verifies confirm & unsubscribe tokens with purpose separation and expiry', () => {
    const now = 1_750_000_000_000;
    const confirmToken = createNewsletterToken('Merchandiser@Example.com', 'confirm', now);
    const verified = verifyNewsletterToken(confirmToken, 'confirm', now + 1000);
    expect(verified).toEqual({ valid: true, email: 'merchandiser@example.com' });

    // Wrong purpose rejected
    expect(verifyNewsletterToken(confirmToken, 'unsubscribe', now + 1000)).toEqual({
      valid: false,
      reason: 'invalid',
    });

    // Expired after 48h rejected
    expect(verifyNewsletterToken(confirmToken, 'confirm', now + 49 * 60 * 60 * 1000)).toEqual({
      valid: false,
      reason: 'expired',
    });

    // Tampered token rejected
    expect(verifyNewsletterToken(`${confirmToken}x`, 'confirm', now + 1000)).toEqual({
      valid: false,
      reason: 'invalid',
    });

    const email = buildNewsletterConfirmEmail({
      to: 'merchandiser@example.com',
      appUrl: 'https://exportops-extokened.vercel.app',
    });
    expect(email.confirmUrl).toContain('/newsletter/confirm?token=');
    expect(email.unsubscribeUrl).toContain('/newsletter/unsubscribe?token=');
    expect(email.text).toContain('not complete yet');
  });

  it('POST /api/newsletter/subscribe validates email & consent and never claims success when delivery fails', async () => {
    const makeReq = (body: Record<string, unknown>) =>
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
        body: JSON.stringify(body),
      });

    // Invalid email -> 400
    const badEmailRes = await subscribePost(makeReq({ email: 'bad', consent: true }));
    expect(badEmailRes.status).toBe(400);

    // Missing consent -> 400
    const noConsentRes = await subscribePost(makeReq({ email: 'user@example.com', consent: false }));
    expect(noConsentRes.status).toBe(400);

    // Unconfigured Resend key -> 503 (never lies about sending)
    delete process.env.RESEND_API_KEY;
    const unconfiguredRes = await subscribePost(makeReq({ email: 'user@example.com', consent: true }));
    expect(unconfiguredRes.status).toBe(503);

    // Resend 500 -> 502
    process.env.RESEND_API_KEY = 're_test_key';
    global.fetch = vi.fn().mockResolvedValue(new Response('err', { status: 500 })) as unknown as typeof fetch;
    const failRes = await subscribePost(makeReq({ email: 'user@example.com', consent: true }));
    expect(failRes.status).toBe(502);

    // Resend 200 -> 200 pending_confirmation
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 })) as unknown as typeof fetch;
    const okRes = await subscribePost(makeReq({ email: 'User@Example.com', consent: true }));
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json).toEqual({
      ok: true,
      status: 'pending_confirmation',
      email: 'user@example.com',
    });
  });

  it('POST /api/newsletter/unsubscribe accepts a valid email or signed token', async () => {
    const token = createNewsletterToken('buyer@example.com', 'unsubscribe');
    const tokenRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.11' },
        body: JSON.stringify({ token }),
      }),
    );
    expect(tokenRes.status).toBe(200);
    expect(await tokenRes.json()).toEqual({
      ok: true,
      unsubscribed: true,
      email: 'buyer@example.com',
    });

    const emailRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.11' },
        body: JSON.stringify({ email: 'buyer@example.com' }),
      }),
    );
    expect(emailRes.status).toBe(200);

    const invalidRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.11' },
        body: JSON.stringify({ email: 'not-valid' }),
      }),
    );
    expect(invalidRes.status).toBe(400);
  });
});
