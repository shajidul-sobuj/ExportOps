import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getDemoStatus, POST as postDemoLogin } from '@/app/api/auth/demo/route';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_SESSION_COOKIE } from '@/lib/auth/demo';
import { createDemoSupabaseClient } from '@/lib/auth/demo-client';

describe('Demo Testing Login API (/api/auth/demo)', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.ENABLE_DEMO_LOGIN;
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('GET /api/auth/demo returns enabled=true when Supabase is not configured', async () => {
    const res = await getDemoStatus();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.enabled).toBe(true);
  });

  it('POST /api/auth/demo rejects wrong password with 401', async () => {
    const req = new NextRequest('http://localhost/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEMO_EMAIL, password: 'WrongPassword123' }),
    });
    const res = await postDemoLogin(req);
    expect(res.status).toBe(401);
  });

  it('POST /api/auth/demo sets httpOnly demo session cookie on valid credentials', async () => {
    const req = new NextRequest('http://localhost/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    });
    const res = await postDemoLogin(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${DEMO_SESSION_COOKIE}=1`);
  });

  it('disables demo login automatically when live Supabase env vars are configured', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    const statusRes = await getDemoStatus();
    expect((await statusRes.json()).enabled).toBe(false);

    const loginReq = new NextRequest('http://localhost/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    });
    const loginRes = await postDemoLogin(loginReq);
    expect(loginRes.status).toBe(403);
  });

  it('createDemoSupabaseClient serves Appendix B shipments, LC, discrepancies, and preview URLs', async () => {
    const client = createDemoSupabaseClient();
    const { data: ships } = await client.from('shipments').select('*');
    const { data: findings } = await client.from('discrepancies').select('*').eq('status', 'open');
    const { data: signed } = await client.storage.from('documents').createSignedUrl('sample/original.pdf', 300);

    expect(Array.isArray(ships)).toBe(true);
    expect((ships ?? []).length).toBe(2);
    expect((findings ?? []).length).toBe(3);
    expect(signed?.signedUrl).toContain('data:image/svg+xml');
  });
});
