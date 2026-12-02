import { apiError } from '@/lib/api/response';
import type { NextResponse } from 'next/server';

interface Bucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000;
const buckets = new Map<string, Bucket>();

export const RATE_LIMIT_MUTATION = 60;
export const RATE_LIMIT_UPLOAD_PROCESS = 30;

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

export function enforceRateLimit(userId: string, scope: string, limit: number): NextResponse | null {
  const res = checkRateLimit(`${scope}:${userId}`, limit);
  if (!res.allowed) {
    return apiError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.');
  }
  return null;
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}
