import { cookies } from 'next/headers';
import type { User } from '@supabase/supabase-js';
import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import {
  ACTIVE_COMPANY_COOKIE,
  hasRole,
  isAdminEmail,
  type MemberRole,
} from '@/lib/auth/roles';
import { apiError } from '@/lib/api/response';
import type { NextResponse } from 'next/server';

export interface CompanySummary {
  id: string;
  name: string;
  legal_name: string | null;
  country: string;
  plan: 'pilot' | 'starter' | 'growth' | 'enterprise';
  plan_expires_at: string | null;
  created_at: string;
  preferred_locale?: 'en' | 'bn';
  whatsapp_phone?: string | null;
  whatsapp_alerts_enabled?: boolean;
  email_digest_enabled?: boolean;
  billing_email?: string | null;
  bin_vat_number?: string | null;
}

export interface MembershipWithCompany {
  company_id: string;
  role: MemberRole;
  company: CompanySummary;
}

export interface AuthContext {
  user: User;
  memberships: MembershipWithCompany[];
  activeCompany: CompanySummary | null;
  role: MemberRole | null;
  isPlatformAdmin: boolean;
  isDemoMode?: boolean;
}

type RawMembershipRow = {
  company_id: string;
  role: MemberRole;
  companies: CompanySummary | CompanySummary[] | null;
};

export function selectActiveMembership(
  memberships: MembershipWithCompany[],
  preferredCompanyId: string | undefined
): MembershipWithCompany | null {
  if (memberships.length === 0) return null;
  if (preferredCompanyId) {
    const match = memberships.find((m) => m.company_id === preferredCompanyId);
    if (match) return match;
  }
  return memberships[0];
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const demoActive = await hasDemoSessionCookie();
  if (!demoActive && !isSupabaseServerConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: rows } = await supabase
    .from('memberships')
    .select(
      'company_id, role, companies ( id, name, legal_name, country, plan, plan_expires_at, created_at, preferred_locale, whatsapp_phone, whatsapp_alerts_enabled, email_digest_enabled, billing_email, bin_vat_number )'
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  const memberships: MembershipWithCompany[] = ((rows ?? []) as RawMembershipRow[])
    .map((row) => {
      const company = Array.isArray(row.companies) ? row.companies[0] : row.companies;
      if (!company) return null;
      return {
        company_id: row.company_id,
        role: row.role,
        company,
      };
    })
    .filter((entry): entry is MembershipWithCompany => entry !== null);

  const cookieStore = await cookies();
  const preferredCompanyId = cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;
  const active = selectActiveMembership(memberships, preferredCompanyId);

  return {
    user,
    memberships,
    activeCompany: active?.company ?? null,
    role: active?.role ?? null,
    isPlatformAdmin: !demoActive && isAdminEmail(user.email),
    isDemoMode: demoActive,
  };
}

export type RequireAuthResult =
  | { ok: true; ctx: AuthContext & { activeCompany: CompanySummary; role: MemberRole } }
  | { ok: false; response: NextResponse };

export async function requireCompanyAuth(opts?: {
  roles?: readonly MemberRole[];
}): Promise<RequireAuthResult> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: apiError(401, 'unauthenticated', 'Please sign in to continue.'),
    };
  }
  if (!ctx.activeCompany || !ctx.role) {
    return {
      ok: false,
      response: apiError(403, 'no_company', 'Create or join a company before continuing.'),
    };
  }
  if (opts?.roles && !hasRole(ctx.role, opts.roles)) {
    return {
      ok: false,
      response: apiError(403, 'forbidden', 'You do not have permission for this action.'),
    };
  }
  return {
    ok: true,
    ctx: {
      ...ctx,
      activeCompany: ctx.activeCompany,
      role: ctx.role,
    },
  };
}

export async function writeAuditLog(params: {
  companyId: string;
  userId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}): Promise<void> {
  // Audit rows are server-written only (0013 removed the tenant INSERT policy);
  // demo mode keeps its in-memory client.
  const supabase = (await hasDemoSessionCookie()) ? await createClient() : createAdminClient();
  await supabase.from('audit_log').insert({
    company_id: params.companyId,
    user_id: params.userId,
    action: params.action,
    entity: params.entity,
    entity_id: params.entityId ?? null,
    before: params.before ?? null,
    after: params.after ?? null,
  });
}

export function activeCompanyCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  };
}
