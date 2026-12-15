import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getDemoStatus, POST as postDemoLogin } from '@/app/api/auth/demo/route';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_SESSION_COOKIE } from '@/lib/auth/demo';
import { createDemoSupabaseClient, exportDemoOverlay, resetDemoTables } from '@/lib/auth/demo-client';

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

  it('createDemoSupabaseClient persists mutations in sandbox and resets cleanly', async () => {
    resetDemoTables();
    const client = createDemoSupabaseClient();
    const { data: ships } = await client.from('shipments').select('*');
    const { data: findings } = await client.from('discrepancies').select('*').eq('status', 'open');
    const { data: signed } = await client.storage.from('documents').createSignedUrl('sample/original.pdf', 300);

    expect(Array.isArray(ships)).toBe(true);
    expect((ships ?? []).length).toBe(2);
    expect((findings ?? []).length).toBe(3);
    expect(signed?.signedUrl).toContain('data:image/svg+xml');

    // Mutate a discrepancy to resolved and verify persistence across client calls
    const firstId = String((findings ?? [])[0].id);
    await client.from('discrepancies').update({ status: 'resolved' }).eq('id', firstId);
    const { data: openAfter } = await createDemoSupabaseClient()
      .from('discrepancies')
      .select('*')
      .eq('status', 'open');
    expect((openAfter ?? []).length).toBe(2);

    // Reset restores original Appendix B fixture
    resetDemoTables();
    const { data: openReset } = await createDemoSupabaseClient()
      .from('discrepancies')
      .select('*')
      .eq('status', 'open');
    expect((openReset ?? []).length).toBe(3);
  });

  it('embeds the full LC row on shipments so the bank pack shows amount and expiry', async () => {
    resetDemoTables();
    const { data: ships } = await createDemoSupabaseClient()
      .from('shipments')
      .select('*, lcs ( id, lc_number, currency, amount, tol_plus, expiry_date )');
    const linked = (ships ?? []).find((s) => s.lcs);
    expect(linked).toBeTruthy();
    expect(Number(linked.lcs.amount)).toBeGreaterThan(0);
    expect(linked.lcs.expiry_date).toMatch(/^\d{4}-\d{2}-\d{2}/);
  });

  it('keeps each demo session in its own sandbox and restores changes from the overlay', async () => {
    resetDemoTables();
    const a = '11111111-1111-4111-8111-111111111111';
    const b = '22222222-2222-4222-8222-222222222222';
    const clientA = createDemoSupabaseClient(null, a);
    const { data: findings } = await clientA.from('discrepancies').select('*').eq('status', 'open');
    const firstId = String((findings ?? [])[0].id);
    await clientA.from('discrepancies').update({ status: 'resolved' }).eq('id', firstId);

    const openFor = async (sid: string) =>
      ((await createDemoSupabaseClient(null, sid).from('discrepancies').select('*').eq('status', 'open')).data ?? []).length;
    expect(await openFor(a)).toBe(2);
    expect(await openFor(b)).toBe(3);

    // The overlay carries the change to a fresh instance (new sandbox) for the same visitor.
    const overlay = exportDemoOverlay(clientA);
    expect(overlay.findings).toEqual({ [firstId]: 'resolved' });
    resetDemoTables(a);
    const restored = createDemoSupabaseClient(overlay, a);
    const { data: stillOpen } = await restored.from('discrepancies').select('*').eq('status', 'open');
    expect((stillOpen ?? []).length).toBe(2);
  });
});
