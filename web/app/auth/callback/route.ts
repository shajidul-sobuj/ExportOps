import { NextResponse, type NextRequest } from 'next/server';
import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isAdminEmail, sanitizeRedirectPath } from '@/lib/auth/roles';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = sanitizeRedirectPath(requestUrl.searchParams.get('next'), '/dashboard');

  if (!isSupabaseServerConfigured()) {
    return NextResponse.redirect(new URL('/login?error=supabase_not_configured', requestUrl.origin));
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent(error.message)}`, requestUrl.origin)
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && next === '/dashboard') {
      const { data: memberships } = await supabase
        .from('memberships')
        .select('company_id')
        .eq('user_id', user.id)
        .limit(1);

      if (!memberships || memberships.length === 0) {
        return NextResponse.redirect(
          new URL(isAdminEmail(user.email) ? '/admin' : '/onboarding', requestUrl.origin)
        );
      }
    }
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
