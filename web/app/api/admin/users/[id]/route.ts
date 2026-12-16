import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const PatchAdminUserSchema = z.object({
  full_name: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  confirm_email: z.boolean().optional(),
  suspended: z.boolean().optional(),
  generate_recovery_link: z.boolean().optional(),
  membership_action: z
    .object({
      type: z.enum(['upsert', 'remove']),
      company_id: z.string().uuid(),
      role: z.enum(['owner', 'admin', 'member']).optional(),
    })
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id: targetUserId } = await context.params;
  if (!UuidSchema.safeParse(targetUserId).success) {
    return apiError(400, 'invalid_id', 'Invalid user ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = PatchAdminUserSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const admin = createAdminClient();
  const { data: userLookup, error: lookupErr } = await admin.auth.admin.getUserById(targetUserId);
  if (lookupErr || !userLookup?.user) {
    return apiError(404, 'not_found', 'User account not found.');
  }
  const targetUser = userLookup.user;

  // Prevent self-suspension
  if (parsed.data.suspended === true && targetUserId === ctx.user.id) {
    return apiError(400, 'cannot_suspend_self', 'You cannot suspend your own Super Admin account.');
  }

  // 1. Update profile table if name/phone supplied
  if (parsed.data.full_name !== undefined || parsed.data.phone !== undefined) {
    const profilePatch: Record<string, unknown> = { id: targetUserId };
    if (parsed.data.full_name !== undefined) profilePatch.full_name = parsed.data.full_name ?? '';
    if (parsed.data.phone !== undefined) profilePatch.phone = parsed.data.phone || null;
    await admin.from('profiles').upsert(profilePatch);
  }

  // 2. Auth updates (email verify, ban/unban, metadata name)
  const authPatch: Record<string, unknown> = {};
  if (parsed.data.confirm_email) {
    authPatch.email_confirm = true;
  }
  if (parsed.data.suspended === true) {
    authPatch.ban_duration = '876000h'; // ~100 years
  } else if (parsed.data.suspended === false) {
    authPatch.ban_duration = 'none';
  }
  if (parsed.data.full_name !== undefined) {
    authPatch.user_metadata = {
      ...(targetUser.user_metadata ?? {}),
      full_name: parsed.data.full_name ?? '',
    };
  }

  if (Object.keys(authPatch).length > 0) {
    const { error: authUpdErr } = await admin.auth.admin.updateUserById(
      targetUserId,
      authPatch
    );
    if (authUpdErr) {
      return apiError(500, 'auth_update_failed', authUpdErr.message || 'Could not update auth user.');
    }
  }

  // 3. Membership access control (add/change role or revoke)
  if (parsed.data.membership_action) {
    const { type, company_id, role } = parsed.data.membership_action;
    if (type === 'upsert') {
      const { error: memErr } = await admin.from('memberships').upsert(
        {
          company_id,
          user_id: targetUserId,
          role: role ?? 'member',
        },
        { onConflict: 'company_id,user_id' }
      );
      if (memErr) {
        return apiError(500, 'membership_failed', 'Could not update company role.');
      }
    } else {
      const { error: remErr } = await admin
        .from('memberships')
        .delete()
        .eq('company_id', company_id)
        .eq('user_id', targetUserId);
      if (remErr) {
        return apiError(500, 'membership_remove_failed', 'Could not revoke company access.');
      }
    }

    await admin.from('audit_log').insert({
      company_id,
      user_id: ctx.user.id,
      action: type === 'upsert' ? 'admin.user_role_set' : 'admin.user_access_revoked',
      entity: 'membership',
      entity_id: targetUserId,
      after: { email: targetUser.email, role: role ?? null },
    });
  }

  // 4. Optional password recovery link generation
  let recoveryLink: string | null = null;
  if (parsed.data.generate_recovery_link && targetUser.email) {
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email: targetUser.email,
    });
    if (linkErr) {
      return apiError(500, 'recovery_link_failed', linkErr.message || 'Could not generate reset link.');
    }
    recoveryLink = linkData?.properties?.action_link ?? null;
  }

  return NextResponse.json({
    ok: true,
    user_id: targetUserId,
    recovery_link: recoveryLink,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id: targetUserId } = await context.params;
  if (!UuidSchema.safeParse(targetUserId).success) {
    return apiError(400, 'invalid_id', 'Invalid user ID.');
  }

  if (targetUserId === ctx.user.id) {
    return apiError(400, 'cannot_delete_self', 'You cannot delete your own Super Admin account.');
  }

  const admin = createAdminClient();
  // Delete auth user first; DB constraints cascade profiles/memberships and
  // set nullable audit/creator references to NULL atomically (0008_integrity_and_reaper.sql).
  const { error } = await admin.auth.admin.deleteUser(targetUserId);
  if (error) {
    return apiError(500, 'user_delete_failed', error.message || 'Could not delete user.');
  }

  return NextResponse.json({ deleted: true, id: targetUserId });
}
