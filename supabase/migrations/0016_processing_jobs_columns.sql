-- 0016_processing_jobs_columns.sql
-- Restrict column-level SELECT on public.processing_jobs so anon/authenticated
-- roles cannot read internal worker diagnostics (last_error, leased_by, lease_expires_at).

revoke select on public.processing_jobs from anon, authenticated;

grant select (
  id,
  company_id,
  document_id,
  status,
  attempts,
  max_attempts,
  run_after,
  created_at,
  updated_at
) on public.processing_jobs to authenticated;
