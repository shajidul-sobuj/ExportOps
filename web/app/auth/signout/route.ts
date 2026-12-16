import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { DEMO_SANDBOX_COOKIE, DEMO_SESSION_COOKIE, parseDemoSandboxId } from '@/lib/auth/demo';
import { DEMO_STATE_COOKIE } from '@/lib/auth/demo-state';
import { resetDemoTables } from '@/lib/auth/demo-client';

export async function POST(request: NextRequest) {
  if (request.cookies.get(DEMO_SESSION_COOKIE)?.value === '1') {
    const sandboxId = parseDemoSandboxId(request.cookies.get(DEMO_SANDBOX_COOKIE)?.value);
    if (sandboxId) resetDemoTables(sandboxId);
  }

  const wantsJson = request.headers.get('accept')?.includes('application/json') ?? false;
  const origin = new URL(request.url).origin;
  const response = wantsJson
    ? NextResponse.json({ ok: true }, { status: 200 })
    : NextResponse.redirect(new URL('/login', origin), { status: 303 });

  response.headers.set('Cache-Control', 'no-store');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      });
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Continue clearing cookies even if upstream signOut fails
    }
  }

  // Explicitly expire all Supabase auth cookies (including chunked sb-*-auth-token.0/.1)
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.set(cookie.name, '', { path: '/', maxAge: 0 });
    }
  }

  // Clear workspace & demo session cookies
  for (const name of [
    ACTIVE_COMPANY_COOKIE,
    DEMO_SESSION_COOKIE,
    DEMO_STATE_COOKIE,
    DEMO_SANDBOX_COOKIE,
  ]) {
    response.cookies.set(name, '', { path: '/', maxAge: 0 });
  }

  return response;
}
