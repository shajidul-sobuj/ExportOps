import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { canManageMembers, type MemberRole } from '@/lib/auth/roles';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { getPlanLimits } from '@/lib/plans';
import { apiError } from '@/lib/api/response';

interface MemberRow {
  user_id: string;
  role: MemberRole;
  created_at: string;
}

interface InviteRow {
  id: string;
  email: string;
  role: MemberRole;
  expires_at: string;
  created_at: string;
}

export async function GET() {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { activeCompany, role } = auth.ctx;
  const supabase = await createClient();

  const { data: memberRows, error: memError } = await supabase
    .from('memberships')
    .select('user_id, role, created_at')
    .eq('company_id', activeCompany.id)
    .order('created_at', { ascending: true });

  if (memError) {
    return apiError(500, 'members_fetch_failed', 'Could not load company members.');
  }

  const membersList = (memberRows ?? []) as MemberRow[];
  const nameByUserId = new Map<string, string | null>();

  if (membersList.length > 0 && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const admin = createAdminClient();
      const { data: profiles } = await admin
        .from('profiles')
        .select('id, full_name')
        .in(
          'id',
          membersList.map((m) => m.user_id)
        );
      for (const profile of profiles ?? []) {
        nameByUserId.set(profile.id as string, (profile.full_name as string | null) ?? null);
      }
    } catch {
      // Non-fatal: fall back to empty names if service role lookup is unavailable.
    }
  }

  let invites: InviteRow[] = [];
  if (canManageMembers(role)) {
    const { data: inviteRows } = await supabase
      .from('invites')
      .select('id, email, role, expires_at, created_at')
      .eq('company_id', activeCompany.id)
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    invites = (inviteRows ?? []) as InviteRow[];
  }

  const limit = getPlanLimits(activeCompany.plan).seats;

  return NextResponse.json({
    members: membersList.map((m) => ({
      ...m,
      full_name: nameByUserId.get(m.user_id) ?? null,
    })),
    invites,
    seats: {
      used: membersList.length + invites.length,
      limit: Number.isFinite(limit) ? limit : null,
      plan: activeCompany.plan,
    },
  });
}
