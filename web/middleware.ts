import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_SESSION_COOKIE } from '@/lib/auth/demo';
import { sanitizeRedirectPath } from '@/lib/auth/roles';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/shipments',
  '/ports',
  '/documents',
  '/bonds',
  '/orders',
  '/payments',
  '/research',
  '/notifications',
  '/settings',
  '/admin',
  '/onboarding',
];

const AUTH_PAGES = ['/login', '/signup'];

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.includes(pathname);
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Never refresh or intercept auth cookies while signing out
  if (pathname === '/auth/signout') {
    return NextResponse.next();
  }

  const protectedPath = isProtectedRoute(pathname);
  const authPage = isAuthPage(pathname);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

  // Allow gated demo testing session when Supabase is not configured yet or ENABLE_DEMO_LOGIN=true
  const demoAllowed =
    process.env.ENABLE_DEMO_LOGIN === 'true' ||
    (process.env.ENABLE_DEMO_LOGIN !== 'false' && !supabaseConfigured);
  const hasDemoSession = demoAllowed && request.cookies.get(DEMO_SESSION_COOKIE)?.value === '1';

  if (hasDemoSession) {
    if (authPage) {
      const target = sanitizeRedirectPath(request.nextUrl.searchParams.get('next'), '/dashboard');
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  if (!supabaseUrl || !supabaseAnonKey) {
    if (protectedPath) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (protectedPath && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  // Already signed-in users visiting /login or /signup return straight to the portal
  if (authPage && user) {
    const target = sanitizeRedirectPath(request.nextUrl.searchParams.get('next'), '/dashboard');
    return NextResponse.redirect(new URL(target, request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
