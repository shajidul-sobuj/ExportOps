-- 0013_audit_insert_guard.sql
-- Audit rows are written only by the server (service role) or SECURITY DEFINER functions.
-- Tenants keep SELECT (audit_sel) but can no longer insert, so actions, actors and
-- timestamps cannot be forged through the REST API.

drop policy if exists audit_ins on public.audit_log;

create or replace function public.audit_log_force_created_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists audit_log_force_created_at on public.audit_log;
create trigger audit_log_force_created_at
  before insert on public.audit_log
  for each row
  execute function public.audit_log_force_created_at();
