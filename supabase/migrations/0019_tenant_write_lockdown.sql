-- 0019_tenant_write_lockdown.sql
-- Closes the database-layer gaps from the Dec 2026 security review.
--   S1  Workflow tables are written only by trusted server code (service_role);
--       cross-row references must stay inside one company.
--   S2  Only owners manage owners; a company always keeps at least one owner.
--   S3  Document storage paths are fenced to the company folder and immutable;
--       the documents bucket enforces size and type limits.
--   S4  Usage counters are server-written and incremented atomically.
--   S5  An invite can only be accepted by the invited email address.
--   P8  lc_balances counts the latest confirmed invoice once per shipment, in the LC currency.

-- ---------------------------------------------------------------------------
-- S1 / S4. Revoke tenant writes on workflow tables (reads stay RLS-scoped).
-- ---------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['shipments','documents','extractions','lcs','bond_entries',
    'bond_utilizations','discrepancies','alerts','usage_counters','plan_requests'] loop
    execute format('drop policy if exists %I on public.%I', t||'_ins', t);
    execute format('drop policy if exists %I on public.%I', t||'_upd', t);
    execute format('drop policy if exists %I on public.%I', t||'_del', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- S1. Same-company references. Arguments are (column, referenced table) pairs.
-- Applies to every writer, service_role included, as defence in depth.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_same_company()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  i int;
  col text;
  tbl text;
  ref_id uuid;
  ref_company uuid;
  row_json jsonb := to_jsonb(new);
begin
  for i in 0 .. (tg_nargs / 2) - 1 loop
    col := tg_argv[i * 2];
    tbl := tg_argv[i * 2 + 1];
    ref_id := nullif(row_json ->> col, '')::uuid;
    if ref_id is not null then
      execute format('select company_id from public.%I where id = $1', tbl)
        into ref_company using ref_id;
      if ref_company is distinct from new.company_id then
        raise exception '%.% must reference a % row of the same company', tg_table_name, col, tbl
          using errcode = '23503';
      end if;
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists shipments_same_company on public.shipments;
create trigger shipments_same_company before insert or update on public.shipments
  for each row execute function public.enforce_same_company('lc_id', 'lcs');

drop trigger if exists documents_same_company on public.documents;
create trigger documents_same_company before insert or update on public.documents
  for each row execute function public.enforce_same_company('shipment_id', 'shipments');

drop trigger if exists lcs_same_company on public.lcs;
create trigger lcs_same_company before insert or update on public.lcs
  for each row execute function public.enforce_same_company('document_id', 'documents');

drop trigger if exists extractions_same_company on public.extractions;
create trigger extractions_same_company before insert or update on public.extractions
  for each row execute function public.enforce_same_company('document_id', 'documents');

drop trigger if exists discrepancies_same_company on public.discrepancies;
create trigger discrepancies_same_company before insert or update on public.discrepancies
  for each row execute function public.enforce_same_company(
    'shipment_id', 'shipments', 'doc_a', 'documents', 'doc_b', 'documents');

drop trigger if exists bond_entries_same_company on public.bond_entries;
create trigger bond_entries_same_company before insert or update on public.bond_entries
  for each row execute function public.enforce_same_company('lc_id', 'lcs');

drop trigger if exists bond_utilizations_same_company on public.bond_utilizations;
create trigger bond_utilizations_same_company before insert or update on public.bond_utilizations
  for each row execute function public.enforce_same_company(
    'bond_entry_id', 'bond_entries', 'shipment_id', 'shipments');

drop trigger if exists alerts_same_company on public.alerts;
create trigger alerts_same_company before insert or update on public.alerts
  for each row execute function public.enforce_same_company(
    'shipment_id', 'shipments', 'lc_id', 'lcs', 'bond_entry_id', 'bond_entries');

drop trigger if exists lc_amendments_same_company on public.lc_amendments;
create trigger lc_amendments_same_company before insert or update on public.lc_amendments
  for each row execute function public.enforce_same_company(
    'lc_id', 'lcs', 'source_document_id', 'documents');

drop trigger if exists processing_jobs_same_company on public.processing_jobs;
create trigger processing_jobs_same_company before insert or update on public.processing_jobs
  for each row execute function public.enforce_same_company('document_id', 'documents');

-- ---------------------------------------------------------------------------
-- S2. Owner role protection.
-- ---------------------------------------------------------------------------
drop policy if exists mem_ins on public.memberships;
drop policy if exists mem_upd on public.memberships;
drop policy if exists mem_del on public.memberships;

create policy mem_ins on public.memberships for insert
  with check (
    has_role(company_id, array['owner']::member_role[])
    or (has_role(company_id, array['admin']::member_role[]) and role <> 'owner')
  );
create policy mem_upd on public.memberships for update
  using (has_role(company_id, array['owner']::member_role[]))
  with check (has_role(company_id, array['owner']::member_role[]));
create policy mem_del on public.memberships for delete
  using (
    has_role(company_id, array['owner']::member_role[])
    or (has_role(company_id, array['admin']::member_role[]) and role <> 'owner')
    or user_id = auth.uid()
  );

-- Admins may invite members and admins; only owners may invite owners.
drop policy if exists inv_all on public.invites;
create policy inv_sel on public.invites for select
  using (has_role(company_id, array['owner','admin']::member_role[]));
create policy inv_del on public.invites for delete
  using (has_role(company_id, array['owner','admin']::member_role[]));
create policy inv_ins on public.invites for insert
  with check (
    has_role(company_id, array['owner']::member_role[])
    or (has_role(company_id, array['admin']::member_role[]) and role <> 'owner')
  );
create policy inv_upd on public.invites for update
  using (has_role(company_id, array['owner','admin']::member_role[]))
  with check (
    has_role(company_id, array['owner']::member_role[])
    or (has_role(company_id, array['admin']::member_role[]) and role <> 'owner')
  );

create or replace function public.guard_last_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role <> 'owner' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'owner' and new.company_id = old.company_id then
    return new;
  end if;
  -- Cascades from deleting the company or the auth user are allowed.
  if tg_op = 'DELETE' and (
       not exists (select 1 from companies c where c.id = old.company_id)
       or not exists (select 1 from auth.users u where u.id = old.user_id)
     ) then
    return old;
  end if;
  -- Serialise owner changes per company so two concurrent removals cannot both pass.
  perform 1 from companies where id = old.company_id for update;
  if not exists (
    select 1 from memberships m
    where m.company_id = old.company_id
      and m.role = 'owner'
      and m.user_id <> old.user_id
  ) then
    raise exception 'a company must keep at least one owner' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists memberships_guard_last_owner on public.memberships;
create trigger memberships_guard_last_owner
  before update or delete on public.memberships
  for each row execute function public.guard_last_owner();

-- ---------------------------------------------------------------------------
-- S3. Storage path fencing and bucket limits.
-- ---------------------------------------------------------------------------
alter table public.documents drop constraint if exists documents_storage_path_company;
alter table public.documents add constraint documents_storage_path_company
  check (
    storage_path like company_id::text || '/%'
    and position('..' in storage_path) = 0
  ) not valid;

create or replace function public.guard_document_storage_path()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.storage_path is distinct from old.storage_path
     or new.company_id is distinct from old.company_id then
    raise exception 'documents.storage_path and company_id cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists documents_guard_storage_path on public.documents;
create trigger documents_guard_storage_path
  before update on public.documents
  for each row execute function public.guard_document_storage_path();

-- Tenant uploads must use the {company_id}/{document_id}/original.{ext} layout
-- (web/lib/documents/constants.ts buildOriginalStoragePath); no deeper folders.
drop policy if exists docs_write on storage.objects;
create policy docs_write on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/original\.(pdf|jpg|png|webp)$'
    and is_member((split_part(name, '/', 1))::uuid)
  );

-- 10 MB matches web/lib/documents/constants.ts; image/jpeg also covers worker page renders.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['application/pdf','image/jpeg','image/png','image/webp']
 where id = 'documents';

-- ---------------------------------------------------------------------------
-- S4. Atomic usage counter increments (service_role only).
-- Month is the UTC month, matching the readers in web/lib/usage.ts and the worker.
-- ---------------------------------------------------------------------------
create or replace function public.increment_usage(
  p_company_id uuid,
  p_field text,
  p_by integer default 1
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
begin
  if p_field not in ('docs_processed', 'shipments_created') then
    raise exception 'invalid usage field %', p_field using errcode = '22023';
  end if;
  if p_by is null or p_by < 1 then
    raise exception 'increment must be positive' using errcode = '22023';
  end if;
  insert into usage_counters as u (company_id, month, docs_processed, shipments_created)
  values (
    p_company_id,
    v_month,
    case when p_field = 'docs_processed' then p_by else 0 end,
    case when p_field = 'shipments_created' then p_by else 0 end
  )
  on conflict (company_id, month) do update
    set docs_processed = u.docs_processed + excluded.docs_processed,
        shipments_created = u.shipments_created + excluded.shipments_created;
end;
$$;

revoke all on function public.increment_usage(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.increment_usage(uuid, text, integer) to service_role;

-- ---------------------------------------------------------------------------
-- S5. Email-bound invites.
-- ---------------------------------------------------------------------------
create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  inv invites%rowtype;
  caller_email text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from invites where token = p_token and accepted_at is null and expires_at > now();
  if not found then raise exception 'invite invalid or expired'; end if;
  select email into caller_email from auth.users where id = auth.uid();
  if caller_email is null or lower(trim(caller_email)) <> lower(trim(inv.email)) then
    raise exception 'this invite was sent to a different email address' using errcode = '42501';
  end if;
  insert into memberships (company_id, user_id, role) values (inv.company_id, auth.uid(), inv.role)
    on conflict do nothing;
  update invites set accepted_at = now() where id = inv.id;
  return inv.company_id;
end $$;

-- ---------------------------------------------------------------------------
-- P8. LC balance: latest confirmed invoice per shipment, in the LC currency.
-- ---------------------------------------------------------------------------
create or replace view public.lc_balances as
with latest_invoice as (
  select distinct on (d.shipment_id)
         d.shipment_id,
         e.reviewed_json
  from documents d
  join extractions e on e.document_id = d.id and e.is_current
  where d.doc_type = 'invoice'
    and d.status = 'confirmed'
    and d.shipment_id is not null
  order by d.shipment_id, e.confirmed_at desc nulls last, e.created_at desc, d.created_at desc
),
lc_used as (
  select s.lc_id,
         sum((li.reviewed_json ->> 'total_amount')::numeric) as used
  from shipments s
  join lcs l on l.id = s.lc_id
  join latest_invoice li on li.shipment_id = s.id
  where l.currency is null
     or nullif(trim(li.reviewed_json ->> 'currency'), '') is null
     or upper(trim(li.reviewed_json ->> 'currency')) = upper(trim(l.currency))
  group by s.lc_id
)
select l.id as lc_id, l.company_id, l.lc_number, l.currency, l.amount,
       l.tol_plus, l.tol_minus,
       coalesce(u.used, 0) as used,
       l.amount - coalesce(u.used, 0) as remaining,
       l.amount * (1 + l.tol_plus / 100) - coalesce(u.used, 0) as remaining_with_tolerance
from lcs l
left join lc_used u on u.lc_id = l.id;
alter view public.lc_balances set (security_invoker = true);
