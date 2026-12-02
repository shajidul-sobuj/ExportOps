create extension if not exists pgcrypto;

create type member_role as enum ('owner','admin','member');
create type doc_type as enum ('invoice','packing_list','letter_of_credit','other');
create type doc_status as enum ('uploaded','queued','processing','needs_review','confirmed','failed');
create type severity as enum ('error','warning','info');
create type shipment_status as enum ('draft','in_progress','ready_to_ship','shipped','closed');
create type finding_status as enum ('open','acknowledged','resolved');

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  country text not null default 'BD',
  plan text not null default 'pilot' check (plan in ('pilot','starter','growth','enterprise')),
  plan_expires_at timestamptz default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  locale text not null default 'en',
  created_at timestamptz not null default now()
);

create table memberships (
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  email text not null,
  role member_role not null default 'member',
  token text not null unique default encode(gen_random_bytes(24),'hex'),
  invited_by uuid references auth.users(id),
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- LC is created before shipments; its document FK is added after documents exist.
create table lcs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  document_id uuid,
  lc_number text not null,
  issue_date date, expiry_date date, latest_shipment_date date,
  presentation_days int,
  applicant_name text, beneficiary_name text,
  issuing_bank text, advising_bank text,
  currency text, amount numeric(18,2),
  tol_plus numeric(5,2) not null default 0,
  tol_minus numeric(5,2) not null default 0,
  partial_allowed boolean, transhipment_allowed boolean,
  incoterm text, port_of_loading text, port_of_discharge text,
  required_documents jsonb not null default '[]',
  status text not null default 'open' check (status in ('open','closed','expired')),
  created_at timestamptz not null default now(),
  unique (company_id, lc_number)
);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  reference text not null,
  buyer_name text,
  po_numbers text[] not null default '{}',
  lc_id uuid references lcs(id) on delete set null,
  status shipment_status not null default 'draft',
  port_of_loading text, port_of_discharge text,
  planned_ship_date date,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, reference)
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  shipment_id uuid references shipments(id) on delete cascade,
  doc_type doc_type not null,
  status doc_status not null default 'uploaded',
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null,
  page_count int,
  error_message text,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table lcs add constraint lcs_document_fk
  foreign key (document_id) references documents(id) on delete set null;

create table extractions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null default 1,
  is_current boolean not null default true,
  pipeline text not null,            -- P1|P2|P3
  model text not null,
  ocr_engine text,
  raw_json jsonb,                    -- exactly what the model returned
  reviewed_json jsonb,               -- human-confirmed version
  ocr_pages jsonb,                   -- [{text, words:[{text,left,top,width,height}], width, height}]
  field_boxes jsonb,                 -- {field_path: {page, x, y, w, h, score}} normalised 0..1
  warnings text[] not null default '{}',
  latency_ms int, tokens_in int, tokens_out int,
  cost_usd numeric(10,6),
  created_at timestamptz not null default now(),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz
);

create table discrepancies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  shipment_id uuid not null references shipments(id) on delete cascade,
  rule_id text not null,             -- R01..R22
  severity severity not null,
  title text not null,
  detail text,
  doc_a uuid references documents(id) on delete set null,
  field_a text, value_a text,
  doc_b uuid references documents(id) on delete set null,
  field_b text, value_b text,
  fingerprint text not null,         -- rule_id + doc ids + values; used to avoid duplicates
  status finding_status not null default 'open',
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shipment_id, fingerprint)
);

create table bond_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  kind text not null check (kind in ('ud','back_to_back_lc','bond_licence')),
  reference_no text not null,
  issuer text,
  material_description text,
  allowed_qty numeric(18,3) not null,
  unit text not null default 'KG',
  issue_date date, expiry_date date,
  lc_id uuid references lcs(id) on delete set null,
  notes text,
  status text not null default 'open' check (status in ('open','closed','expired')),
  created_at timestamptz not null default now(),
  unique (company_id, kind, reference_no)
);

create table bond_utilizations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  bond_entry_id uuid not null references bond_entries(id) on delete cascade,
  shipment_id uuid references shipments(id) on delete set null,
  qty_used numeric(18,3) not null check (qty_used >= 0),
  used_on date not null default current_date,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  kind text not null,                -- lc_expiry|latest_shipment|bond_expiry|bond_low|doc_missing|errors_open
  severity severity not null default 'warning',
  shipment_id uuid references shipments(id) on delete cascade,
  lc_id uuid references lcs(id) on delete cascade,
  bond_entry_id uuid references bond_entries(id) on delete cascade,
  due_date date,
  message text not null,
  dedupe_key text not null,
  email_sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, dedupe_key)
);

create table audit_log (
  id bigserial primary key,
  company_id uuid references companies(id) on delete cascade,
  user_id uuid references auth.users(id),
  action text not null,              -- e.g. document.confirm, discrepancy.resolve, member.invite
  entity text not null,
  entity_id uuid,
  before jsonb, after jsonb,
  created_at timestamptz not null default now()
);

create table usage_counters (
  company_id uuid not null references companies(id) on delete cascade,
  month date not null,               -- first day of month
  docs_processed int not null default 0,
  shipments_created int not null default 0,
  primary key (company_id, month)
);

create table plan_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  requested_plan text not null,
  requested_by uuid references auth.users(id),
  message text,
  status text not null default 'new' check (status in ('new','contacted','done','declined')),
  created_at timestamptz not null default now()
);

create index on shipments (company_id, status);
create index on documents (company_id, shipment_id);
create index on documents (status) where status in ('queued','processing');
create index on extractions (document_id, is_current);
create index on discrepancies (company_id, status, severity);
create index on alerts (company_id, read_at);
create index on bond_utilizations (bond_entry_id);
