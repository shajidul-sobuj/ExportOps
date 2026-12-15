import { NextResponse, type NextRequest } from 'next/server';
import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { DEMO_SANDBOX_COOKIE, DEMO_SESSION_COOKIE, parseDemoSandboxId } from '@/lib/auth/demo';
import { DEMO_STATE_COOKIE } from '@/lib/auth/demo-state';
import { resetDemoTables } from '@/lib/auth/demo-client';

export async function POST(request: NextRequest) {
  if (request.cookies.get(DEMO_SESSION_COOKIE)?.value === '1') {
    const sandboxId = parseDemoSandboxId(request.cookies.get(DEMO_SANDBOX_COOKIE)?.value);
    if (sandboxId) resetDemoTables(sandboxId);
  }
  if (isSupabaseServerConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  const origin = new URL(request.url).origin;
  const response = NextResponse.redirect(new URL('/login', origin), { status: 303 });
  response.cookies.delete(ACTIVE_COMPANY_COOKIE);
  response.cookies.delete(DEMO_SESSION_COOKIE);
  response.cookies.delete(DEMO_STATE_COOKIE);
  response.cookies.delete(DEMO_SANDBOX_COOKIE);
  return response;
}
