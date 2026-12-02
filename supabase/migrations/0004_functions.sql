-- create a profile when a user signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- create a company and make the caller its owner (the only way to create a company)
create or replace function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into companies (name) values (p_name) returning id into cid;
  insert into memberships (company_id, user_id, role) values (cid, auth.uid(), 'owner');
  insert into audit_log (company_id, user_id, action, entity, entity_id)
    values (cid, auth.uid(), 'company.create', 'company', cid);
  return cid;
end $$;

-- accept an invite by token
create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invites%rowtype;
begin
  select * into inv from invites where token = p_token and accepted_at is null and expires_at > now();
  if not found then raise exception 'invite invalid or expired'; end if;
  insert into memberships (company_id, user_id, role) values (inv.company_id, auth.uid(), inv.role)
    on conflict do nothing;
  update invites set accepted_at = now() where id = inv.id;
  return inv.company_id;
end $$;

-- keep shipments.updated_at fresh
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger shipments_touch before update on shipments
  for each row execute function public.touch_updated_at();

-- LC balance: confirmed invoice totals on shipments linked to the LC
create or replace view public.lc_balances as
select l.id as lc_id, l.company_id, l.lc_number, l.currency, l.amount,
       l.tol_plus, l.tol_minus,
       coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as used,
       l.amount - coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as remaining,
       l.amount * (1 + l.tol_plus/100) - coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as remaining_with_tolerance
from lcs l
left join shipments s on s.lc_id = l.id
left join documents d on d.shipment_id = s.id and d.doc_type = 'invoice' and d.status = 'confirmed'
left join extractions e on e.document_id = d.id and e.is_current
group by l.id;
alter view public.lc_balances set (security_invoker = true);

-- bond balance: allowed minus utilizations
create or replace view public.bond_balances as
select b.id as bond_entry_id, b.company_id, b.kind, b.reference_no, b.allowed_qty, b.unit, b.expiry_date,
       coalesce(sum(u.qty_used), 0) as used,
       b.allowed_qty - coalesce(sum(u.qty_used), 0) as remaining
from bond_entries b left join bond_utilizations u on u.bond_entry_id = b.id
group by b.id;
alter view public.bond_balances set (security_invoker = true);
