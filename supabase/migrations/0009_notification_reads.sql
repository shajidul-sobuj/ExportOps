-- 0009_notification_reads.sql
-- 1. Persists per-user read state for cross-tenant platform alerts (and any
--    user-level read/unread toggles) so seen notifications never reappear as
--    unread across reloads, tabs, or devices.
-- 2. Adds nullable document_id to public.alerts so OCR ready/failed alerts can
--    deep-link directly to /documents/<id>/review.

create table if not exists public.notification_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_key text not null,
  read_at timestamptz not null default now(),
  primary key (user_id, alert_key)
);

create index if not exists idx_notification_reads_user_read_at
  on public.notification_reads (user_id, read_at desc);

alter table public.notification_reads enable row level security;

drop policy if exists "notification_reads_select_own" on public.notification_reads;
create policy "notification_reads_select_own"
  on public.notification_reads
  for select
  using (auth.uid() = user_id);

drop policy if exists "notification_reads_insert_own" on public.notification_reads;
create policy "notification_reads_insert_own"
  on public.notification_reads
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "notification_reads_update_own" on public.notification_reads;
create policy "notification_reads_update_own"
  on public.notification_reads
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notification_reads_delete_own" on public.notification_reads;
create policy "notification_reads_delete_own"
  on public.notification_reads
  for delete
  using (auth.uid() = user_id);

alter table public.alerts
  add column if not exists document_id uuid references public.documents(id) on delete cascade;

create index if not exists idx_alerts_document_id
  on public.alerts (document_id)
  where document_id is not null;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter table public.notification_reads replica identity full;
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'notification_reads'
    ) then
      alter publication supabase_realtime add table public.notification_reads;
    end if;
  end if;
end $$;
