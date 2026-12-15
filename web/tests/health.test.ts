import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('returns ok=true with db=false and worker=false when env vars are unset', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.WORKER_URL;

    const res = await GET(new Request('http://localhost/api/health'));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, db: false, worker: false });
  });

  it('returns db=true and worker=true when both upstream health checks succeed', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    process.env.WORKER_URL = 'https://worker.example.com';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/auth/v1/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
      }
      if (url.includes('worker.example.com/health')) {
        return new Response(JSON.stringify({ ok: true, version: '1.0.0' }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    const res = await GET(new Request('http://localhost/api/health'));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, db: true, worker: true });
  });

  it('strict mode returns 503 when a dependency is down and 200 when all are up', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    process.env.WORKER_URL = 'https://worker.example.com';
    let workerUp = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/auth/v1/health')) return new Response('{}', { status: 200 });
      if (url.includes('worker.example.com/health')) {
        return workerUp ? new Response(JSON.stringify({ ok: true }), { status: 200 }) : new Response(null, { status: 502 });
      }
      return new Response(null, { status: 404 });
    });

    const down = await GET(new Request('http://localhost/api/health?strict=1'));
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ ok: true, db: true, worker: false });

    const lenient = await GET(new Request('http://localhost/api/health'));
    expect(lenient.status).toBe(200);

    workerUp = true;
    const up = await GET(new Request('http://localhost/api/health?strict=1'));
    expect(up.status).toBe(200);
  });
});
