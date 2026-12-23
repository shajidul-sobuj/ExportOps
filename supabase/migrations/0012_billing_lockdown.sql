-- 0012_billing_lockdown.sql
-- Security hardening for billing & plan entitlements:
-- 1. Block non-service_role updates to companies.plan and companies.plan_expires_at.
-- 2. Drop tenant write policies on billing_invoices (keep SELECT only; writes go via service_role).
-- 3. Enforce uniqueness on non-null billing_invoices.gateway_tran_id and payment_reference.

create or replace function public.guard_company_billing_columns()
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
  if new.plan is distinct from old.plan
     or new.plan_expires_at is distinct from old.plan_expires_at then
    -- Block only API roles; service_role and direct SQL (postgres, cron, migrations) pass.
    if coalesce(jwt_role, '') in ('authenticated', 'anon')
       or current_user in ('authenticated', 'anon') then
      raise exception 'plan and plan_expires_at may only be modified by service_role'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists companies_guard_billing_columns on public.companies;
create trigger companies_guard_billing_columns
  before update on public.companies
  for each row
  execute function public.guard_company_billing_columns();

drop policy if exists billing_invoices_ins on public.billing_invoices;
drop policy if exists billing_invoices_upd on public.billing_invoices;
drop policy if exists billing_invoices_del on public.billing_invoices;

create unique index if not exists idx_billing_invoices_gateway_tran_id_unique
  on public.billing_invoices (gateway_tran_id)
  where gateway_tran_id is not null;

create unique index if not exists idx_billing_invoices_payment_reference_unique
  on public.billing_invoices (payment_reference)
  where payment_reference is not null and payment_method = 'sslcommerz';
