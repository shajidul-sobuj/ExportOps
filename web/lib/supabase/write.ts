import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { createAdminClient } from '@/lib/supabase/admin';
import type { createClient } from '@/lib/supabase/server';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Client for writes to workflow tables (shipments, documents, extractions, lcs,
 * discrepancies, bonds, alerts, usage_counters, plan_requests).
 *
 * Migration 0019 revokes tenant INSERT/UPDATE/DELETE on those tables, so writes
 * must come from trusted server code. Callers MUST have already checked company
 * membership/role and MUST scope every write with `.eq('company_id', ...)`,
 * because the service role bypasses RLS.
 *
 * Demo mode keeps the in-memory session client so its overlay stays consistent.
 */
export async function createWriteClient(sessionClient: SessionClient): Promise<SessionClient> {
  if (await hasDemoSessionCookie()) return sessionClient;
  return createAdminClient() as unknown as SessionClient;
}
