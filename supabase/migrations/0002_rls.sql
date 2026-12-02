create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m where m.company_id = cid and m.user_id = auth.uid())
$$;

create or replace function public.has_role(cid uuid, roles member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m
                 where m.company_id = cid and m.user_id = auth.uid() and m.role = any(roles))
$$;

do $$ declare t text; begin
  foreach t in array array['shipments','documents','extractions','lcs','bond_entries',
    'bond_utilizations','discrepancies','alerts','usage_counters','plan_requests'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select using (is_member(company_id))', t||'_sel', t);
    execute format('create policy %I on %I for insert with check (is_member(company_id))', t||'_ins', t);
    execute format('create policy %I on %I for update using (is_member(company_id)) with check (is_member(company_id))', t||'_upd', t);
    execute format('create policy %I on %I for delete using (has_role(company_id, array[''owner'',''admin'']::member_role[]))', t||'_del', t);
  end loop;
end $$;

-- audit_log: members can read and insert, nobody can update or delete
alter table audit_log enable row level security;
create policy audit_sel on audit_log for select using (is_member(company_id));
create policy audit_ins on audit_log for insert with check (is_member(company_id));

alter table companies enable row level security;
create policy companies_sel on companies for select using (is_member(id));
create policy companies_upd on companies for update
  using (has_role(id, array['owner','admin']::member_role[]));
-- companies are created only through the create_company() function below

alter table memberships enable row level security;
create policy mem_sel on memberships for select using (user_id = auth.uid() or is_member(company_id));
create policy mem_ins on memberships for insert with check (has_role(company_id, array['owner','admin']::member_role[]));
create policy mem_upd on memberships for update using (has_role(company_id, array['owner']::member_role[]));
create policy mem_del on memberships for delete
  using (has_role(company_id, array['owner','admin']::member_role[]) or user_id = auth.uid());

alter table invites enable row level security;
create policy inv_all on invites for all
  using (has_role(company_id, array['owner','admin']::member_role[]))
  with check (has_role(company_id, array['owner','admin']::member_role[]));

alter table profiles enable row level security;
create policy prof_sel on profiles for select using (id = auth.uid());
create policy prof_upd on profiles for update using (id = auth.uid());
