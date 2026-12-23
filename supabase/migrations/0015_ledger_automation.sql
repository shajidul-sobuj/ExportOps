-- 0015_ledger_automation.sql
-- M5: Automatic UD utilisation (atomic, idempotent, reversible on bond_utilizations)
-- and LC amendment history (lc_amendments with tenant RLS and sequential numbering).

-- ---------------------------------------------------------------------------
-- 1. Automatic UD utilisation columns & partial unique index on bond_utilizations
-- ---------------------------------------------------------------------------

alter table public.bond_utilizations
  add column if not exists is_auto boolean not null default false,
  add column if not exists amount_used numeric(18,2),
  add column if not exists currency text;

-- At most one automated utilisation row per (UD bond entry, shipment),
-- while leaving manual utilisations (is_auto = false) unconstrained.
create unique index if not exists bond_utilizations_auto_shipment_ud_uidx
  on public.bond_utilizations (bond_entry_id, shipment_id)
  where is_auto = true and shipment_id is not null;

create index if not exists idx_bond_utilizations_shipment_auto
  on public.bond_utilizations (company_id, shipment_id)
  where is_auto = true;

-- Atomically lock the UD bond_entries row, check balance, and idempotently
-- insert/update the automated shipment utilisation row. Never blocks on over-balance;
-- returns exceeded/over_by so callers can record an R28 discrepancy & notification.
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
  v_bond public.bond_entries%rowtype;
  v_existing public.bond_utilizations%rowtype;
  v_used_before numeric(18,3);
  v_used_after numeric(18,3);
  v_remaining numeric(18,3);
  v_util_id uuid;
  v_created boolean := false;
begin
  if auth.role() <> 'service_role' and not public.is_member(p_company_id) then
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
     where u.bond_entry_id = p_bond_entry_id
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
       where id = v_existing.id;
    end if;

    v_util_id := v_existing.id;
    v_created := false;
  else
    select coalesce(sum(u.qty_used), 0)::numeric(18,3)
      into v_used_before
      from public.bond_utilizations u
     where u.bond_entry_id = p_bond_entry_id;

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
      case when auth.role() = 'service_role' then coalesce(p_actor_id, auth.uid()) else auth.uid() end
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

revoke all on function public.post_auto_ud_utilization(uuid, uuid, uuid, numeric, numeric, text, date, text, uuid) from public, anon;
grant execute on function public.post_auto_ud_utilization(uuid, uuid, uuid, numeric, numeric, text, date, text, uuid) to authenticated, service_role;

-- Atomically reverse automated UD utilisation entries for a reopened/cancelled shipment.
-- Leaves manual bond_utilizations (is_auto = false) untouched.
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
begin
  if auth.role() <> 'service_role' and not public.is_member(p_company_id) then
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
  join public.bond_entries b on b.id = d.bond_entry_id;
end;
$$;

revoke all on function public.reverse_auto_ud_utilization(uuid, uuid) from public, anon;
grant execute on function public.reverse_auto_ud_utilization(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. LC Amendment History (`lc_amendments`) + RLS + atomic sequence helper
-- ---------------------------------------------------------------------------

create table if not exists public.lc_amendments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  lc_id uuid not null references public.lcs(id) on delete cascade,
  amendment_no int not null check (amendment_no >= 1),
  changed_fields jsonb not null default '{}'::jsonb,
  source_document_id uuid references public.documents(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (lc_id, amendment_no)
);

create index if not exists idx_lc_amendments_company_lc
  on public.lc_amendments (company_id, lc_id, amendment_no desc);

alter table public.lc_amendments enable row level security;

drop policy if exists lc_amendments_sel on public.lc_amendments;
create policy lc_amendments_sel on public.lc_amendments
  for select using (public.is_member(company_id));

drop policy if exists lc_amendments_ins on public.lc_amendments;
create policy lc_amendments_ins on public.lc_amendments
  for insert with check (
    public.has_role(company_id, array['owner','admin']::public.member_role[])
    and created_by = auth.uid()
  );

-- No UPDATE or DELETE policies for tenants: amendment history is append-only.

-- Atomically locks the parent LC row, computes the next sequential amendment_no,
-- and inserts the diff row (callable by authenticated company members via server routes
-- or service_role, while enforcing company ownership).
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
  v_next_no int;
  v_row public.lc_amendments%rowtype;
begin
  if auth.role() <> 'service_role' and not public.is_member(p_company_id) then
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
   where a.lc_id = p_lc_id;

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
    case when auth.role() = 'service_role' then coalesce(p_created_by, auth.uid()) else auth.uid() end
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.record_lc_amendment(uuid, uuid, jsonb, uuid, uuid) from public, anon;
grant execute on function public.record_lc_amendment(uuid, uuid, jsonb, uuid, uuid) to authenticated, service_role;
