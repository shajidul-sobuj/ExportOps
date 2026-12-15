import { NextResponse } from 'next/server';
import { normalizeWorkerUrl } from '@/lib/worker/client';

const HEALTH_TIMEOUT_MS = 8000;

async function pingSupabase(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return false;

  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/health`, {
      headers: { apikey: anonKey },
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function pingWorker(): Promise<boolean> {
  const workerUrl = normalizeWorkerUrl(process.env.WORKER_URL);
  if (!workerUrl) return false;

  try {
    const res = await fetch(`${workerUrl}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: unknown };
    return data.ok === true;
  } catch {
    return false;
  }
}

/**
 * `GET /api/health` → `{ ok, db, worker }` (IMPLEMENTATION.md §7), always 200 so dashboards can read it.
 * `GET /api/health?strict=1` returns 503 when the database or worker is down, for uptime monitors.
 */
export async function GET(request: Request) {
  const [db, worker] = await Promise.all([pingSupabase(), pingWorker()]);
  const strict = new URL(request.url).searchParams.get('strict') === '1';

  return NextResponse.json(
    { ok: true, db, worker },
    {
      status: strict && !(db && worker) ? 503 : 200,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
