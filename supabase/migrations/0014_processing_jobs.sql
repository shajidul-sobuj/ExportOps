-- 0014_processing_jobs.sql
-- Durable DB-leased document-processing queue (M4).
-- Replaces volatile FastAPI BackgroundTasks + startup re-queue thread so container
-- restarts or crashes never drop in-flight extraction jobs.

create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'succeeded', 'failed', 'dead')),
  attempts int not null default 0 check (attempts >= 0),
  max_attempts int not null default 3 check (max_attempts >= 1),
  run_after timestamptz not null default now(),
  leased_by text,
  lease_expires_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one active (queued or running) job per document so enqueues are idempotent.
create unique index if not exists processing_jobs_one_active_per_doc
  on public.processing_jobs (document_id)
  where status in ('queued', 'running');

create index if not exists processing_jobs_claim_queued_idx
  on public.processing_jobs (run_after, created_at)
  where status = 'queued';

create index if not exists processing_jobs_claim_running_idx
  on public.processing_jobs (lease_expires_at)
  where status = 'running';

create index if not exists processing_jobs_company_status_idx
  on public.processing_jobs (company_id, status);

drop trigger if exists processing_jobs_touch on public.processing_jobs;
create trigger processing_jobs_touch
  before update on public.processing_jobs
  for each row execute function public.touch_updated_at();

-- RLS: tenants may inspect jobs for their own company only; all mutations are service-role only.
alter table public.processing_jobs enable row level security;

drop policy if exists processing_jobs_sel on public.processing_jobs;
create policy processing_jobs_sel on public.processing_jobs
  for select using (public.is_member(company_id));

-- Atomically claim one ready queued job or one expired running lease using FOR UPDATE SKIP LOCKED.
create or replace function public.claim_processing_job(
  p_worker text,
  p_lease_seconds int
)
returns setof public.processing_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
begin
  select id
    into v_job_id
    from public.processing_jobs
   where (status = 'queued' and run_after <= now())
      or (status = 'running' and lease_expires_at < now())
   order by run_after asc, created_at asc
   for update skip locked
   limit 1;

  if v_job_id is null then
    return;
  end if;

  return query
  update public.processing_jobs
     set status = 'running',
         attempts = attempts + 1,
         leased_by = p_worker,
         lease_expires_at = now() + make_interval(secs => greatest(1, p_lease_seconds)),
         updated_at = now()
   where id = v_job_id
  returning *;
end;
$$;

revoke all on function public.claim_processing_job(text, int) from public, anon, authenticated;
grant execute on function public.claim_processing_job(text, int) to service_role;
