-- 0018_ledger_guards.sql
-- Tighten bond_utilizations.is_auto trigger guard (supersedes trigger function from 0017_ledger_lockdown.sql):
-- For API roles (authenticated, anon):
--   - Reject INSERT when new.is_auto is true
--   - Reject ANY UPDATE on a row where old.is_auto is true, or any UPDATE setting new.is_auto to true
--   - Reject ANY DELETE on a row where old.is_auto is true
-- service_role and direct SQL (postgres, cron, migrations) continue to pass.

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
  is_api_role boolean := coalesce(jwt_role, '') in ('authenticated', 'anon')
    or current_user in ('authenticated', 'anon');
begin
  if is_api_role then
    if tg_op = 'INSERT' and new.is_auto is true then
      raise exception 'bond_utilizations.is_auto may only be set by service_role'
        using errcode = '42501';
    elsif tg_op = 'UPDATE' and (old.is_auto is true or new.is_auto is true or new.is_auto is distinct from old.is_auto) then
      raise exception 'auto-posted bond_utilizations rows may only be modified by service_role'
        using errcode = '42501';
    elsif tg_op = 'DELETE' and old.is_auto is true then
      raise exception 'auto-posted bond_utilizations rows may only be deleted by service_role'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists bond_utilizations_guard_is_auto on public.bond_utilizations;
create trigger bond_utilizations_guard_is_auto
  before insert or update or delete on public.bond_utilizations
  for each row
  execute function public.guard_bond_utilization_is_auto();
