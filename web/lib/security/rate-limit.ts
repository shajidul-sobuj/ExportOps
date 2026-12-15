import { apiError } from '@/lib/api/response';
import type { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

interface Bucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000;
const buckets = new Map<string, Bucket>();

export const RATE_LIMIT_MUTATION = 60;
export const RATE_LIMIT_UPLOAD_PROCESS = 30;

/** In-memory fixed window. Used when the shared limiter is unavailable (demo mode, local dev, DB error). */
export function checkRateLimit(
  key: string,
  limit: number,
  nowMs: number = Date.now()
): { allowed: boolean; remaining: number; resetAt: number } {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    const resetAt = nowMs + WINDOW_MS;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - existing.count), resetAt: existing.resetAt };
}

function sharedLimiterConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

let warnedFallback = false;

/**
 * Shared limiter across all serverless instances (Postgres `rate_limit_hit`, migration 0010).
 * Falls back to the in-memory window if the database call fails, so a limiter outage never
 * blocks real users.
 */
export async function checkSharedRateLimit(
  key: string,
  limit: number
): Promise<{ allowed: boolean; remaining: number; shared: boolean }> {
  if (sharedLimiterConfigured()) {
    try {
      const { data, error } = await createAdminClient().rpc('rate_limit_hit', {
        p_key: key,
        p_limit: limit,
        p_window_seconds: WINDOW_MS / 1000,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row && typeof row.allowed === 'boolean') {
        return { allowed: row.allowed, remaining: Number(row.remaining ?? 0), shared: true };
      }
      if (!warnedFallback) {
        warnedFallback = true;
        console.warn('[rate-limit] shared limiter unavailable, using in-memory fallback:', error?.message ?? 'no row');
      }
    } catch (err) {
      if (!warnedFallback) {
        warnedFallback = true;
        console.warn('[rate-limit] shared limiter error, using in-memory fallback:', err);
      }
    }
  }
  const local = checkRateLimit(key, limit);
  return { allowed: local.allowed, remaining: local.remaining, shared: false };
}

export async function enforceRateLimit(userId: string, scope: string, limit: number): Promise<NextResponse | null> {
  const res = await checkSharedRateLimit(`${scope}:${userId}`, limit);
  if (!res.allowed) {
    return apiError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.');
  }
  return null;
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
  warnedFallback = false;
}
