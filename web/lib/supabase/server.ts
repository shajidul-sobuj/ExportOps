import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { hasDemoSessionCookie, readDemoSandboxId } from '@/lib/auth/demo';
import { createDemoSupabaseClient } from '@/lib/auth/demo-client';
import { readDemoOverlayFromCookies } from '@/lib/auth/demo-state';

export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export async function createClient() {
  if (await hasDemoSessionCookie()) {
    const overlay = await readDemoOverlayFromCookies();
    return createDemoSupabaseClient(overlay, await readDemoSandboxId());
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      'Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY) are not configured.'
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is not permitted.
          // Middleware handles refreshing auth cookies on requests.
        }
      },
    },
  });
}
