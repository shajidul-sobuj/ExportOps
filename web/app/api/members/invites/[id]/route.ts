import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid invitation ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from('invites')
    .select('id, email, role')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Invitation not found.');
  }

  const { error } = await supabase
    .from('invites')
    .delete()
    .eq('company_id', activeCompany.id)
    .eq('id', id);

  if (error) {
    return apiError(500, 'invite_revoke_failed', 'Could not revoke invitation.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'member.invite_revoke',
    entity: 'invite',
    entityId: id,
    before: existing,
  });

  return NextResponse.json({ revoked: true, id });
}
