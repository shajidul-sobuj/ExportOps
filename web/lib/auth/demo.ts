import { cookies } from 'next/headers';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';

export const DEMO_SESSION_COOKIE = 'exportops_demo_session';
export const DEMO_EMAIL = 'demo@exportops.app';
export const DEMO_PASSWORD = 'ExportOps2026!';
export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_COMPANY_ID = '00000000-0000-4000-8000-000000000101';

/**
 * Demo testing login is allowed only when Supabase is not configured yet
 * OR when ENABLE_DEMO_LOGIN=true is explicitly set in environment variables.
 */
export function isDemoLoginEnabled(): boolean {
  if (process.env.ENABLE_DEMO_LOGIN === 'true') return true;
  if (process.env.ENABLE_DEMO_LOGIN === 'false') return false;
  return !isSupabaseServerConfigured();
}

export async function hasDemoSessionCookie(): Promise<boolean> {
  if (!isDemoLoginEnabled()) return false;
  try {
    const cookieStore = await cookies();
    return cookieStore.get(DEMO_SESSION_COOKIE)?.value === '1';
  } catch {
    return false;
  }
}

export function demoCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12, // 12 hours
  };
}
