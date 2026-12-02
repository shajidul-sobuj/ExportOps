import type { SupabaseClient } from '@supabase/supabase-js';

export const STUCK_JOB_TIMEOUT_MINUTES = 10;

/**
 * Marks documents stuck in 'queued' or 'processing' for > 10 minutes as 'failed' with 'timeout'
 * (Section 15.3).
 */
export async function reapStuckDocuments(
  supabase: SupabaseClient,
  companyId?: string,
  now: Date = new Date()
): Promise<number> {
  const cutoffIso = new Date(
    now.getTime() - STUCK_JOB_TIMEOUT_MINUTES * 60_000
  ).toISOString();

  let query = supabase
    .from('documents')
    .update({ status: 'failed', error_message: 'timeout' })
    .in('status', ['queued', 'processing'])
    .lt('created_at', cutoffIso);

  if (companyId) {
    query = query.eq('company_id', companyId);
  }

  const { data } = await query.select('id');
  return Array.isArray(data) ? data.length : 0;
}
