import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { activeCompanyCookieOptions } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const CreateCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(120),
  legal_name: z.string().trim().max(200).optional(),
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
    return apiError(401, 'unauthenticated', 'Please sign in to create a company.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = CreateCompanySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { data: companyId, error: rpcError } = await supabase.rpc('create_company', {
    p_name: parsed.data.name,
  });

  if (rpcError || !companyId) {
    return apiError(500, 'create_company_failed', rpcError?.message ?? 'Failed to create company.');
  }

  if (parsed.data.legal_name) {
    await supabase
      .from('companies')
      .update({ legal_name: parsed.data.legal_name })
      .eq('id', companyId);
  }

  const response = NextResponse.json(
    {
      company_id: companyId,
      name: parsed.data.name,
    },
    { status: 201 }
  );
  response.cookies.set(ACTIVE_COMPANY_COOKIE, String(companyId), activeCompanyCookieOptions());
  return response;
}
