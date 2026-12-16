import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { canManageMembers, type MemberRole } from '@/lib/auth/roles';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UpdateRoleSchema = z.object({
  role: z.enum(['owner', 'admin', 'member']),
});

const UuidSchema = z.string().uuid();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ user_id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner'] });
  if (!auth.ok) return auth.response;

  const { user_id: targetUserId } = await context.params;
  if (!UuidSchema.safeParse(targetUserId).success) {
    return apiError(400, 'invalid_user_id', 'Invalid member user ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = UpdateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid role.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('memberships')
    .select('user_id, role')
    .eq('company_id', activeCompany.id)
    .eq('user_id', targetUserId)
    .maybeSingle();

  if (fetchErr) {
    return apiError(500, 'member_lookup_failed', 'Could not look up member.');
  }
  if (!existing) {
    return apiError(404, 'not_found', 'Member not found in this company.');
  }

  const previousRole = existing.role as MemberRole;
  const nextRole = parsed.data.role;

  if (previousRole === 'owner' && nextRole !== 'owner') {
    const { count: ownerCount } = await supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('company_id', activeCompany.id)
      .eq('role', 'owner');

    if ((ownerCount ?? 0) <= 1) {
      return apiError(
        409,
        'last_owner',
        'Cannot demote the last owner of the company. Promote another owner first.'
      );
    }
  }

  const { error: updateErr } = await supabase
    .from('memberships')
    .update({ role: nextRole })
    .eq('company_id', activeCompany.id)
    .eq('user_id', targetUserId);

  if (updateErr) {
    return apiError(500, 'role_update_failed', 'Could not update member role.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'member.role_update',
    entity: 'membership',
    entityId: targetUserId,
    before: { role: previousRole },
    after: { role: nextRole },
  });

  return NextResponse.json({ user_id: targetUserId, role: nextRole });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ user_id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { user_id: targetUserId } = await context.params;
  if (!UuidSchema.safeParse(targetUserId).success) {
    return apiError(400, 'invalid_user_id', 'Invalid member user ID.');
  }

  const { user, activeCompany, role } = auth.ctx;
  const isSelf = targetUserId === user.id;

  if (!isSelf && !canManageMembers(role)) {
    return apiError(403, 'forbidden', 'Only owners and admins can remove other members.');
  }

  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('memberships')
    .select('user_id, role')
    .eq('company_id', activeCompany.id)
    .eq('user_id', targetUserId)
    .maybeSingle();

  if (fetchErr) {
    return apiError(500, 'member_lookup_failed', 'Could not look up member.');
  }
  if (!existing) {
    return apiError(404, 'not_found', 'Member not found in this company.');
  }

  if (existing.role === 'owner') {
    if (!isSelf && role !== 'owner') {
      return apiError(403, 'forbidden', 'Only an owner can remove another owner.');
    }
    const { count: ownerCount } = await supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('company_id', activeCompany.id)
      .eq('role', 'owner');

    if ((ownerCount ?? 0) <= 1) {
      return apiError(
        409,
        'last_owner',
        'Cannot remove the last owner of the company.'
      );
    }
  }

  const { error: deleteErr } = await supabase
    .from('memberships')
    .delete()
    .eq('company_id', activeCompany.id)
    .eq('user_id', targetUserId);

  if (deleteErr) {
    return apiError(500, 'member_remove_failed', 'Could not remove member.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'member.remove',
    entity: 'membership',
    entityId: targetUserId,
    before: { role: existing.role },
  });

  return NextResponse.json({ removed: true, user_id: targetUserId });
}
