-- 0008_integrity_and_reaper.sql
-- 1. Adds `documents.queued_at` so `reapStuckDocuments` checks how long a document
--    has been queued/processing rather than its original `created_at` (which
--    previously killed retried documents older than 10 minutes immediately).
-- 2. Updates nullable `auth.users(id)` foreign keys to `ON DELETE SET NULL` so
--    Super Admin user deletion succeeds cleanly without FK violations or orphans.

alter table public.documents
  add column if not exists queued_at timestamptz;

update public.documents
  set queued_at = created_at
  where queued_at is null;

create index if not exists idx_documents_stuck_queued
  on public.documents (status, queued_at)
  where status in ('queued', 'processing');

do $$
declare
  fk record;
  target_cols text[][] := array[
    array['invites', 'invited_by'],
    array['shipments', 'created_by'],
    array['documents', 'uploaded_by'],
    array['extractions', 'confirmed_by'],
    array['discrepancies', 'resolved_by'],
    array['bond_utilizations', 'created_by'],
    array['audit_log', 'user_id'],
    array['plan_requests', 'requested_by'],
    array['billing_invoices', 'requested_by']
  ];
  pair text[];
begin
  foreach pair slice 1 in array target_cols loop
    for fk in
      select c.conname
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid
       and a.attnum = any(c.conkey)
      where c.contype = 'f'
        and c.conrelid = format('public.%I', pair[1])::regclass
        and a.attname = pair[2]
        and c.confrelid = 'auth.users'::regclass
    loop
      execute format(
        'alter table public.%I drop constraint %I',
        pair[1],
        fk.conname
      );
      execute format(
        'alter table public.%I add constraint %I foreign key (%I) references auth.users(id) on delete set null',
        pair[1],
        fk.conname,
        pair[2]
      );
    end loop;
  end loop;
end $$;
