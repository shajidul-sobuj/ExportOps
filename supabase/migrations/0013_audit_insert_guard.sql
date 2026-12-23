-- 0013_audit_insert_guard.sql
-- Prevent authenticated tenant members from forging audit_log.user_id for another user.

drop policy if exists audit_ins on public.audit_log;
create policy audit_ins on public.audit_log
  for insert
  with check (is_member(company_id) and user_id = auth.uid() and action not ilike 'admin.%');
