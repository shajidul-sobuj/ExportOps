import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { activeCompanyCookieOptions, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const AcceptInviteSchema = z.object({
  token: z.string().trim().min(10, 'Invalid invitation token.'),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return apiError(503, 'not_configured', 'Supabase is not configured on the server.');
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, 'unauthenticated', 'Please sign in to accept this invitation.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = AcceptInviteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid token.');
  }

  const { data: companyId, error: rpcError } = await supabase.rpc('accept_invite', {
    p_token: parsed.data.token,
  });

  if (rpcError?.code === '42501') {
    return apiError(
      403,
      'invite_email_mismatch',
      'This invitation was sent to a different email address. Sign in with the invited email to accept it.'
    );
  }

  if (rpcError || !companyId) {
    return apiError(
      400,
      'invalid_invite',
      rpcError?.message ?? 'This invitation is invalid or has expired.'
    );
  }

  await writeAuditLog({
    companyId: String(companyId),
    userId: user.id,
    action: 'member.invite_accepted',
    entity: 'membership',
    entityId: user.id,
  });

  const response = NextResponse.json({ company_id: companyId });
  response.cookies.set(ACTIVE_COMPANY_COOKIE, String(companyId), activeCompanyCookieOptions());
  return response;
}
