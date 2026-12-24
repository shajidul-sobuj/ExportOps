import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { canAddSeat, getPlanExpiredError, isPlanExpired } from '@/lib/plans';
import { sendInviteEmail } from '@/lib/email/resend';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';
import { getLocale } from '@/lib/i18n/server';

const InviteSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').transform((s) => s.toLowerCase()),
  role: z.enum(['admin', 'member']).default('member'),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;

  if (isPlanExpired(activeCompany)) {
    const expiredErr = getPlanExpiredError(activeCompany.plan);
    return apiError(403, expiredErr.code, expiredErr.message);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = InviteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const supabase = await createClient();

  const [{ count: memberCount, error: memErr }, { count: pendingCount, error: invErr }] =
    await Promise.all([
      supabase
        .from('memberships')
        .select('user_id', { count: 'exact', head: true })
        .eq('company_id', activeCompany.id),
      supabase
        .from('invites')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', activeCompany.id)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString()),
    ]);

  if (memErr || invErr) {
    return apiError(500, 'seat_check_failed', 'Could not verify company seat limits.');
  }

  const seatCheck = canAddSeat(activeCompany.plan, memberCount ?? 0, pendingCount ?? 0);
  if (!seatCheck.allowed) {
    return apiError(
      403,
      'plan_limit',
      `You've reached this month's limit on your ${activeCompany.plan} plan. Request an upgrade to continue.`
    );
  }

  const { data: invite, error: insertError } = await supabase
    .from('invites')
    .insert({
      company_id: activeCompany.id,
      email: parsed.data.email,
      role: parsed.data.role,
      invited_by: user.id,
    })
    .select('id, email, role, token, expires_at, created_at')
    .single();

  if (insertError || !invite) {
    return apiError(500, 'invite_create_failed', 'Could not create invitation.');
  }

  const inviterName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    user.email ||
    'A teammate';

  const emailResult = await sendInviteEmail({
    to: invite.email as string,
    inviterName,
    companyName: activeCompany.name,
    role: invite.role as string,
    token: invite.token as string,
    locale: await getLocale(),
  });

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'member.invite',
    entity: 'invite',
    entityId: invite.id as string,
    after: { email: invite.email, role: invite.role, email_sent: emailResult.sent },
  });

  await emitWorkspaceNotification({
    companyId: activeCompany.id,
    kind: 'team_update',
    severity: 'info',
    message: `Invitation sent to ${String(invite.email)} (${String(invite.role)}).`,
    client: await createWriteClient(supabase),
  });

  return NextResponse.json(
    {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        invite_url: `/invite/${String(invite.token)}`,
        expires_at: invite.expires_at,
        created_at: invite.created_at,
      },
      email_sent: emailResult.sent,
    },
    { status: 201 }
  );
}
