import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { activeCompanyCookieOptions, getAuthContext } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const SwitchCompanySchema = z.object({
  company_id: z.string().uuid('Invalid company ID.'),
});

export async function POST(request: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in to continue.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = SwitchCompanySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const target = ctx.memberships.find((m) => m.company_id === parsed.data.company_id);
  if (!target) {
    return apiError(403, 'forbidden', 'You are not a member of that company.');
  }

  const response = NextResponse.json({
    company_id: target.company_id,
    role: target.role,
  });
  response.cookies.set(ACTIVE_COMPANY_COOKIE, target.company_id, activeCompanyCookieOptions());
  return response;
}
