import crypto from 'crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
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
  confirmNewsletterSubscriber,
  createNewsletterToken,
  unsubscribeNewsletterSubscriber,
  upsertPendingSubscriber,
  verifyNewsletterToken,
} from '@/lib/email/newsletter';
import { isValidEmailAddress } from '@/lib/email/newsletter-validation';
import { POST as subscribePost } from '@/app/api/newsletter/subscribe/route';
import { POST as confirmPost } from '@/app/api/newsletter/confirm/route';
import { POST as unsubscribePost } from '@/app/api/newsletter/unsubscribe/route';
import NewsletterConfirmPage from '@/app/(public)/newsletter/confirm/page';
import NewsletterUnsubscribePage from '@/app/(public)/newsletter/unsubscribe/page';
import { resetRateLimiterForTests } from '@/lib/security/rate-limit';

interface SubscriberRow {
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  locale?: string | null;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
}

function createInMemoryNewsletterDb(initialRows: SubscriberRow[] = []) {
  const rows = new Map<string, SubscriberRow>();
  for (const r of initialRows) {
    rows.set(r.email, { ...r });
  }

  const calls = {
    upsert: [] as Array<{ payload: Record<string, unknown>; options: Record<string, unknown> }>,
    update: [] as Array<{ patch: Record<string, unknown>; filters: Record<string, unknown> }>,
    select: [] as Array<{ filters: Record<string, unknown> }>,
  };

  let nextError: { op: 'upsert' | 'update' | 'select'; message: string } | null = null;

  const from = vi.fn((table: string) => {
    if (table !== 'newsletter_subscribers') {
      throw new Error(`Unexpected table ${table}`);
    }
    return {
      upsert: vi.fn(async (payload: Record<string, unknown>, options: Record<string, unknown> = {}) => {
        calls.upsert.push({ payload, options });
        if (nextError?.op === 'upsert') {
          const msg = nextError.message;
          nextError = null;
          return { error: { message: msg } };
        }
        const email = String(payload.email);
        if (!rows.has(email) || !options.ignoreDuplicates) {
          rows.set(email, {
            email,
            status: (payload.status as SubscriberRow['status']) ?? 'pending',
            locale: (payload.locale as string | null | undefined) ?? null,
            confirmed_at: (payload.confirmed_at as string | null | undefined) ?? null,
            unsubscribed_at: (payload.unsubscribed_at as string | null | undefined) ?? null,
          });
        }
        return { error: null };
      }),
      select: vi.fn(() => {
        const filters: Record<string, unknown> = {};
        const chain = {
          eq: vi.fn((col: string, val: unknown) => {
            filters[col] = val;
            return chain;
          }),
          maybeSingle: vi.fn(async () => {
            calls.select.push({ filters: { ...filters } });
            if (nextError?.op === 'select') {
              const msg = nextError.message;
              nextError = null;
              return { data: null, error: { message: msg } };
            }
            const email = String(filters.email ?? '');
            const row = rows.get(email) ?? null;
            return { data: row ? { ...row } : null, error: null };
          }),
        };
        return chain;
      }),
      update: vi.fn((patch: Record<string, unknown>) => {
        const filters: Record<string, unknown> = {};
        const execute = async () => {
          calls.update.push({ patch: { ...patch }, filters: { ...filters } });
          if (nextError?.op === 'update') {
            const msg = nextError.message;
            nextError = null;
            return { data: null, error: { message: msg } };
          }
          const matched: SubscriberRow[] = [];
          for (const row of rows.values()) {
            const matches = Object.entries(filters).every(
              ([k, v]) => (row as unknown as Record<string, unknown>)[k] === v,
            );
            if (matches) {
              Object.assign(row, patch);
              matched.push({ ...row });
            }
          }
          return { data: matched, error: null };
        };

        const chain: Record<string, unknown> = {
          eq: vi.fn((col: string, val: unknown) => {
            filters[col] = val;
            return chain;
          }),
          select: vi.fn(() => execute()),
          then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
            execute().then(onFulfilled, onRejected),
        };
        return chain;
      }),
    };
  });

  const rpc = vi.fn().mockResolvedValue({ data: [{ allowed: true, remaining: 5 }], error: null });

  return {
    rows,
    calls,
    from,
    rpc,
    failNext(op: 'upsert' | 'update' | 'select', message = 'db_down') {
      nextError = { op, message };
    },
  };
}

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

  it('signs and verifies confirm & unsubscribe tokens with purpose separation, iat, and expiry', () => {
    const now = 1_750_000_000_000;
    const confirmToken = createNewsletterToken('Merchandiser@Example.com', 'confirm', now);
    const verified = verifyNewsletterToken(confirmToken, 'confirm', now + 1000);
    expect(verified).toEqual({ valid: true, email: 'merchandiser@example.com', issuedAt: now });

    // Legacy confirm token without iat derives issuedAt from exp - 48h
    process.env.NEWSLETTER_SECRET = 'legacy-test-secret';
    const legacyPayload = Buffer.from(
      JSON.stringify({
        email: 'legacy@example.com',
        purpose: 'confirm',
        exp: now + 48 * 60 * 60 * 1000,
      }),
      'utf8',
    ).toString('base64url');
    const legacySig = crypto
      .createHmac('sha256', 'legacy-test-secret')
      .update(legacyPayload)
      .digest('base64url');
    expect(verifyNewsletterToken(`${legacyPayload}.${legacySig}`, 'confirm', now + 1000)).toEqual({
      valid: true,
      email: 'legacy@example.com',
      issuedAt: now,
    });
    delete process.env.NEWSLETTER_SECRET;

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

  it('upsertPendingSubscriber never overwrites a confirmed row, reopens unsubscribed rows, and subscribe API does not enumerate', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    process.env.RESEND_API_KEY = 're_test_key';
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_enum' }), { status: 200 })) as unknown as typeof fetch;

    const db = createInMemoryNewsletterDb([
      {
        email: 'confirmed@dhakarmg.com',
        status: 'confirmed',
        locale: 'en',
        confirmed_at: '2026-12-01T00:00:00.000Z',
        unsubscribed_at: null,
      },
      {
        email: 'former@dhakarmg.com',
        status: 'unsubscribed',
        locale: 'en',
        confirmed_at: '2026-11-01T00:00:00.000Z',
        unsubscribed_at: '2026-12-10T00:00:00.000Z',
      },
    ]);
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    const callSubscribe = (email: string, ip: string, locale?: string) =>
      subscribePost(
        new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
          body: JSON.stringify({ email, consent: true, ...(locale ? { locale } : {}) }),
        }),
      );

    // 1. New email -> inserted as pending with ignoreDuplicates
    const newRes = await callSubscribe('New@DhakaRMG.com', '203.0.113.50', 'bn');
    expect(newRes.status).toBe(200);
    const newJson = await newRes.json();
    expect(newJson).toEqual({ ok: true, status: 'pending_confirmation', email: 'new@dhakarmg.com' });
    expect(db.rows.get('new@dhakarmg.com')).toMatchObject({ status: 'pending', locale: 'bn' });
    expect(db.calls.upsert[0].options).toEqual({ onConflict: 'email', ignoreDuplicates: true });

    // 2. Already confirmed email -> row is NOT overwritten, response shape is identical (no enumeration)
    const confirmedRes = await callSubscribe('confirmed@dhakarmg.com', '203.0.113.51');
    expect(confirmedRes.status).toBe(200);
    const confirmedJson = await confirmedRes.json();
    expect(confirmedJson).toEqual({
      ok: true,
      status: 'pending_confirmation',
      email: 'confirmed@dhakarmg.com',
    });
    expect(db.rows.get('confirmed@dhakarmg.com')).toMatchObject({
      status: 'confirmed',
      confirmed_at: '2026-12-01T00:00:00.000Z',
    });

    // 3. Previously unsubscribed email -> reopened to pending WITHOUT clearing unsubscribed_at, response identical
    const formerRes = await callSubscribe('former@dhakarmg.com', '203.0.113.52', 'bn');
    expect(formerRes.status).toBe(200);
    const formerJson = await formerRes.json();
    expect(formerJson).toEqual({
      ok: true,
      status: 'pending_confirmation',
      email: 'former@dhakarmg.com',
    });
    expect(db.rows.get('former@dhakarmg.com')).toMatchObject({
      status: 'pending',
      unsubscribed_at: '2026-12-10T00:00:00.000Z',
      locale: 'bn',
    });
  });

  it('reopening an unsubscribed row preserves unsubscribed_at so pre-unsubscribe confirm tokens stay revoked until a newer token confirms', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    const tInitial = Date.parse('2026-12-20T10:00:00.000Z');
    const tUnsub = Date.parse('2026-12-20T12:00:00.000Z');
    const tResub = Date.parse('2026-12-20T13:00:00.000Z');

    const db = createInMemoryNewsletterDb([
      {
        email: 'cycle@dhakarmg.com',
        status: 'unsubscribed',
        confirmed_at: '2026-12-20T10:05:00.000Z',
        unsubscribed_at: new Date(tUnsub).toISOString(),
      },
    ]);
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    // Reopen via upsertPendingSubscriber -> status becomes 'pending', unsubscribed_at MUST stay set
    const reopenRes = await upsertPendingSubscriber('cycle@dhakarmg.com');
    expect(reopenRes).toEqual({ ok: true, persisted: true });
    expect(db.rows.get('cycle@dhakarmg.com')).toMatchObject({
      status: 'pending',
      unsubscribed_at: new Date(tUnsub).toISOString(),
    });

    // Old token issued before unsubscribe is rejected (iat < unsubscribed_at)
    const staleBefore = await confirmNewsletterSubscriber('cycle@dhakarmg.com', tInitial);
    expect(staleBefore).toEqual({ ok: false, persisted: false, error: 'token_revoked' });
    expect(db.rows.get('cycle@dhakarmg.com')).toMatchObject({
      status: 'pending',
      unsubscribed_at: new Date(tUnsub).toISOString(),
    });

    // Boundary: token with iat === unsubscribed_at is also rejected (strict iat > unsubscribed_at)
    const staleEqual = await confirmNewsletterSubscriber('cycle@dhakarmg.com', tUnsub);
    expect(staleEqual).toEqual({ ok: false, persisted: false, error: 'token_revoked' });
    expect(db.rows.get('cycle@dhakarmg.com')).toMatchObject({
      status: 'pending',
      unsubscribed_at: new Date(tUnsub).toISOString(),
    });

    // Fresh token issued after unsubscribe passes iat > unsubscribed_at and clears unsubscribed_at
    const freshConfirm = await confirmNewsletterSubscriber('cycle@dhakarmg.com', tResub);
    expect(freshConfirm).toEqual({ ok: true, persisted: true });
    expect(db.rows.get('cycle@dhakarmg.com')).toMatchObject({
      status: 'confirmed',
      confirmed_at: expect.any(String),
      unsubscribed_at: null,
    });
  });

  it('confirmNewsletterSubscriber updates only pending rows (no upsert) and rejects tokens issued before unsubscribed_at', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    const unsubTime = Date.parse('2026-12-20T12:00:00.000Z');
    const db = createInMemoryNewsletterDb([
      {
        email: 'pending@dhakarmg.com',
        status: 'pending',
        confirmed_at: null,
        unsubscribed_at: null,
      },
      {
        email: 'unsub@dhakarmg.com',
        status: 'unsubscribed',
        confirmed_at: null,
        unsubscribed_at: new Date(unsubTime).toISOString(),
      },
      {
        email: 'stale-pending@dhakarmg.com',
        status: 'pending',
        confirmed_at: null,
        unsubscribed_at: new Date(unsubTime).toISOString(),
      },
    ]);
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    // Missing row -> rejected, never upserted/created
    const missing = await confirmNewsletterSubscriber('nobody@dhakarmg.com', unsubTime + 60_000);
    expect(missing.ok).toBe(false);
    expect(db.rows.has('nobody@dhakarmg.com')).toBe(false);
    expect(db.calls.upsert).toHaveLength(0);

    // Unsubscribed row -> rejected, never modified
    const unsubRes = await confirmNewsletterSubscriber('unsub@dhakarmg.com', unsubTime + 60_000);
    expect(unsubRes.ok).toBe(false);
    expect(db.rows.get('unsub@dhakarmg.com')?.status).toBe('unsubscribed');

    // Token issued BEFORE unsubscribed_at -> rejected even if row is pending
    const staleRes = await confirmNewsletterSubscriber('stale-pending@dhakarmg.com', unsubTime - 10_000);
    expect(staleRes).toEqual({ ok: false, persisted: false, error: 'token_revoked' });
    expect(db.rows.get('stale-pending@dhakarmg.com')?.status).toBe('pending');

    // Pending row with valid token -> updated to confirmed via UPDATE (no upsert)
    const okRes = await confirmNewsletterSubscriber('pending@dhakarmg.com', unsubTime + 60_000);
    expect(okRes).toEqual({ ok: true, persisted: true });
    expect(db.rows.get('pending@dhakarmg.com')).toMatchObject({
      status: 'confirmed',
      confirmed_at: expect.any(String),
      unsubscribed_at: null,
    });
    expect(db.calls.upsert).toHaveLength(0);
    expect(db.calls.update.at(-1)?.filters).toEqual({
      email: 'pending@dhakarmg.com',
      status: 'pending',
    });
  });

  it('unsubscribeNewsletterSubscriber updates only existing rows (no upsert) and email-only unsubscribe does not enumerate', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    const db = createInMemoryNewsletterDb([
      {
        email: 'existing@dhakarmg.com',
        status: 'confirmed',
        confirmed_at: '2026-12-01T00:00:00.000Z',
        unsubscribed_at: null,
      },
    ]);
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    // Existing row -> updated to unsubscribed
    const existingRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.60' },
        body: JSON.stringify({ email: 'Existing@DhakaRMG.com' }),
      }),
    );
    expect(existingRes.status).toBe(200);
    expect(await existingRes.json()).toEqual({
      ok: true,
      unsubscribed: true,
      email: 'existing@dhakarmg.com',
    });
    expect(db.rows.get('existing@dhakarmg.com')).toMatchObject({
      status: 'unsubscribed',
      unsubscribed_at: expect.any(String),
    });

    // Non-existent email -> identical 200 success, NO row inserted/upserted
    const unknownRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.61' },
        body: JSON.stringify({ email: 'unknown@dhakarmg.com' }),
      }),
    );
    expect(unknownRes.status).toBe(200);
    expect(await unknownRes.json()).toEqual({
      ok: true,
      unsubscribed: true,
      email: 'unknown@dhakarmg.com',
    });
    expect(db.rows.has('unknown@dhakarmg.com')).toBe(false);
    expect(db.calls.upsert).toHaveLength(0);
  });

  it('GET /newsletter/confirm and /newsletter/unsubscribe perform no DB writes and render confirmation buttons; writes happen on POST', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

    const issuedAt = Date.now();
    const db = createInMemoryNewsletterDb([
      {
        email: 'ops@dhakarmg.com',
        status: 'pending',
        confirmed_at: null,
        unsubscribed_at: null,
      },
    ]);
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    // 1. GET confirm page verifies token, renders Confirm button, and does NOT touch DB
    const confirmToken = createNewsletterToken('Ops@DhakaRMG.com', 'confirm', issuedAt);
    const confirmEl = await NewsletterConfirmPage({
      searchParams: Promise.resolve({ token: confirmToken }),
    });
    const confirmHtml = renderToStaticMarkup(confirmEl);
    expect(confirmHtml).toContain('Confirm subscription');
    expect(confirmHtml).toContain('<button');
    expect(confirmHtml).not.toContain('Subscription confirmed');
    expect(db.from).not.toHaveBeenCalled();
    expect(db.rows.get('ops@dhakarmg.com')?.status).toBe('pending');

    // 2. POST /api/newsletter/confirm rejects bad/wrong-purpose/expired tokens
    const badConfirmRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.70' },
        body: JSON.stringify({ token: 'tampered.token' }),
      }),
    );
    expect(badConfirmRes.status).toBe(400);
    expect(db.from).not.toHaveBeenCalled();

    const expiredConfirmToken = createNewsletterToken(
      'Ops@DhakaRMG.com',
      'confirm',
      issuedAt - 49 * 60 * 60 * 1000,
    );
    const expiredConfirmRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.70' },
        body: JSON.stringify({ token: expiredConfirmToken }),
      }),
    );
    expect(expiredConfirmRes.status).toBe(400);
    expect(db.from).not.toHaveBeenCalled();

    // 3. POST /api/newsletter/confirm with valid token performs the write
    const okConfirmRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.70' },
        body: JSON.stringify({ token: confirmToken }),
      }),
    );
    expect(okConfirmRes.status).toBe(200);
    expect(await okConfirmRes.json()).toEqual({
      ok: true,
      confirmed: true,
      email: 'ops@dhakarmg.com',
    });
    expect(db.rows.get('ops@dhakarmg.com')?.status).toBe('confirmed');

    // 4. GET unsubscribe page verifies token, renders Confirm unsubscribe button, and does NOT touch DB
    db.from.mockClear();
    const unsubToken = createNewsletterToken('Ops@DhakaRMG.com', 'unsubscribe', issuedAt);
    const unsubEl = await NewsletterUnsubscribePage({
      searchParams: Promise.resolve({ token: unsubToken }),
    });
    const unsubHtml = renderToStaticMarkup(unsubEl);
    expect(unsubHtml).toContain('Confirm unsubscribe');
    expect(unsubHtml).toContain('<button');
    expect(unsubHtml).not.toContain('You are unsubscribed');
    expect(db.from).not.toHaveBeenCalled();
    expect(db.rows.get('ops@dhakarmg.com')?.status).toBe('confirmed');

    // 5. POST /api/newsletter/unsubscribe with valid token performs the write
    const unsubTokenRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.71' },
        body: JSON.stringify({ token: unsubToken }),
      }),
    );
    expect(unsubTokenRes.status).toBe(200);
    expect(await unsubTokenRes.json()).toEqual({
      ok: true,
      unsubscribed: true,
      email: 'ops@dhakarmg.com',
    });
    expect(db.rows.get('ops@dhakarmg.com')?.status).toBe('unsubscribed');

    // 6. Replaying old confirm token after unsubscribe is rejected (400)
    const replayConfirmRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.72' },
        body: JSON.stringify({ token: confirmToken }),
      }),
    );
    expect(replayConfirmRes.status).toBe(400);
    expect(db.rows.get('ops@dhakarmg.com')?.status).toBe('unsubscribed');
  });

  it('surfaces 500 on DB errors for subscribe, confirm, and unsubscribe routes', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    process.env.RESEND_API_KEY = 're_test_key';
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_err' }), { status: 200 })) as unknown as typeof fetch;

    const db = createInMemoryNewsletterDb();
    mocks.createAdminClient.mockReturnValue({ from: db.from, rpc: db.rpc });

    db.failNext('upsert', 'db_down');
    const subErrRes = await subscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.80' },
        body: JSON.stringify({ email: 'ops@dhakarmg.com', consent: true }),
      }),
    );
    expect(subErrRes.status).toBe(500);

    db.failNext('select', 'db_down');
    const confirmToken = createNewsletterToken('ops@dhakarmg.com', 'confirm');
    const confErrRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.81' },
        body: JSON.stringify({ token: confirmToken }),
      }),
    );
    expect(confErrRes.status).toBe(500);

    db.failNext('update', 'db_down');
    const unsubErrRes = await unsubscribePost(
      new NextRequest('http://localhost:3000/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.82' },
        body: JSON.stringify({ email: 'ops@dhakarmg.com' }),
      }),
    );
    expect(unsubErrRes.status).toBe(500);
  });

  it('POST /api/newsletter/unsubscribe rejects invalid email without touching DB', async () => {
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

    expect(await upsertPendingSubscriber('demo@example.com')).toEqual({ ok: true, persisted: false });
    expect(await confirmNewsletterSubscriber('demo@example.com', Date.now())).toEqual({ ok: true, persisted: false });
    expect(await unsubscribeNewsletterSubscriber('demo@example.com')).toEqual({ ok: true, persisted: false });
    expect(from).not.toHaveBeenCalled();
  });

  it('refuses hardcoded fallback secret in production when NEWSLETTER_SECRET is missing', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_key';
    delete process.env.NEWSLETTER_SECRET;
    delete process.env.NEWSLETTER_TOKEN_SECRET;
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

    const confRes = await confirmPost(
      new NextRequest('http://localhost:3000/api/newsletter/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.40' },
        body: JSON.stringify({ token: 'abc.def' }),
      }),
    );
    expect(confRes.status).toBe(500);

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
    const now = 1_750_000_000_000;
    const tok = createNewsletterToken('ops@example.com', 'confirm', now);
    expect(verifyNewsletterToken(tok, 'confirm', now + 1000)).toEqual({
      valid: true,
      email: 'ops@example.com',
      issuedAt: now,
    });
  });
});
