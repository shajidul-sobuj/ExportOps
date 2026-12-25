-- 0021_order_to_payment.sql
-- Order-to-payment build: LC document checklist, stored verdicts, bank submissions and payments,
-- and orders that generate the invoice and packing list. Members read; only server code writes.

alter table public.lcs add column if not exists additional_conditions jsonb not null default '[]'; -- LC 47A
-- Set by an owner or admin: this shipment is sold without an LC.
alter table public.shipments add column if not exists open_account boolean not null default false;
alter table public.shipments add constraint shipments_open_account_has_no_lc check (not (open_account and lc_id is not null));
alter table public.discrepancies add column if not exists ack_reason text;

-- Reasons given before this column existed live in the audit log.
update public.discrepancies d
   set ack_reason = a.note
  from (select distinct on (entity_id) entity_id, after ->> 'note' as note
          from public.audit_log where action = 'discrepancy.acknowledged'
         order by entity_id, created_at desc) a
 where a.entity_id = d.id and d.status = 'acknowledged' and d.ack_reason is null;

-- ---------------------------------------------------------------------------
-- 1. LC document checklist (46A documents, 47A conditions)
-- ---------------------------------------------------------------------------
create table public.shipment_requirements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  kind text not null check (kind in ('document','condition')),
  label text not null check (length(trim(label)) > 0),
  stage text not null default 'bank' check (stage in ('ship','bank')),
  source text not null default 'lc' check (source in ('lc','manual')),
  doc_type public.doc_type,
  originals int,
  copies int,
  document_id uuid references public.documents(id) on delete set null,
  done_by uuid references auth.users(id) on delete set null,
  done_at timestamptz,
  waived_reason text check (waived_reason is null or length(trim(waived_reason)) >= 3),
  waived_by uuid references auth.users(id) on delete set null,
  due_date date,
  created_at timestamptz not null default now(),
  unique (shipment_id, kind, label)
);

-- ---------------------------------------------------------------------------
-- 2. Every verdict that changed anything is kept
-- ---------------------------------------------------------------------------
create table public.lc_verdicts (
  id bigserial primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  stage text not null check (stage in ('ship','bank')),
  result text not null check (result in ('pass','fail','needs_person','cannot_tell')),
  reasons jsonb not null default '[]',
  present_by date,
  inputs_hash text not null,
  created_at timestamptz not null default now()
);
create index idx_lc_verdicts_latest on public.lc_verdicts (shipment_id, stage, id desc);

-- ---------------------------------------------------------------------------
-- 3. Submission-to-payment tracker (one presentation per shipment)
-- The shipment and submission references are deferred, not RESTRICT: a shipment with a submission
-- still cannot be deleted, but deleting the whole company can cascade through both.
-- ---------------------------------------------------------------------------
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  shipment_id uuid not null unique references public.shipments(id) deferrable initially deferred,
  status text not null default 'preparing' check (status in
    ('preparing','sent_to_bank','discrepancy','accepted','part_paid','paid')),
  exp_number text,
  bank_name text,
  bank_reference text,
  currency text not null check (length(currency) = 3),
  invoice_amount numeric(18,2) not null check (invoice_amount > 0),
  present_by date,
  sent_on date,
  discrepancy_reason text,
  accepted_on date,
  payment_due date,
  override_reason text, -- set when tracked or sent without a bank-gate pass
  override_basis text,  -- the check result that reason was given for
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_submissions_company_status on public.submissions (company_id, status);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) deferrable initially deferred,
  received_on date not null,
  amount numeric(18,2) not null check (amount > 0),
  bank_charges numeric(18,2) not null default 0 check (bank_charges >= 0),
  note text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_payments_submission on public.payments (submission_id);

create or replace function public.guard_submission_status()
returns trigger language plpgsql set search_path = public as $$
declare received numeric;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    if new.status <> 'preparing' then
      raise exception 'a submission starts as preparing' using errcode = '23514';
    end if;
    return new;
  end if;
  if exists (select 1 from payments p where p.submission_id = new.id)
     and (new.invoice_amount, new.currency) is distinct from (old.invoice_amount, old.currency) then
    raise exception 'amount and currency are fixed once a payment is recorded' using errcode = '23514';
  end if;
  if new.status = old.status then return new; end if;
  if (old.status, new.status) not in (
       ('preparing','sent_to_bank'), ('sent_to_bank','discrepancy'), ('sent_to_bank','accepted'),
       ('discrepancy','accepted'), ('accepted','part_paid'), ('accepted','paid'), ('part_paid','paid')) then
    raise exception 'cannot move a submission from % to %', old.status, new.status using errcode = '23514';
  end if;
  if new.status = 'sent_to_bank' and (new.sent_on is null or nullif(trim(new.bank_reference), '') is null) then
    raise exception 'sent_to_bank needs a date and bank reference' using errcode = '23514';
  elsif new.status = 'discrepancy' and nullif(trim(new.discrepancy_reason), '') is null then
    raise exception 'discrepancy needs the reason given by the bank' using errcode = '23514';
  elsif new.status = 'accepted' and (new.accepted_on is null or new.payment_due is null) then
    raise exception 'accepted needs a date and a payment due date' using errcode = '23514';
  elsif new.status in ('part_paid','paid') then
    select coalesce(sum(amount + bank_charges), 0) into received from payments where submission_id = new.id;
    if received = 0 or (new.status = 'paid') <> (received >= new.invoice_amount) then
      raise exception 'status % does not match receipts', new.status using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger submissions_guard_status before insert or update on public.submissions
  for each row execute function public.guard_submission_status();

-- Records one receipt and moves the status with it, under a row lock.
create or replace function public.record_payment(
  p_company_id uuid, p_submission_id uuid, p_received_on date, p_amount numeric,
  p_bank_charges numeric, p_note text, p_user_id uuid
) returns public.submissions
language plpgsql security definer set search_path = public as $$
declare s submissions%rowtype; settled numeric;
begin
  select * into s from submissions where id = p_submission_id and company_id = p_company_id for update;
  if not found then raise exception 'submission not found' using errcode = 'P0002'; end if;
  if s.status not in ('accepted','part_paid') then
    raise exception 'payments can only be recorded after the bank accepts' using errcode = '23514';
  end if;
  select coalesce(sum(amount + bank_charges), 0) into settled from payments where submission_id = s.id;
  settled := settled + p_amount + coalesce(p_bank_charges, 0);
  if settled > s.invoice_amount then
    raise exception 'receipts and charges exceed the invoice amount' using errcode = '23514';
  end if;
  insert into payments (company_id, submission_id, received_on, amount, bank_charges, note, recorded_by)
  values (p_company_id, s.id, p_received_on, p_amount, coalesce(p_bank_charges, 0), p_note, p_user_id);
  update submissions set status = case when settled >= invoice_amount then 'paid' else 'part_paid' end
   where id = s.id returning * into s;
  return s;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Orders, and the invoice / packing list versions issued from them
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  shipment_id uuid references public.shipments(id) on delete set null,
  lc_id uuid references public.lcs(id) on delete set null,
  po_number text not null,
  buyer_name text not null,
  buyer_address text,
  goods_description text not null,
  currency text not null default 'USD' check (length(currency) = 3),
  unit_of_measure text not null default 'PCS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, po_number)
);

create table public.order_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  position int not null default 0,
  style_number text not null,
  color text,
  size text,
  hs_code text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,4) not null check (unit_price >= 0),
  pcs_per_carton integer check (pcs_per_carton > 0),
  net_kg_per_carton numeric(8,3) check (net_kg_per_carton >= 0),
  gross_kg_per_carton numeric(8,3) check (gross_kg_per_carton >= 0)
);
create index idx_order_lines_order on public.order_lines (order_id, position);

create table public.issued_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  order_id uuid not null references public.orders(id) deferrable initially deferred,
  shipment_id uuid references public.shipments(id) on delete set null,
  document_id uuid references public.documents(id) on delete set null,
  kind text not null check (kind in ('invoice','packing_list')),
  number text not null,
  version int not null check (version >= 1),
  issued_on date not null,
  frozen_values jsonb not null,
  issued_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (order_id, kind, version)
);

-- An issued version never changes; only its links may be cleared by a delete elsewhere.
create or replace function public.guard_issued_document()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.company_id, new.order_id, new.kind, new.number, new.version, new.issued_on, new.frozen_values)
     is distinct from
     (old.company_id, old.order_id, old.kind, old.number, old.version, old.issued_on, old.frozen_values) then
    raise exception 'issued documents cannot be changed; issue a new version' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger issued_documents_guard before update on public.issued_documents
  for each row execute function public.guard_issued_document();

-- The checks read the extraction, so it must stay equal to the frozen version, and the document must
-- stay confirmed. issue_order_documents() inserts these rows before the issued_documents row exists.
create or replace function public.guard_issued_source()
returns trigger language plpgsql security definer set search_path = public as $$
declare doc uuid := case tg_table_name when 'documents' then new.id else (to_jsonb(new) ->> 'document_id')::uuid end;
begin
  if exists (select 1 from issued_documents i where i.document_id = doc) then
    raise exception 'issued documents cannot be changed; issue a new version' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger extractions_guard_issued before insert or update of document_id, raw_json, reviewed_json, is_current
  on public.extractions for each row execute function public.guard_issued_source();
create trigger documents_guard_issued before update of status, doc_type
  on public.documents for each row
  when (old.status is distinct from new.status or old.doc_type is distinct from new.doc_type)
  execute function public.guard_issued_source();

-- Create or update an order together with its lines.
create or replace function public.save_order(
  p_company_id uuid, p_order_id uuid, p_order jsonb, p_lines jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare oid uuid := p_order_id;
begin
  if oid is null then
    insert into orders (company_id, shipment_id, lc_id, po_number, buyer_name, buyer_address,
                        goods_description, currency, unit_of_measure)
    select p_company_id, r.shipment_id, r.lc_id, r.po_number, r.buyer_name, r.buyer_address,
           r.goods_description, r.currency, r.unit_of_measure
      from jsonb_populate_record(null::orders, p_order) r
    returning id into oid;
  else
    update orders o
       set shipment_id = r.shipment_id, lc_id = r.lc_id, po_number = r.po_number, buyer_name = r.buyer_name,
           buyer_address = r.buyer_address, goods_description = r.goods_description, currency = r.currency,
           unit_of_measure = r.unit_of_measure, updated_at = now()
      from jsonb_populate_record(null::orders, p_order) r
     where o.id = oid and o.company_id = p_company_id;
    if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
    delete from order_lines where order_id = oid;
  end if;
  insert into order_lines (company_id, order_id, position, style_number, color, size, hs_code, quantity,
                           unit_price, pcs_per_carton, net_kg_per_carton, gross_kg_per_carton)
  select p_company_id, oid, l.position, l.style_number, l.color, l.size, l.hs_code, l.quantity,
         l.unit_price, l.pcs_per_carton, l.net_kg_per_carton, l.gross_kg_per_carton
    from jsonb_populate_recordset(null::order_lines, p_lines) l;
  return oid;
end $$;

-- Freeze one invoice + packing list pair and hand the same values to the checks as confirmed
-- documents, with no OCR step in between.
create or replace function public.issue_order_documents(
  p_company_id uuid, p_order_id uuid, p_user_id uuid, p_number text, p_issued_on date,
  p_invoice jsonb, p_packing_list jsonb
) returns setof public.issued_documents
language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; k text; vals jsonb; doc uuid; v int;
begin
  select * into o from orders where id = p_order_id and company_id = p_company_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.shipment_id is null then
    raise exception 'link the order to a shipment first' using errcode = '23514';
  end if;
  select coalesce(max(version), 0) + 1 into v from issued_documents where order_id = o.id;
  foreach k in array array['invoice','packing_list'] loop
    vals := case k when 'invoice' then p_invoice else p_packing_list end;
    doc := gen_random_uuid();
    insert into documents (id, company_id, shipment_id, doc_type, status, storage_path, original_filename,
                           mime_type, size_bytes, page_count, uploaded_by, processed_at)
    values (doc, p_company_id, o.shipment_id, k::doc_type, 'confirmed',
            p_company_id::text || '/' || doc::text || '/original.pdf',
            p_number || ' ' || k || ' v' || v || '.pdf', 'application/pdf', 0, 0, p_user_id, now());
    insert into extractions (company_id, document_id, pipeline, model, raw_json, reviewed_json,
                             confirmed_by, confirmed_at)
    values (p_company_id, doc, 'generated', 'none', vals, vals, p_user_id, now());
    return query
      insert into issued_documents (company_id, order_id, shipment_id, document_id, kind, number, version,
                                    issued_on, frozen_values, issued_by)
      values (p_company_id, o.id, o.shipment_id, doc, k, p_number, v, p_issued_on, vals, p_user_id)
      returning *;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Same-company references (0019) and access
-- ---------------------------------------------------------------------------
create trigger shipment_requirements_same_company before insert or update on public.shipment_requirements
  for each row execute function public.enforce_same_company('shipment_id','shipments','document_id','documents');
create trigger lc_verdicts_same_company before insert or update on public.lc_verdicts
  for each row execute function public.enforce_same_company('shipment_id','shipments');
create trigger submissions_same_company before insert or update on public.submissions
  for each row execute function public.enforce_same_company('shipment_id','shipments');
create trigger payments_same_company before insert or update on public.payments
  for each row execute function public.enforce_same_company('submission_id','submissions');
create trigger orders_same_company before insert or update on public.orders
  for each row execute function public.enforce_same_company('shipment_id','shipments','lc_id','lcs');
create trigger order_lines_same_company before insert or update on public.order_lines
  for each row execute function public.enforce_same_company('order_id','orders');
create trigger issued_documents_same_company before insert or update on public.issued_documents
  for each row execute function public.enforce_same_company(
    'order_id','orders','shipment_id','shipments','document_id','documents');

do $$ declare t text; begin
  foreach t in array array['shipment_requirements','lc_verdicts','submissions','payments','orders',
    'order_lines','issued_documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (is_member(company_id))', t||'_read', t);
  end loop;
end $$;

revoke all on function public.record_payment(uuid,uuid,date,numeric,numeric,text,uuid) from public, anon, authenticated;
revoke all on function public.save_order(uuid,uuid,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.issue_order_documents(uuid,uuid,uuid,text,date,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.record_payment(uuid,uuid,date,numeric,numeric,text,uuid) to service_role;
grant execute on function public.save_order(uuid,uuid,jsonb,jsonb) to service_role;
grant execute on function public.issue_order_documents(uuid,uuid,uuid,text,date,jsonb,jsonb) to service_role;
