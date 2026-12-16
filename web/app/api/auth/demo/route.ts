import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  DEMO_COMPANY_ID,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  DEMO_SESSION_COOKIE,
  DEMO_SANDBOX_COOKIE,
  demoCookieOptions,
  isDemoLoginEnabled,
} from '@/lib/auth/demo';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { activeCompanyCookieOptions } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { DEMO_STATE_COOKIE } from '@/lib/auth/demo-state';
import { readJsonBody } from '@/lib/api/read-json';

const demoLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function GET() {
  return NextResponse.json({
    enabled: isDemoLoginEnabled(),
  });
}

export async function POST(request: NextRequest) {
  if (!isDemoLoginEnabled()) {
    return apiError(
      403,
      'demo_disabled',
      'Demo login is disabled while live Supabase authentication is active.'
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = demoLoginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', 'Enter a valid email and password.');
  }

  const email = parsed.data.email.trim().toLowerCase();
  const password = parsed.data.password;

  if (email !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
    return apiError(401, 'invalid_credentials', 'Invalid demo email or password.');
  }

  const response = NextResponse.json({
    ok: true,
    user: { email: DEMO_EMAIL },
    company_id: DEMO_COMPANY_ID,
  });
  response.cookies.set(DEMO_SESSION_COOKIE, '1', demoCookieOptions());
  // Fresh private sandbox per sign-in; the old overlay is dropped so the demo starts clean.
  response.cookies.set(DEMO_SANDBOX_COOKIE, crypto.randomUUID(), demoCookieOptions());
  response.cookies.delete(DEMO_STATE_COOKIE);
  response.cookies.set(ACTIVE_COMPANY_COOKIE, DEMO_COMPANY_ID, activeCompanyCookieOptions());
  return response;
}
