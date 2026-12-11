import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mocks.getUser,
    },
  })),
}));

import { middleware } from '@/middleware';
import { DEMO_SESSION_COOKIE } from '@/lib/auth/demo';

describe('Auth Session Redirects in Middleware', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('redirects already signed-in users from /login and /signup back to /dashboard', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'u1', email: 'ops@factory.bd' } },
    });

    const loginRes = await middleware(new NextRequest('http://localhost/login'));
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get('location')).toBe('http://localhost/dashboard');

    const signupRes = await middleware(new NextRequest('http://localhost/signup?next=/admin'));
    expect(signupRes.status).toBe(307);
    expect(signupRes.headers.get('location')).toBe('http://localhost/admin');
  });

  it('allows logged-out visitors to stay on /login and /signup', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const loginRes = await middleware(new NextRequest('http://localhost/login'));
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get('location')).toBeNull();
  });

  it('redirects demo-session users from /login straight to /dashboard', async () => {
    process.env.ENABLE_DEMO_LOGIN = 'true';
    const req = new NextRequest('http://localhost/login', {
      headers: { cookie: `${DEMO_SESSION_COOKIE}=1` },
    });
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost/dashboard');
  });
});
