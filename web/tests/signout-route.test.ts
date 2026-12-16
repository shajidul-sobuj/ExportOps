import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const signOutMock = vi.fn();

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      signOut: signOutMock,
    },
  })),
}));

import { POST as signOutPost } from '@/app/auth/signout/route';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { DEMO_SANDBOX_COOKIE, DEMO_SESSION_COOKIE } from '@/lib/auth/demo';
import { DEMO_STATE_COOKIE } from '@/lib/auth/demo-state';

describe('POST /auth/signout', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    signOutMock.mockResolvedValue({ error: null });
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('returns 200 JSON and expires all sb-* auth, company, and demo cookies when Accept: application/json', async () => {
    const req = new NextRequest('https://exportops-extokened.vercel.app/auth/signout', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Cookie: [
          'sb-abc-auth-token.0=chunk0',
          'sb-abc-auth-token.1=chunk1',
          `${ACTIVE_COMPANY_COOKIE}=comp-1`,
          `${DEMO_SESSION_COOKIE}=1`,
          `${DEMO_STATE_COOKIE}=state`,
          `${DEMO_SANDBOX_COOKIE}=sbx-1`,
        ].join('; '),
      },
    });

    const res = await signOutPost(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(signOutMock).toHaveBeenCalledWith({ scope: 'local' });

    for (const name of [
      'sb-abc-auth-token.0',
      'sb-abc-auth-token.1',
      ACTIVE_COMPANY_COOKIE,
      DEMO_SESSION_COOKIE,
      DEMO_STATE_COOKIE,
      DEMO_SANDBOX_COOKIE,
    ]) {
      const cookie = res.cookies.get(name);
      expect(cookie?.value).toBe('');
      expect(cookie?.maxAge).toBe(0);
    }
  });

  it('redirects 303 to /login and still clears cookies when submitted as a plain HTML form', async () => {
    signOutMock.mockRejectedValueOnce(new Error('network error'));

    const req = new NextRequest('https://exportops-extokened.vercel.app/auth/signout', {
      method: 'POST',
      headers: {
        Cookie: `sb-xyz-auth-token=tok; ${ACTIVE_COMPANY_COOKIE}=comp-2`,
      },
    });

    const res = await signOutPost(req);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('https://exportops-extokened.vercel.app/login');
    expect(res.cookies.get('sb-xyz-auth-token')?.maxAge).toBe(0);
    expect(res.cookies.get(ACTIVE_COMPANY_COOKIE)?.maxAge).toBe(0);
  });
});
