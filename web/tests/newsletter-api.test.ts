import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

(globalThis as { React?: typeof React }).React = React;

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  hasDemoSessionCookie: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));
vi.mock('@/lib/auth/demo', () => ({
  hasDemoSessionCookie: mocks.hasDemoSessionCookie,
}));

import {
  buildNewsletterConfirmEmail,
  createNewsletterToken,
  verifyNewsletterToken,
} from '@/lib/email/newsletter';
import { isValidEmailAddress } from '@/lib/email/newsletter-validation';
import { POST as subscribePost } from '@/app/api/newsletter/subscribe/route';
import { POST as unsubscribePost } from '@/app/api/newsletter/unsubscribe/route';
import NewsletterConfirmPage from '@/app/(public)/newsletter/confirm/page';
import NewsletterUnsubscribePage from '@/app/(public)/newsletter/unsubscribe/page';
import { resetRateLimiterForTests } from '@/lib/security/rate-limit';

describe('Newsletter validation, double opt-in tokens & API routes', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimiterForTests();
    mocks.hasDemoSessionCookie.mockResolvedValue(false);
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEWSLETTER_SECRET;
    delete process.env.NEWSLETTER_TOKEN_SECRET;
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
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('persists subscribe (pending), confirm (confirmed), and unsubscribe (unsubscribed) via admin client', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    process.env.RESEND_API_KEY = 're_test_key';
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_2' }), { status: 200 })) as unknown as typeof fetch;

    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ upsert });
    const rpc = vi.fn().mockResolvedValue({ data: [{ allowed: true, remaining: 5 }], error: null });
    mocks.createAdminClient.mockReturnValue({ from, rpc });

    // 1. Subscribe -> upsert pending
    const subRes = await subscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.20' },
        body: JSON.stringify({ email: 'Ops@DhakaRMG.com', consent: true, locale: 'bn' }),
      }),
    );
    expect(subRes.status).toBe(200);
    expect(from).toHaveBeenCalledWith('newsletter_subscribers');
    expect(upsert).toHaveBeenCalledWith(
      {
        email: 'ops@dhakarmg.com',
        status: 'pending',
        locale: 'bn',
        confirmed_at: null,
        unsubscribed_at: null,
      },
      { onConflict: 'email' },
    );

    // 2. Confirm page -> upsert confirmed
    upsert.mockClear();
    const confirmToken = createNewsletterToken('Ops@DhakaRMG.com', 'confirm');
    await expect(
      NewsletterConfirmPage({ searchParams: Promise.resolve({ token: confirmToken }) }),
    ).resolves.toBeTruthy();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ops@dhakarmg.com',
        status: 'confirmed',
        confirmed_at: expect.any(String),
        unsubscribed_at: null,
      }),
      { onConflict: 'email' },
    );

    // 3. Unsubscribe route (token + email) -> upsert unsubscribed
    upsert.mockClear();
    const unsubToken = createNewsletterToken('Ops@DhakaRMG.com', 'unsubscribe');
    const unsubTokenRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
        body: JSON.stringify({ token: unsubToken }),
      }),
    );
    expect(unsubTokenRes.status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ops@dhakarmg.com',
        status: 'unsubscribed',
        unsubscribed_at: expect.any(String),
      }),
      { onConflict: 'email' },
    );

    upsert.mockClear();
    const unsubEmailRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.22' },
        body: JSON.stringify({ email: 'Second@DhakaRMG.com' }),
      }),
    );
    expect(unsubEmailRes.status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'second@dhakarmg.com',
        status: 'unsubscribed',
        unsubscribed_at: expect.any(String),
      }),
      { onConflict: 'email' },
    );

    // 4. Unsubscribe page with valid token -> upsert unsubscribed
    upsert.mockClear();
    await expect(
      NewsletterUnsubscribePage({ searchParams: Promise.resolve({ token: unsubToken }) }),
    ).resolves.toBeTruthy();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ops@dhakarmg.com',
        status: 'unsubscribed',
        unsubscribed_at: expect.any(String),
      }),
      { onConflict: 'email' },
    );

    // 5. DB failure surfaces 500 on subscribe and unsubscribe routes
    upsert.mockResolvedValueOnce({ error: { message: 'db_down' } });
    const subErrRes = await subscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.23' },
        body: JSON.stringify({ email: 'ops@dhakarmg.com', consent: true }),
      }),
    );
    expect(subErrRes.status).toBe(500);

    upsert.mockResolvedValueOnce({ error: { message: 'db_down' } });
    const unsubErrRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.24' },
        body: JSON.stringify({ email: 'ops@dhakarmg.com' }),
      }),
    );
    expect(unsubErrRes.status).toBe(500);
  });

  it('no-ops subscriber persistence in demo mode even when Supabase env is present', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    process.env.RESEND_API_KEY = 're_test_key';
    mocks.hasDemoSessionCookie.mockResolvedValue(true);
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_3' }), { status: 200 })) as unknown as typeof fetch;

    const from = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: [{ allowed: true, remaining: 5 }], error: null });
    mocks.createAdminClient.mockReturnValue({ from, rpc });

    const subRes = await subscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.30' },
        body: JSON.stringify({ email: 'demo@example.com', consent: true }),
      }),
    );
    expect(subRes.status).toBe(200);
    expect(from).not.toHaveBeenCalled();

    const confirmToken = createNewsletterToken('demo@example.com', 'confirm');
    await NewsletterConfirmPage({ searchParams: Promise.resolve({ token: confirmToken }) });
    expect(from).not.toHaveBeenCalled();
  });

  it('refuses hardcoded fallback secret in production when NEWSLETTER_SECRET is missing', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_key';
    delete process.env.NEWSLETTER_SECRET;
    delete process.env.NEWSLETTER_TOKEN_SECRET;
    // Even if other unrelated secrets exist, production must not fall back silently.
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    expect(() => createNewsletterToken('ops@example.com', 'confirm')).toThrow(/NEWSLETTER_SECRET/);
    expect(() => verifyNewsletterToken('abc.def', 'confirm')).toThrow(/NEWSLETTER_SECRET/);

    const subRes = await subscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.40' },
        body: JSON.stringify({ email: 'ops@example.com', consent: true }),
      }),
    );
    expect(subRes.status).toBe(500);

    const unsubRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.41' },
        body: JSON.stringify({ token: 'abc.def' }),
      }),
    );
    expect(unsubRes.status).toBe(500);

    // Setting NEWSLETTER_SECRET restores production signing/verification.
    process.env.NEWSLETTER_SECRET = 'prod-strong-newsletter-secret';
    const tok = createNewsletterToken('ops@example.com', 'confirm');
    expect(verifyNewsletterToken(tok, 'confirm')).toEqual({ valid: true, email: 'ops@example.com' });
  });
});
