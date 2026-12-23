import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { DEMO_EMAIL, DEMO_USER_ID } from '@/lib/auth/demo';
import type { AuditActor } from '@/lib/audit/query';

const DEMO_USER_2_ID = '00000000-0000-4000-8000-000000000002';
const DEMO_EMAILS: Record<string, string> = {
  [DEMO_USER_ID]: DEMO_EMAIL,
  [DEMO_USER_2_ID]: 'nusrat@samplegarments.bd',
};

/**
 * Resolve actor display name and email for audit_log user_ids belonging to the active company.
 * Reuses the same profile + auth lookup strategy as /admin and /api/members, while staying
 * safe in Demo Mode and when SUPABASE_SERVICE_ROLE_KEY is unavailable.
 */
export async function resolveAuditActors(params: {
  supabase: SupabaseClient;
  userIds: string[];
  currentUser: { id: string; email?: string | null };
  isDemoMode?: boolean;
  cache?: Map<string, AuditActor>;
}): Promise<Map<string, AuditActor>> {
  const result = params.cache ?? new Map<string, AuditActor>();
  const missing = [...new Set(params.userIds.filter((uid) => uid && !result.has(uid)))];
  if (missing.length === 0) return result;

  if (params.isDemoMode) {
    const { data: profiles } = await params.supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', missing);

    const nameById = new Map<string, string | null>(
      (profiles ?? []).map((p) => [String(p.id), (p.full_name as string | null) ?? null])
    );

    for (const uid of missing) {
      result.set(uid, {
        id: uid,
        name: nameById.get(uid) ?? null,
        email: DEMO_EMAILS[uid] ?? (uid === params.currentUser.id ? params.currentUser.email ?? null : null),
      });
    }
    return result;
  }

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const admin = createAdminClient();
      const [{ data: profiles }, authLookups] = await Promise.all([
        admin.from('profiles').select('id, full_name').in('id', missing),
        Promise.all(
          missing.map((uid) =>
            admin.auth.admin
              .getUserById(uid)
              .then((res) => ({
                uid,
                email: res.data?.user?.email ?? null,
                metaName:
                  typeof res.data?.user?.user_metadata?.full_name === 'string'
                    ? res.data.user.user_metadata.full_name
                    : null,
              }))
              .catch(() => ({ uid, email: null, metaName: null }))
          )
        ),
      ]);

      const nameById = new Map<string, string | null>(
        (profiles ?? []).map((p) => [String(p.id), (p.full_name as string | null) ?? null])
      );
      const authById = new Map(authLookups.map((item) => [item.uid, item]));

      for (const uid of missing) {
        const authInfo = authById.get(uid);
        result.set(uid, {
          id: uid,
          name: nameById.get(uid) || authInfo?.metaName || null,
          email: authInfo?.email ?? (uid === params.currentUser.id ? params.currentUser.email ?? null : null),
        });
      }
      return result;
    } catch {
      // Non-fatal fallback below when admin lookup is unavailable.
    }
  }

  const { data: profiles } = await params.supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', missing);
  const nameById = new Map<string, string | null>(
    (profiles ?? []).map((p) => [String(p.id), (p.full_name as string | null) ?? null])
  );

  for (const uid of missing) {
    result.set(uid, {
      id: uid,
      name: nameById.get(uid) ?? null,
      email: uid === params.currentUser.id ? params.currentUser.email ?? null : null,
    });
  }

  return result;
}
