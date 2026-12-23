-- 0017_ledger_lockdown.sql
-- Security hardening for M5 ledger automation (0015_ledger_automation.sql):
-- 1. Lock down post_auto_ud_utilization, reverse_auto_ud_utilization, and
--    record_lc_amendment to service_role only (revoke execute from public, anon, authenticated).
-- 2. Drop tenant INSERT policy on lc_amendments and revoke INSERT, UPDATE, DELETE
--    from anon and authenticated (SELECT remains via lc_amendments_sel).
-- 3. Add explicit company_id = p_company_id scoping to every SUM, max(amendment_no),
--    UPDATE, JOIN, and existing-row lookup inside all three functions; scope the
--    partial unique index on bond_utilizations by (company_id, bond_entry_id, shipment_id).
-- 4. Block anon/authenticated from setting or mutating bond_utilizations.is_auto
--    via a BEFORE INSERT OR UPDATE trigger raising SQLSTATE 42501.

-- ---------------------------------------------------------------------------
-- 1. Lock down public.lc_amendments to read-only for tenants
-- ---------------------------------------------------------------------------

drop policy if exists lc_amendments_ins on public.lc_amendments;
revoke insert, update, delete on public.lc_amendments from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Scope auto-utilisation partial unique index by company_id
-- ---------------------------------------------------------------------------

drop index if exists public.bond_utilizations_auto_shipment_ud_uidx;
create unique index if not exists bond_utilizations_auto_shipment_ud_uidx
  on public.bond_utilizations (company_id, bond_entry_id, shipment_id)
  where is_auto = true and shipment_id is not null;

-- ---------------------------------------------------------------------------
-- 3. Guard bond_utilizations.is_auto against tenant INSERT/UPDATE tampering
-- ---------------------------------------------------------------------------

create or replace function public.guard_bond_utilization_is_auto()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    auth.role()
  );
begin
  if (tg_op = 'INSERT' and new.is_auto is true)
     or (tg_op = 'UPDATE' and new.is_auto is distinct from old.is_auto) then
    -- Block only API roles; service_role and direct SQL (postgres, cron, migrations) pass.
    if coalesce(jwt_role, '') in ('authenticated', 'anon')
       or current_user in ('authenticated', 'anon') then
      raise exception 'bond_utilizations.is_auto may only be modified by service_role'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists bond_utilizations_guard_is_auto on public.bond_utilizations;
create trigger bond_utilizations_guard_is_auto
  before insert or update on public.bond_utilizations
  for each row
  execute function public.guard_bond_utilization_is_auto();

-- ---------------------------------------------------------------------------
-- 4. Recreate ledger RPCs with strict company_id filters & service_role-only grants
-- ---------------------------------------------------------------------------

create or replace function public.post_auto_ud_utilization(
  p_company_id uuid,
  p_bond_entry_id uuid,
  p_shipment_id uuid,
  p_qty_used numeric(18,3),
  p_amount_used numeric(18,2) default null,
  p_currency text default null,
  p_used_on date default current_date,
  p_note text default null,
  p_actor_id uuid default null
)
returns table (
  utilization_id uuid,
  created boolean,
  allowed_qty numeric(18,3),
  used_before numeric(18,3),
  used_after numeric(18,3),
  remaining_after numeric(18,3),
  exceeded boolean,
  over_by numeric(18,3),
  unit text,
  reference_no text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    auth.role()
  );
  v_bond public.bond_entries%rowtype;
  v_existing public.bond_utilizations%rowtype;
  v_used_before numeric(18,3);
  v_used_after numeric(18,3);
  v_remaining numeric(18,3);
  v_util_id uuid;
  v_created boolean := false;
begin
  if coalesce(v_jwt_role, '') in ('authenticated', 'anon') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_qty_used is null or p_qty_used <= 0 then
    raise exception 'qty_used must be positive' using errcode = '22023';
  end if;

  -- Lock the bond entry row to serialize concurrent balance checks & deductions.
  select *
    into v_bond
    from public.bond_entries
   where id = p_bond_entry_id
     and company_id = p_company_id
     and kind = 'ud'
   for update;

  if not found then
    return;
  end if;

  if not exists (
    select 1
      from public.shipments s
     where s.id = p_shipment_id
       and s.company_id = p_company_id
  ) then
    raise exception 'shipment not found in company' using errcode = '23503';
  end if;

  select *
    into v_existing
    from public.bond_utilizations u
   where u.company_id = p_company_id
     and u.bond_entry_id = p_bond_entry_id
     and u.shipment_id = p_shipment_id
     and u.is_auto = true
   limit 1;

  if found then
    select coalesce(sum(u.qty_used), 0)::numeric(18,3)
      into v_used_before
      from public.bond_utilizations u
     where u.company_id = p_company_id
       and u.bond_entry_id = p_bond_entry_id
       and u.id <> v_existing.id;

    if v_existing.qty_used is distinct from p_qty_used
       or v_existing.amount_used is distinct from p_amount_used
       or v_existing.currency is distinct from p_currency
       or v_existing.note is distinct from p_note then
      update public.bond_utilizations
         set qty_used = p_qty_used,
             amount_used = p_amount_used,
             currency = p_currency,
             used_on = coalesce(p_used_on, used_on),
             note = p_note
       where id = v_existing.id
         and company_id = p_company_id;
    end if;

    v_util_id := v_existing.id;
    v_created := false;
  else
    select coalesce(sum(u.qty_used), 0)::numeric(18,3)
      into v_used_before
      from public.bond_utilizations u
     where u.company_id = p_company_id
       and u.bond_entry_id = p_bond_entry_id;

    insert into public.bond_utilizations (
      company_id,
      bond_entry_id,
      shipment_id,
      qty_used,
      amount_used,
      currency,
      used_on,
      note,
      is_auto,
      created_by
    )
    values (
      p_company_id,
      p_bond_entry_id,
      p_shipment_id,
      p_qty_used,
      p_amount_used,
      p_currency,
      coalesce(p_used_on, current_date),
      p_note,
      true,
      coalesce(p_actor_id, auth.uid())
    )
    returning id into v_util_id;

    v_created := true;
  end if;

  v_used_after := (v_used_before + p_qty_used)::numeric(18,3);
  v_remaining := (v_bond.allowed_qty - v_used_after)::numeric(18,3);

  return query
  select
    v_util_id,
    v_created,
    v_bond.allowed_qty,
    v_used_before,
    v_used_after,
    v_remaining,
    (v_remaining < 0),
    greatest(0::numeric(18,3), (-v_remaining)::numeric(18,3)),
    v_bond.unit,
    v_bond.reference_no;
end;
$$;

revoke all on function public.post_auto_ud_utilization(uuid, uuid, uuid, numeric, numeric, text, date, text, uuid) from public, anon, authenticated;
grant execute on function public.post_auto_ud_utilization(uuid, uuid, uuid, numeric, numeric, text, date, text, uuid) to service_role;

create or replace function public.reverse_auto_ud_utilization(
  p_company_id uuid,
  p_shipment_id uuid
)
returns table (
  utilization_id uuid,
  bond_entry_id uuid,
  qty_used numeric(18,3),
  amount_used numeric(18,2),
  reference_no text,
  unit text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    auth.role()
  );
begin
  if coalesce(v_jwt_role, '') in ('authenticated', 'anon') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Lock parent bond entries in deterministic order before deleting auto rows.
  perform 1
    from public.bond_entries b
   where b.company_id = p_company_id
     and b.id in (
       select u.bond_entry_id
         from public.bond_utilizations u
        where u.company_id = p_company_id
          and u.shipment_id = p_shipment_id
          and u.is_auto = true
     )
   order by b.id
   for update;

  return query
  with deleted_rows as (
    delete from public.bond_utilizations u
     where u.company_id = p_company_id
       and u.shipment_id = p_shipment_id
       and u.is_auto = true
    returning u.id, u.bond_entry_id, u.qty_used, u.amount_used
  )
  select
    d.id,
    d.bond_entry_id,
    d.qty_used,
    d.amount_used,
    b.reference_no,
    b.unit
  from deleted_rows d
  join public.bond_entries b
    on b.id = d.bond_entry_id
   and b.company_id = p_company_id;
end;
$$;

revoke all on function public.reverse_auto_ud_utilization(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reverse_auto_ud_utilization(uuid, uuid) to service_role;

create or replace function public.record_lc_amendment(
  p_company_id uuid,
  p_lc_id uuid,
  p_changed_fields jsonb,
  p_source_document_id uuid default null,
  p_created_by uuid default null
)
returns public.lc_amendments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    auth.role()
  );
  v_next_no int;
  v_row public.lc_amendments%rowtype;
begin
  if coalesce(v_jwt_role, '') in ('authenticated', 'anon') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Lock parent LC row to guarantee gap-free sequential amendment_no under concurrency.
  perform 1
    from public.lcs l
   where l.id = p_lc_id
     and l.company_id = p_company_id
   for update;

  if not found then
    raise exception 'lc not found in company' using errcode = '23503';
  end if;

  if p_source_document_id is not null and not exists (
    select 1
      from public.documents d
     where d.id = p_source_document_id
       and d.company_id = p_company_id
  ) then
    raise exception 'source document not found in company' using errcode = '23503';
  end if;

  select coalesce(max(a.amendment_no), 0) + 1
    into v_next_no
    from public.lc_amendments a
   where a.company_id = p_company_id
     and a.lc_id = p_lc_id;

  insert into public.lc_amendments (
    company_id,
    lc_id,
    amendment_no,
    changed_fields,
    source_document_id,
    created_by
  )
  values (
    p_company_id,
    p_lc_id,
    v_next_no,
    coalesce(p_changed_fields, '{}'::jsonb),
    p_source_document_id,
    coalesce(p_created_by, auth.uid())
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.record_lc_amendment(uuid, uuid, jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_lc_amendment(uuid, uuid, jsonb, uuid, uuid) to service_role;
