import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { canManageMembers } from '@/lib/auth/roles';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const ProfilePatchSchema = z.object({
  full_name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  company_name: z.string().trim().min(2).max(120).optional(),
  legal_name: z.string().trim().max(200).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = ProfilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { user, activeCompany, role } = auth.ctx;
  const supabase = await createClient();

  if (parsed.data.full_name !== undefined || parsed.data.phone !== undefined) {
    const profilePatch: Record<string, unknown> = {};
    if (parsed.data.full_name !== undefined) profilePatch.full_name = parsed.data.full_name;
    if (parsed.data.phone !== undefined) profilePatch.phone = parsed.data.phone;
    await supabase.from('profiles').update(profilePatch).eq('id', user.id);
  }

  if (parsed.data.company_name !== undefined || parsed.data.legal_name !== undefined) {
    if (!canManageMembers(role)) {
      return apiError(403, 'forbidden', 'Only owners and admins can edit company details.');
    }
    const compPatch: Record<string, unknown> = {};
    if (parsed.data.company_name !== undefined) compPatch.name = parsed.data.company_name;
    if (parsed.data.legal_name !== undefined) compPatch.legal_name = parsed.data.legal_name;

    await supabase.from('companies').update(compPatch).eq('id', activeCompany.id);
    await writeAuditLog({
      companyId: activeCompany.id,
      userId: user.id,
      action: 'company.update',
      entity: 'company',
      entityId: activeCompany.id,
      after: compPatch,
    });
  }

  return NextResponse.json({ updated: true });
}
