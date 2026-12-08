-- 0006_business_ready.sql
-- Extends doc_type for Bill of Lading & Utilization Declaration (UD) AI extraction,
-- adds company alert/localization/billing preferences, and adds tenant-isolated billing_invoices.

alter type doc_type add value if not exists 'bill_of_lading';
alter type doc_type add value if not exists 'utilization_declaration';

alter table companies
  add column if not exists preferred_locale text not null default 'en'
    check (preferred_locale in ('en', 'bn')),
  add column if not exists whatsapp_phone text,
  add column if not exists whatsapp_alerts_enabled boolean not null default false,
  add column if not exists email_digest_enabled boolean not null default true,
  add column if not exists billing_email text,
  add column if not exists bin_vat_number text;

create table if not exists billing_invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  invoice_number text not null unique,
  plan text not null check (plan in ('starter', 'growth', 'enterprise')),
  currency text not null default 'BDT' check (currency in ('BDT', 'USD')),
  amount numeric(18,2) not null,
  payment_method text not null default 'bank_transfer'
    check (payment_method in ('bank_transfer', 'bkash', 'sslcommerz')),
  payment_reference text,
  gateway_tran_id text,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'cancelled')),
  notes text,
  requested_by uuid references auth.users(id),
  issued_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists idx_billing_invoices_company
  on billing_invoices(company_id, issued_at desc);

alter table billing_invoices enable row level security;

create policy billing_invoices_sel on billing_invoices
  for select using (is_member(company_id));

create policy billing_invoices_ins on billing_invoices
  for insert with check (has_role(company_id, array['owner','admin']::member_role[]));

create policy billing_invoices_upd on billing_invoices
  for update using (has_role(company_id, array['owner','admin']::member_role[]))
  with check (has_role(company_id, array['owner','admin']::member_role[]));

create policy billing_invoices_del on billing_invoices
  for delete using (has_role(company_id, array['owner']::member_role[]));
