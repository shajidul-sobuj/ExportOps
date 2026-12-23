import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { DEMO_EMAIL, DEMO_USER_ID } from '@/lib/auth/demo';
import type { AuditActor } from '@/lib/audit/query';

const DEMO_USER_2_ID = '00000000-0000-4000-8000-000000000002';
const DEMO_EMAILS: Record<string, string> = {
  [DEMO_USER_ID]: DEMO_EMAIL,
  [DEMO_USER_2_ID]: 'nusrat@samplegarments.bd',
};

const FORMER_ACTOR: AuditActor = {
  id: null,
  name: null,
  email: null,
  kind: 'former_member',
};

/**
 * Resolve actor display name and email for audit_log user_ids.
 *
 * Scope rules:
 * - Tenant scope (`companyId` is a non-null string): ONLY resolves names/emails for
 *   user_ids that currently hold a membership in `companyId`. Every other user_id is
 *   returned as a generic non-member marker with NO name and NO email so former members,
 *   platform support actors, or forged user_ids never leak PII across tenants.
 * - Platform scope (`companyId: null`): resolves all user_ids without membership filtering.
 *   Callers may pass `null` ONLY after verifying the caller is a platform super admin.
 */
export async function resolveAuditActors(params: {
  supabase: SupabaseClient;
  companyId: string | null;
  userIds: string[];
  currentUser: { id: string; email?: string | null };
  isDemoMode?: boolean;
  cache?: Map<string, AuditActor>;
}): Promise<Map<string, AuditActor>> {
  const result = params.cache ?? new Map<string, AuditActor>();
  const missing = [...new Set(params.userIds.filter((uid) => uid && !result.has(uid)))];
  if (missing.length === 0) return result;

  const isTenantScope = params.companyId !== null;
  const companyId = params.companyId?.trim() ?? '';

  if (isTenantScope && !companyId) {
    for (const uid of missing) {
      result.set(uid, { ...FORMER_ACTOR });
    }
    return result;
  }

  const filterTenantMembers = async (client: SupabaseClient): Promise<Set<string>> => {
    if (!isTenantScope) return new Set(missing);
    const { data, error } = await client
      .from('memberships')
      .select('user_id')
      .eq('company_id', companyId)
      .in('user_id', missing);
    if (error) return new Set();
    return new Set((data ?? []).map((m) => String(m.user_id)));
  };

  if (params.isDemoMode) {
    const allowedIds = await filterTenantMembers(params.supabase);
    const allowedList = missing.filter((uid) => allowedIds.has(uid));
    const { data: profiles } =
      allowedList.length > 0
        ? await params.supabase.from('profiles').select('id, full_name').in('id', allowedList)
        : { data: [] };

    const nameById = new Map<string, string | null>(
      (profiles ?? []).map((p) => [String(p.id), (p.full_name as string | null) ?? null])
    );

    for (const uid of missing) {
      if (!allowedIds.has(uid)) {
        result.set(uid, { ...FORMER_ACTOR });
        continue;
      }
      result.set(uid, {
        id: uid,
        name: nameById.get(uid) ?? null,
        email: DEMO_EMAILS[uid] ?? (uid === params.currentUser.id ? params.currentUser.email ?? null : null),
        kind: 'member',
      });
    }
    return result;
  }

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const admin = createAdminClient();
      const allowedIds = await filterTenantMembers(admin);
      const allowedList = missing.filter((uid) => allowedIds.has(uid));

      if (allowedList.length === 0) {
        for (const uid of missing) {
          result.set(uid, { ...FORMER_ACTOR });
        }
        return result;
      }

      const [{ data: profiles }, authLookups] = await Promise.all([
        admin.from('profiles').select('id, full_name').in('id', allowedList),
        Promise.all(
          allowedList.map((uid) =>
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
        if (!allowedIds.has(uid)) {
          result.set(uid, { ...FORMER_ACTOR });
          continue;
        }
        const authInfo = authById.get(uid);
        result.set(uid, {
          id: uid,
          name: nameById.get(uid) || authInfo?.metaName || null,
          email: authInfo?.email ?? (uid === params.currentUser.id ? params.currentUser.email ?? null : null),
          kind: 'member',
        });
      }
      return result;
    } catch {
      // Non-fatal fallback below when admin lookup is unavailable.
    }
  }

  const allowedIds = await filterTenantMembers(params.supabase);
  const allowedList = missing.filter((uid) => allowedIds.has(uid));
  const { data: profiles } =
    allowedList.length > 0
      ? await params.supabase.from('profiles').select('id, full_name').in('id', allowedList)
      : { data: [] };
  const nameById = new Map<string, string | null>(
    (profiles ?? []).map((p) => [String(p.id), (p.full_name as string | null) ?? null])
  );

  for (const uid of missing) {
    if (!allowedIds.has(uid)) {
      result.set(uid, { ...FORMER_ACTOR });
      continue;
    }
    result.set(uid, {
      id: uid,
      name: nameById.get(uid) ?? null,
      email: uid === params.currentUser.id ? params.currentUser.email ?? null : null,
      kind: 'member',
    });
  }

  return result;
}
