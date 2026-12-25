-- ExportOps RLS Cross-Company Isolation Test Suite (Section 4.2 & Day 1)
-- Run against a Supabase / Postgres database with migrations 0001-0004 applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--
-- Runs inside a transaction and rolls back at the end so it leaves no test data behind.

begin;

-- True when a statement run as the current role is refused (42501) or touches no rows.
create function pg_temp.blocked(q text) returns boolean language plpgsql as $f$
declare n int;
begin
  execute q;
  get diagnostics n = row_count;
  return n = 0;
exception when insufficient_privilege then
  return true;
end $f$;

-- Deterministic UUIDs for test fixtures
-- User A (owner of Company A), User A Member (member of Company A), User B (owner of Company B)
do $$
declare
  user_a uuid := '11111111-1111-1111-1111-111111111111';
  user_a_member uuid := '11111111-1111-1111-1111-111111111112';
  user_b uuid := '22222222-2222-2222-2222-222222222222';
  user_a_admin uuid := '11111111-1111-1111-1111-111111111113';
  user_a_owner2 uuid := '11111111-1111-1111-1111-111111111114';
  doc_a2 uuid := 'aaaa0003-0000-0000-0000-000000000004';
  invite_a uuid := 'aaaa0009-0000-0000-0000-000000000009';
  used_amt numeric;
  raised boolean;
  inv_token text;
  sub_a uuid;
  order_a uuid;
  t text;
  sub_row public.submissions%rowtype;
  comp_a uuid;
  comp_b uuid;
  lc_a uuid := 'aaaa0001-0000-0000-0000-000000000001';
  lc_b uuid := 'bbbb0001-0000-0000-0000-000000000001';
  ship_a uuid := 'aaaa0002-0000-0000-0000-000000000002';
  ship_b uuid := 'bbbb0002-0000-0000-0000-000000000002';
  doc_a uuid := 'aaaa0003-0000-0000-0000-000000000003';
  doc_b uuid := 'bbbb0003-0000-0000-0000-000000000003';
  ext_b uuid := 'bbbb0004-0000-0000-0000-000000000004';
  disc_b uuid := 'bbbb0005-0000-0000-0000-000000000005';
  bond_a uuid := 'aaaa0006-0000-0000-0000-000000000006';
  bond_b uuid := 'bbbb0006-0000-0000-0000-000000000006';
  util_a_manual uuid := 'aaaa0007-0000-0000-0000-000000000007';
  util_b uuid := 'bbbb0007-0000-0000-0000-000000000007';
  alert_b uuid := 'bbbb0008-0000-0000-0000-000000000008';
  invite_b uuid := 'bbbb0009-0000-0000-0000-000000000009';
  plan_req_b uuid := 'bbbb0010-0000-0000-0000-000000000010';
  inv_a uuid := 'aaaa0011-0000-0000-0000-000000000011';
  inv_b uuid := 'bbbb0011-0000-0000-0000-000000000011';
  job_a uuid := 'aaaa0012-0000-0000-0000-000000000012';
  job_b uuid := 'bbbb0012-0000-0000-0000-000000000012';
  amend_a uuid := 'aaaa0013-0000-0000-0000-000000000013';
  amend_b uuid := 'bbbb0013-0000-0000-0000-000000000013';
  claimed_job public.processing_jobs%rowtype;
  auto_util_row record;
  auto_util_row2 record;
  amend_row public.lc_amendments%rowtype;
  cnt int;
  affected int;
  insert_blocked boolean;
  update_blocked boolean;
  delete_blocked boolean;
  unique_blocked boolean;
begin
  -- -------------------------------------------------------------------------
  -- 1. Seed two auth.users + one member user (as superuser / postgres)
  -- -------------------------------------------------------------------------
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values
    (user_a, 'owner-a@test.local', '{"full_name":"Owner A"}'::jsonb, 'authenticated', 'authenticated'),
    (user_a_member, 'member-a@test.local', '{"full_name":"Member A"}'::jsonb, 'authenticated', 'authenticated'),
    (user_b, 'owner-b@test.local', '{"full_name":"Owner B"}'::jsonb, 'authenticated', 'authenticated');

  -- Create Company A as User A via create_company()
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  comp_a := public.create_company('Alpha Garments Ltd');
  reset role;

  insert into public.memberships (company_id, user_id, role)
  values (comp_a, user_a_member, 'member');

  -- Create Company B as User B via create_company()
  perform set_config('request.jwt.claims', json_build_object('sub', user_b::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  comp_b := public.create_company('Beta Knitwear Ltd');
  reset role;

  -- Seed Company A and Company B records across every tenant table
  insert into public.lcs (id, company_id, lc_number, currency, amount)
  values
    (lc_a, comp_a, 'LC-A-001', 'USD', 100000.00),
    (lc_b, comp_b, 'LC-B-001', 'USD', 200000.00);

  insert into public.shipments (id, company_id, reference, buyer_name, lc_id)
  values
    (ship_a, comp_a, 'SHIP-A-001', 'Nordic Buyer A', lc_a),
    (ship_b, comp_b, 'SHIP-B-001', 'Euro Buyer B', lc_b);

  insert into public.documents (id, company_id, shipment_id, doc_type, status, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values
    (doc_a, comp_a, ship_a, 'invoice', 'confirmed', comp_a::text || '/' || doc_a::text || '/original.pdf', 'inv-a.pdf', 'application/pdf', 1024, user_a),
    (doc_b, comp_b, ship_b, 'invoice', 'confirmed', comp_b::text || '/' || doc_b::text || '/original.pdf', 'inv-b.pdf', 'application/pdf', 2048, user_b);

  insert into public.extractions (id, company_id, document_id, pipeline, model, raw_json, reviewed_json)
  values
    (ext_b, comp_b, doc_b, 'P3', 'gemini-3.6-flash', '{"total_amount":50000}'::jsonb, '{"total_amount":50000}'::jsonb);

  insert into public.discrepancies (id, company_id, shipment_id, rule_id, severity, title, fingerprint)
  values
    (disc_b, comp_b, ship_b, 'R01', 'error', 'Currency mismatch', 'fp-b-001');

  insert into public.bond_entries (id, company_id, kind, reference_no, allowed_qty, unit, lc_id)
  values
    (bond_a, comp_a, 'ud', 'UD-A-001', 1000.000, 'KG', lc_a),
    (bond_b, comp_b, 'ud', 'UD-B-001', 5000.000, 'KG', lc_b);

  insert into public.lc_amendments (id, company_id, lc_id, amendment_no, changed_fields, source_document_id, created_by)
  values
    (amend_a, comp_a, lc_a, 1, '{"amount":{"before":90000,"after":100000}}'::jsonb, doc_a, user_a),
    (amend_b, comp_b, lc_b, 1, '{"amount":{"before":180000,"after":200000}}'::jsonb, doc_b, user_b);

  insert into public.bond_utilizations (id, company_id, bond_entry_id, shipment_id, qty_used, created_by)
  values
    (util_b, comp_b, bond_b, ship_b, 1200.000, user_b);

  insert into public.alerts (id, company_id, kind, severity, lc_id, message, dedupe_key)
  values
    (alert_b, comp_b, 'lc_expiry', 'warning', lc_b, 'LC-B-001 expires soon', 'lc_expiry:' || lc_b::text || ':14');

  insert into public.invites (id, company_id, email, role, invited_by)
  values
    (invite_b, comp_b, 'new-b@test.local', 'member', user_b);

  insert into public.usage_counters (company_id, month, docs_processed, shipments_created)
  values
    (comp_b, date_trunc('month', now())::date, 5, 2);

  insert into public.plan_requests (id, company_id, requested_plan, requested_by, message)
  values
    (plan_req_b, comp_b, 'starter', user_b, 'Upgrade Company B');

  insert into public.billing_invoices (id, company_id, invoice_number, plan, currency, amount, payment_method, gateway_tran_id, payment_reference, status, requested_by)
  values
    (inv_a, comp_a, 'EO-INV-TEST-A001', 'starter', 'BDT', 6000.00, 'sslcommerz', 'EO_TRAN_A001', 'VAL_REF_A001', 'pending', user_a),
    (inv_b, comp_b, 'EO-INV-TEST-B001', 'growth', 'BDT', 15500.00, 'sslcommerz', 'EO_TRAN_B001', 'VAL_REF_B001', 'pending', user_b);

  insert into public.processing_jobs (id, company_id, document_id, status)
  values
    (job_a, comp_a, doc_a, 'queued'),
    (job_b, comp_b, doc_b, 'queued');

  insert into public.audit_log (company_id, user_id, action, entity, entity_id)
  values
    (comp_b, user_b, 'document.confirm', 'document', doc_b);

  insert into storage.objects (bucket_id, name, owner)
  values
    ('documents', comp_a::text || '/' || doc_a::text || '/original.pdf', user_a),
    ('documents', comp_b::text || '/' || doc_b::text || '/original.pdf', user_b);

  -- -------------------------------------------------------------------------
  -- 2. Act as User A (owner of Company A) and assert ZERO access to Company B
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Positive check: User A sees own Company A data
  select count(*) into cnt from public.companies where id = comp_a;
  if cnt <> 1 then raise exception 'Expected User A to see Company A'; end if;

  select count(*) into cnt from public.shipments where company_id = comp_a;
  if cnt <> 1 then raise exception 'Expected User A to see Company A shipment'; end if;

  select count(*) into cnt from storage.objects
   where bucket_id = 'documents' and name = comp_a::text || '/' || doc_a::text || '/original.pdf';
  if cnt <> 1 then raise exception 'Expected User A to see Company A storage object'; end if;

  -- SELECT isolation across EVERY table + views + storage
  select count(*) into cnt from public.companies where id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B row'; end if;

  select count(*) into cnt from public.profiles where id = user_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected User B profile'; end if;

  select count(*) into cnt from public.memberships where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B memberships'; end if;

  select count(*) into cnt from public.invites where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B invites'; end if;

  select count(*) into cnt from public.lcs where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B lcs'; end if;

  select count(*) into cnt from public.lc_balances where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B lc_balances view'; end if;

  select count(*) into cnt from public.shipments where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B shipments'; end if;

  select count(*) into cnt from public.documents where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B documents'; end if;

  select count(*) into cnt from public.extractions where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B extractions'; end if;

  select count(*) into cnt from public.discrepancies where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B discrepancies'; end if;

  select count(*) into cnt from public.bond_entries where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B bond_entries'; end if;

  select count(*) into cnt from public.bond_balances where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B bond_balances view'; end if;

  select count(*) into cnt from public.bond_utilizations where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B bond_utilizations'; end if;

  select count(*) into cnt from public.alerts where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B alerts'; end if;

  select count(*) into cnt from public.audit_log where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B audit_log'; end if;

  select count(*) into cnt from public.usage_counters where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B usage_counters'; end if;

  select count(*) into cnt from public.plan_requests where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B plan_requests'; end if;

  select count(*) into cnt from public.billing_invoices where company_id = comp_a;
  if cnt <> 1 then raise exception 'Expected User A to see own Company A billing_invoices'; end if;

  select count(*) into cnt from public.billing_invoices where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B billing_invoices'; end if;

  select count(*) into cnt from public.processing_jobs where company_id = comp_a;
  if cnt <> 1 then raise exception 'Expected User A to see own Company A processing_jobs'; end if;

  select count(*) into cnt from public.processing_jobs where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B processing_jobs'; end if;

  select count(*) into cnt from public.lc_amendments where company_id = comp_a;
  if cnt <> 1 then raise exception 'Expected User A to see own Company A lc_amendments'; end if;

  select count(*) into cnt from public.lc_amendments where company_id = comp_b;
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B lc_amendments'; end if;

  select count(*) into cnt from storage.objects
   where bucket_id = 'documents' and name = comp_b::text || '/' || doc_b::text || '/original.pdf';
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B storage object'; end if;

  -- UPDATE isolation on Company B rows (must affect 0 rows)
  update public.companies set name = 'Hacked' where id = comp_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated Company B'; end if;

  if not pg_temp.blocked(format($q$update public.shipments set buyer_name = 'Hacked' where id = %L$q$, ship_b)) then raise exception 'RLS BREACH: User A updated Company B shipment'; end if;

  if not pg_temp.blocked(format($q$update public.documents set status = 'failed' where id = %L$q$, doc_b)) then raise exception 'RLS BREACH: User A updated Company B document'; end if;

  if not pg_temp.blocked(format($q$update public.lcs set status = 'closed' where id = %L$q$, lc_b)) then raise exception 'RLS BREACH: User A updated Company B LC'; end if;

  update public.profiles set full_name = 'Hacked' where id = user_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated User B profile'; end if;

  -- Audit log immutability check (even on own company!)
  update public.audit_log set action = 'tampered' where company_id = comp_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: audit_log must not be updatable'; end if;

  delete from public.audit_log where company_id = comp_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: audit_log must not be deletable'; end if;

  -- DELETE isolation on Company B rows & storage objects (must affect 0 rows)
  if not pg_temp.blocked(format($q$delete from public.shipments where id = %L$q$, ship_b)) then raise exception 'RLS BREACH: User A deleted Company B shipment'; end if;

  if not pg_temp.blocked(format($q$delete from public.documents where id = %L$q$, doc_b)) then raise exception 'RLS BREACH: User A deleted Company B document'; end if;

  if not pg_temp.blocked(format($q$delete from public.bond_entries where id = %L$q$, bond_b)) then raise exception 'RLS BREACH: User A deleted Company B bond_entry'; end if;

  -- Newer Supabase blocks direct SQL deletes on storage.objects (storage.protect_delete,
  -- 42501) for every role; that counts as blocked, as does RLS filtering to 0 rows.
  affected := 0;
  begin
    delete from storage.objects
     where bucket_id = 'documents' and name = comp_b::text || '/' || doc_b::text || '/original.pdf';
    get diagnostics affected = row_count;
  exception when insufficient_privilege then
    affected := 0;
  end;
  if affected <> 0 then raise exception 'RLS BREACH: User A deleted Company B storage object'; end if;

  -- INSERT isolation into Company B (must raise insufficient_privilege)
  insert_blocked := false;
  begin
    insert into public.shipments (company_id, reference) values (comp_b, 'EVIL-SHIP');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A inserted shipment into Company B'; end if;

  insert_blocked := false;
  begin
    insert into public.documents (company_id, shipment_id, doc_type, storage_path, original_filename, mime_type, size_bytes)
    values (comp_b, ship_b, 'invoice', comp_b::text || '/evil/original.pdf', 'evil.pdf', 'application/pdf', 100);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A inserted document into Company B'; end if;

  insert_blocked := false;
  begin
    insert into public.invites (company_id, email, role) values (comp_b, 'evil@test.local', 'admin');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A inserted invite into Company B'; end if;

  insert_blocked := false;
  begin
    insert into public.audit_log (company_id, user_id, action, entity) values (comp_b, user_a, 'evil', 'shipment');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A inserted audit_log into Company B'; end if;

  -- Audit log insert guard (0013_audit_insert_guard.sql): tenants cannot insert at all, even as themselves
  insert_blocked := false;
  begin
    insert into public.audit_log (company_id, user_id, action, entity)
    values (comp_a, user_a, 'billing.invoice_paid', 'billing_invoice');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: tenant inserted audit_log directly'; end if;

  insert_blocked := false;
  begin
    insert into public.audit_log (company_id, user_id, action, entity)
    values (comp_a, user_b, 'forged.actor', 'shipment');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: User A forged audit_log.user_id = User B in Company A'; end if;

  insert_blocked := false;
  begin
    insert into public.audit_log (company_id, user_id, action, entity)
    values (comp_a, null, 'forged.system', 'shipment');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: User A inserted audit_log with NULL user_id in Company A'; end if;

  insert_blocked := false;
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('documents', comp_b::text || '/evil/original.pdf', user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A uploaded storage object into Company B prefix'; end if;

  -- -------------------------------------------------------------------------
  -- 3. Billing lockdown checks (0012_billing_lockdown.sql)
  -- -------------------------------------------------------------------------
  -- Owner A can update non-billing fields on own company
  update public.companies set legal_name = 'Alpha Garments Limited' where id = comp_a;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Expected Owner A to update non-billing column on Company A'; end if;

  -- Owner A CANNOT update plan or plan_expires_at on own company
  update_blocked := false;
  begin
    update public.companies set plan = 'enterprise' where id = comp_a;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: Owner A mutated companies.plan'; end if;

  update_blocked := false;
  begin
    update public.companies set plan_expires_at = now() + interval '365 days' where id = comp_a;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: Owner A mutated companies.plan_expires_at'; end if;

  -- Owner A CANNOT insert, update, or delete billing_invoices (even for own company)
  insert_blocked := false;
  begin
    insert into public.billing_invoices (company_id, invoice_number, plan, currency, amount, payment_method, status)
    values (comp_a, 'EO-INV-EVIL-001', 'enterprise', 'BDT', 1.00, 'sslcommerz', 'paid');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: Owner A inserted into billing_invoices'; end if;

  update public.billing_invoices set status = 'paid', amount = 1.00 where id = inv_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'SECURITY BREACH: Owner A updated billing_invoices'; end if;

  delete from public.billing_invoices where id = inv_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'SECURITY BREACH: Owner A deleted billing_invoices'; end if;

  -- -------------------------------------------------------------------------
  -- 3b. Processing jobs lockdown checks (0014_processing_jobs.sql)
  -- -------------------------------------------------------------------------
  -- Owner A CANNOT insert, update, or delete processing_jobs (even for own company)
  insert_blocked := false;
  begin
    insert into public.processing_jobs (company_id, document_id, status)
    values (comp_a, doc_a, 'queued');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: Owner A inserted into processing_jobs'; end if;

  update public.processing_jobs set status = 'succeeded', last_error = 'tampered' where id = job_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'SECURITY BREACH: Owner A updated processing_jobs'; end if;

  delete from public.processing_jobs where id = job_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'SECURITY BREACH: Owner A deleted processing_jobs'; end if;

  -- Owner A CANNOT execute claim_processing_job (service_role only)
  update_blocked := false;
  begin
    perform * from public.claim_processing_job('evil-worker', 60);
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: Owner A executed claim_processing_job'; end if;

  -- -------------------------------------------------------------------------
  -- 3c. Ledger automation lockdown checks (0015 + 0017_ledger_lockdown.sql)
  -- -------------------------------------------------------------------------
  -- Owner A CANNOT insert lc_amendments (neither for Company B nor for own Company A)
  insert_blocked := false;
  begin
    insert into public.lc_amendments (company_id, lc_id, amendment_no, changed_fields, created_by)
    values (comp_b, lc_b, 2, '{"amount":{"before":200000,"after":210000}}'::jsonb, user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: User A inserted lc_amendments into Company B'; end if;

  insert_blocked := false;
  begin
    insert into public.lc_amendments (company_id, lc_id, amendment_no, changed_fields, created_by)
    values (comp_a, lc_a, 2, '{"expiry_date":{"before":"2026-12-31","after":"2027-01-15"}}'::jsonb, user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: Owner A inserted lc_amendments directly'; end if;

  -- lc_amendments is read-only for tenants: UPDATE and DELETE are revoked (42501)
  update_blocked := false;
  begin
    update public.lc_amendments set amendment_no = 99 where id = amend_a;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: lc_amendments must not be updatable by authenticated'; end if;

  update_blocked := false;
  begin
    delete from public.lc_amendments where id = amend_a;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: lc_amendments must not be deletable by authenticated'; end if;

  -- Owner A CANNOT execute any of the three ledger RPCs (service_role only)
  insert_blocked := false;
  begin
    perform * from public.record_lc_amendment(comp_a, lc_a, '{"expiry_date":{"before":"2026-12-31","after":"2027-01-15"}}'::jsonb, null, user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: authenticated executed record_lc_amendment'; end if;

  insert_blocked := false;
  begin
    perform * from public.post_auto_ud_utilization(comp_a, bond_a, ship_a, 100.000, 1000.00, 'USD', current_date, 'evil', user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: authenticated executed post_auto_ud_utilization'; end if;

  insert_blocked := false;
  begin
    perform * from public.reverse_auto_ud_utilization(comp_a, ship_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: authenticated executed reverse_auto_ud_utilization'; end if;

  -- Owner A CANNOT insert bond_utilizations with is_auto = true (42501 trigger)
  insert_blocked := false;
  begin
    insert into public.bond_utilizations (company_id, bond_entry_id, shipment_id, qty_used, is_auto, created_by)
    values (comp_a, bond_a, ship_a, 50.000, true, user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: authenticated inserted bond_utilizations with is_auto = true'; end if;

  -- 0019: authenticated cannot write bond_utilizations at all, manual rows included
  insert_blocked := false;
  begin
    insert into public.bond_utilizations (id, company_id, bond_entry_id, shipment_id, qty_used, is_auto, created_by)
    values (util_a_manual, comp_a, bond_a, ship_a, 50.000, false, user_a);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'SECURITY BREACH: authenticated inserted a manual bond_utilization directly'; end if;

  -- service_role CAN update plan and plan_expires_at, and unique indexes enforce non-null uniqueness
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;

  -- service_role CAN execute ledger RPCs atomically & idempotently
  select * into amend_row
    from public.record_lc_amendment(comp_a, lc_a, '{"expiry_date":{"before":"2026-12-31","after":"2027-01-15"}}'::jsonb, null, user_a);
  if amend_row.amendment_no <> 2 then
    raise exception 'Expected sequential amendment_no = 2, got %', amend_row.amendment_no;
  end if;

  select * into auto_util_row
    from public.post_auto_ud_utilization(comp_a, bond_a, ship_a, 1250.000, 52000.00, 'USD', current_date, 'Auto UD post', user_a);
  if not auto_util_row.created or not auto_util_row.exceeded or auto_util_row.over_by <> 250.000 then
    raise exception 'Expected atomic auto UD utilization to create row and report exceeded by 250';
  end if;

  -- Second call with same (company_id, bond_a, ship_a) is idempotent (created = false, same utilization_id)
  select * into auto_util_row2
    from public.post_auto_ud_utilization(comp_a, bond_a, ship_a, 1250.000, 52000.00, 'USD', current_date, 'Auto UD post', user_a);
  if auto_util_row2.created or auto_util_row2.utilization_id <> auto_util_row.utilization_id then
    raise exception 'Expected post_auto_ud_utilization to be idempotent per company+shipment+UD';
  end if;

  -- Switch briefly back to Owner A to verify authenticated cannot mutate or delete an auto row
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  update_blocked := false;
  begin
    update public.bond_utilizations set is_auto = false where id = auto_util_row.utilization_id;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: authenticated cleared bond_utilizations.is_auto on auto row'; end if;

  update_blocked := false;
  begin
    update public.bond_utilizations set qty_used = 1.000, note = 'tampered' where id = auto_util_row.utilization_id;
  exception when insufficient_privilege then
    update_blocked := true;
  end;
  if not update_blocked then raise exception 'SECURITY BREACH: authenticated updated fields on is_auto=true bond_utilization row'; end if;

  delete_blocked := false;
  begin
    delete from public.bond_utilizations where id = auto_util_row.utilization_id;
  exception when insufficient_privilege then
    delete_blocked := true;
  end;
  if not delete_blocked then raise exception 'SECURITY BREACH: authenticated deleted is_auto=true bond_utilization row'; end if;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;

  -- Reversal removes the auto row
  select count(*) into cnt from public.reverse_auto_ud_utilization(comp_a, ship_a);
  if cnt <> 1 then
    raise exception 'Expected reverse_auto_ud_utilization to delete 1 row, got %', cnt;
  end if;

  update public.companies
     set plan = 'starter',
         plan_expires_at = now() + interval '30 days'
   where id = comp_a;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Expected service_role to update companies.plan and plan_expires_at'; end if;

  -- Duplicate non-null gateway_tran_id must fail with unique_violation
  unique_blocked := false;
  begin
    insert into public.billing_invoices (company_id, invoice_number, plan, currency, amount, payment_method, gateway_tran_id, status)
    values (comp_a, 'EO-INV-DUP-TRAN', 'starter', 'BDT', 6000.00, 'sslcommerz', 'EO_TRAN_A001', 'pending');
  exception when unique_violation then
    unique_blocked := true;
  end;
  if not unique_blocked then raise exception 'SECURITY BREACH: duplicate gateway_tran_id was allowed'; end if;

  -- Duplicate non-null payment_reference must fail with unique_violation
  unique_blocked := false;
  begin
    insert into public.billing_invoices (company_id, invoice_number, plan, currency, amount, payment_method, payment_reference, status)
    values (comp_a, 'EO-INV-DUP-REF', 'starter', 'BDT', 6000.00, 'sslcommerz', 'VAL_REF_A001', 'pending');
  exception when unique_violation then
    unique_blocked := true;
  end;
  if not unique_blocked then raise exception 'SECURITY BREACH: duplicate payment_reference was allowed'; end if;

  -- Multiple rows with NULL gateway_tran_id and NULL payment_reference are allowed
  insert into public.billing_invoices (company_id, invoice_number, plan, currency, amount, payment_method, gateway_tran_id, payment_reference, status)
  values
    (comp_a, 'EO-INV-NULL-001', 'starter', 'BDT', 6000.00, 'bank_transfer', null, null, 'pending'),
    (comp_a, 'EO-INV-NULL-002', 'starter', 'BDT', 6000.00, 'bank_transfer', null, null, 'pending');

  -- service_role CAN claim a processing job and partial unique index blocks a second active job
  unique_blocked := false;
  begin
    insert into public.processing_jobs (company_id, document_id, status)
    values (comp_a, doc_a, 'queued');
  exception when unique_violation then
    unique_blocked := true;
  end;
  if not unique_blocked then raise exception 'SECURITY BREACH: duplicate active processing_job was allowed'; end if;

  select * into claimed_job from public.claim_processing_job('worker-rls-test', 120);
  if claimed_job.id is null or claimed_job.status <> 'running' or claimed_job.attempts <> 1 or claimed_job.leased_by <> 'worker-rls-test' then
    raise exception 'Expected service_role claim_processing_job to lease a queued job';
  end if;

  -- -------------------------------------------------------------------------
  -- 4. Role enforcement check: Company A 'member' cannot delete or invite
  -- -------------------------------------------------------------------------
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_a_member::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  if not pg_temp.blocked(format($q$delete from public.shipments where id = %L$q$, ship_a)) then raise exception 'RLS BREACH: non-admin member deleted shipment'; end if;

  insert_blocked := false;
  begin
    insert into public.invites (company_id, email, role) values (comp_a, 'someone@test.local', 'member');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: non-admin member created invite'; end if;

  -- Company A 'member' can SELECT own lc_amendments, but CANNOT directly INSERT into lc_amendments
  select count(*) into cnt from public.lc_amendments where company_id = comp_a;
  if cnt <> 2 then raise exception 'Expected Company A member to read own lc_amendments'; end if;

  insert_blocked := false;
  begin
    insert into public.lc_amendments (company_id, lc_id, amendment_no, changed_fields, created_by)
    values (comp_a, lc_a, 3, '{"incoterm":{"before":"FOB","after":"CIF"}}'::jsonb, user_a_member);
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: non-admin member inserted lc_amendments directly'; end if;

  -- -------------------------------------------------------------------------
  -- 5. Security review hardening (0019_tenant_write_lockdown.sql)
  -- -------------------------------------------------------------------------
  reset role;
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (user_a_admin, 'admin-a@test.local', '{}'::jsonb, 'authenticated', 'authenticated'),
    (user_a_owner2, 'owner2-a@test.local', '{}'::jsonb, 'authenticated', 'authenticated');
  insert into public.memberships (company_id, user_id, role) values (comp_a, user_a_admin, 'admin');

  -- S1: a plain member cannot forge confirmations, resolve findings or mark a shipment ready
  perform set_config('request.jwt.claims', json_build_object('sub', user_a_member::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not pg_temp.blocked(format($q$update public.shipments set status = 'ready_to_ship' where id = %L$q$, ship_a)) then
    raise exception 'S1 BREACH: member marked shipment ready_to_ship'; end if;
  if not pg_temp.blocked(format($q$update public.documents set status = 'confirmed' where id = %L$q$, doc_a)) then
    raise exception 'S1 BREACH: member confirmed a document directly'; end if;
  if not pg_temp.blocked(format($q$update public.extractions set confirmed_by = %L, confirmed_at = now() where company_id = %L$q$, user_a, comp_a)) then
    raise exception 'S1 BREACH: member forged extraction confirmation'; end if;
  if not pg_temp.blocked(format($q$update public.discrepancies set status = 'resolved' where company_id = %L$q$, comp_a)) then
    raise exception 'S1 BREACH: member resolved discrepancies directly'; end if;
  if not pg_temp.blocked(format($q$insert into public.discrepancies (company_id, shipment_id, rule_id, severity, title, fingerprint) values (%L, %L, 'R01', 'info', 'x', 'fp-evil')$q$, comp_a, ship_a)) then
    raise exception 'S1 BREACH: member inserted a discrepancy directly'; end if;

  -- S4: usage counters cannot be reset or incremented by tenants
  if not pg_temp.blocked(format($q$update public.usage_counters set docs_processed = 0 where company_id = %L$q$, comp_a)) then
    raise exception 'S4 BREACH: member reset usage counters'; end if;
  if not pg_temp.blocked(format($q$insert into public.usage_counters (company_id, month) values (%L, date '2020-01-01')$q$, comp_a)) then
    raise exception 'S4 BREACH: member inserted usage counters'; end if;
  if not pg_temp.blocked(format($q$select public.increment_usage(%L, 'docs_processed', 1)$q$, comp_a)) then
    raise exception 'S4 BREACH: authenticated executed increment_usage'; end if;

  -- S2: an admin cannot add an owner, invite an owner, demote or delete the owner
  perform set_config('request.jwt.claims', json_build_object('sub', user_a_admin::text, 'role', 'authenticated')::text, true);
  if not pg_temp.blocked(format($q$insert into public.memberships (company_id, user_id, role) values (%L, %L, 'owner')$q$, comp_a, user_a_owner2)) then
    raise exception 'S2 BREACH: admin added an owner'; end if;
  if not pg_temp.blocked(format($q$insert into public.invites (company_id, email, role) values (%L, 'x@test.local', 'owner')$q$, comp_a)) then
    raise exception 'S2 BREACH: admin invited an owner'; end if;
  if not pg_temp.blocked(format($q$delete from public.memberships where company_id = %L and user_id = %L$q$, comp_a, user_a)) then
    raise exception 'S2 BREACH: admin deleted the owner'; end if;
  if not pg_temp.blocked(format($q$update public.memberships set role = 'member' where company_id = %L and user_id = %L$q$, comp_a, user_a)) then
    raise exception 'S2 BREACH: admin demoted the owner'; end if;
  -- admins can still manage members
  insert into public.invites (id, company_id, email, role) values (invite_a, comp_a, 'Owner2-A@Test.Local', 'member');

  -- S2: the last owner cannot leave or demote themselves
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  if not pg_temp.blocked(format($q$delete from public.memberships where company_id = %L and user_id = %L$q$, comp_a, user_a)) then
    raise exception 'S2 BREACH: last owner removed'; end if;
  if not pg_temp.blocked(format($q$update public.memberships set role = 'admin' where company_id = %L and user_id = %L$q$, comp_a, user_a)) then
    raise exception 'S2 BREACH: last owner demoted'; end if;

  -- S5: an invite link only works for the invited email (case-insensitive)
  reset role;
  select token into inv_token from public.invites where id = invite_a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', user_a_member::text, 'role', 'authenticated')::text, true);
  if not pg_temp.blocked(format($q$select public.accept_invite(%L)$q$, inv_token)) then
    raise exception 'S5 BREACH: invite accepted by a different email'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_a_owner2::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.accept_invite(inv_token);
  reset role;
  select count(*) into cnt from public.memberships where company_id = comp_a and user_id = user_a_owner2;
  if cnt <> 1 then raise exception 'S5: invited email could not accept its invite'; end if;

  -- S3: tenant uploads only in the {company}/{document}/original.{ext} layout
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not pg_temp.blocked(format($q$insert into storage.objects (bucket_id, name) values ('documents', %L)$q$,
       comp_a::text || '/a/b/c/d/e/deep.pdf')) then
    raise exception 'S3 BREACH: tenant uploaded outside the document layout'; end if;
  insert into storage.objects (bucket_id, name)
    values ('documents', comp_a::text || '/' || doc_a2::text || '/original.pdf');
  reset role;

  -- S1 / S3 / S4 / P8 as trusted server code
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;

  raised := false;
  begin
    update public.shipments set lc_id = lc_b where id = ship_a;
  exception when foreign_key_violation then raised := true;
  end;
  if not raised then raise exception 'S1 BREACH: shipment linked to another company LC'; end if;

  raised := false;
  begin
    insert into public.documents (id, company_id, shipment_id, doc_type, status, storage_path, original_filename, mime_type, size_bytes)
    values (doc_a2, comp_a, ship_a, 'invoice', 'uploaded', comp_b::text || '/' || doc_b::text || '/original.pdf', 'x.pdf', 'application/pdf', 10);
  exception when check_violation then raised := true;
  end;
  if not raised then raise exception 'S3 BREACH: document pointed at another company file'; end if;

  raised := false;
  begin
    update public.lcs set presentation_days = 100000 where id = lc_a;
  exception when check_violation then raised := true;
  end;
  if not raised then raise exception 'P3 BREACH: absurd presentation period accepted'; end if;

  raised := false;
  begin
    update public.documents set storage_path = comp_a::text || '/other.pdf' where id = doc_a;
  exception when insufficient_privilege then raised := true;
  end;
  if not raised then raise exception 'S3 BREACH: storage_path changed after upload'; end if;

  select file_size_limit into used_amt from storage.buckets where id = 'documents';
  if used_amt is distinct from 10485760 then raise exception 'S3: documents bucket has no size limit'; end if;

  perform public.increment_usage(comp_a, 'docs_processed', 1);
  perform public.increment_usage(comp_a, 'docs_processed', 2);
  select docs_processed into cnt from public.usage_counters
   where company_id = comp_a and month = date_trunc('month', now() at time zone 'utc')::date;
  if cnt <> 3 then raise exception 'S4: increment_usage expected 3, got %', cnt; end if;

  -- P8: two confirmed copies of one invoice on a shipment count once
  insert into public.extractions (company_id, document_id, pipeline, model, reviewed_json, confirmed_at)
  values (comp_a, doc_a, 'P3', 'm', '{"total_amount":60000,"currency":"USD"}'::jsonb, now() - interval '1 day');
  insert into public.documents (id, company_id, shipment_id, doc_type, status, storage_path, original_filename, mime_type, size_bytes)
  values (doc_a2, comp_a, ship_a, 'invoice', 'confirmed', comp_a::text || '/' || doc_a2::text || '/original.pdf', 'inv-a2.pdf', 'application/pdf', 10);
  insert into public.extractions (company_id, document_id, pipeline, model, reviewed_json, confirmed_at)
  values (comp_a, doc_a2, 'P3', 'm', '{"total_amount":60000,"currency":"USD"}'::jsonb, now());
  select used into used_amt from public.lc_balances where lc_id = lc_a;
  if used_amt <> 60000 then raise exception 'P8: lc_balances expected used 60000, got %', used_amt; end if;

  -- -------------------------------------------------------------------------
  -- 6. Order to payment (0021_order_to_payment.sql), still as service_role
  -- -------------------------------------------------------------------------
  insert into public.shipment_requirements (company_id, shipment_id, kind, label) values (comp_a, ship_a, 'document', 'Certificate of Origin');
  insert into public.lc_verdicts (company_id, shipment_id, stage, result, inputs_hash) values (comp_a, ship_a, 'bank', 'pass', 'h');
  insert into public.submissions (company_id, shipment_id, currency, invoice_amount)
    values (comp_a, ship_a, 'USD', 1000) returning id into sub_a;

  foreach t in array array[
    format($q$update public.submissions set status = 'accepted', accepted_on = current_date, payment_due = current_date where id = %L$q$, sub_a),
    format($q$update public.submissions set status = 'paid' where id = %L$q$, sub_a),
    format($q$update public.submissions set status = 'sent_to_bank' where id = %L$q$, sub_a),
    format($q$select public.record_payment(%L, %L, current_date, 10, 0, null, null)$q$, comp_a, sub_a),
    format($q$insert into public.submissions (company_id, shipment_id, currency, invoice_amount, status) values (%L, %L, 'USD', 1, 'paid')$q$, comp_a, ship_a)
  ] loop
    raised := false;
    begin execute t; exception when check_violation then raised := true; end;
    if not raised then raise exception 'TRACKER BREACH: allowed %', t; end if;
  end loop;

  update public.submissions set status = 'sent_to_bank', sent_on = current_date, bank_reference = 'BR-1' where id = sub_a;
  update public.submissions set status = 'accepted', accepted_on = current_date, payment_due = current_date + 30 where id = sub_a;
  sub_row := public.record_payment(comp_a, sub_a, current_date, 400, 0, null, user_a);
  if sub_row.status <> 'part_paid' then raise exception 'TRACKER: expected part_paid, got %', sub_row.status; end if;
  raised := false;
  begin
    perform public.record_payment(comp_a, sub_a, current_date, 700, 0, null, user_a);
  exception when check_violation then raised := true;
  end;
  if not raised then raise exception 'TRACKER BREACH: receipts above the invoice amount'; end if;
  sub_row := public.record_payment(comp_a, sub_a, current_date, 575, 25, 'final', user_a);
  if sub_row.status <> 'paid' then raise exception 'TRACKER: expected paid, got %', sub_row.status; end if;

  raised := false;
  begin
    perform public.record_payment(comp_b, sub_a, current_date, 1, 0, null, user_b);
  exception when no_data_found then raised := true;
  end;
  if not raised then raise exception 'TRACKER BREACH: payment through another company'; end if;

  order_a := public.save_order(comp_a, null,
    jsonb_build_object('shipment_id', ship_a, 'lc_id', lc_a, 'po_number', 'PO-1', 'buyer_name', 'Buyer',
                       'goods_description', 'Knit tops', 'currency', 'USD', 'unit_of_measure', 'PCS'),
    '[{"position":0,"style_number":"S1","quantity":100,"unit_price":2.5,"pcs_per_carton":50}]');
  raised := false;
  begin
    perform public.save_order(comp_a, null,
      jsonb_build_object('shipment_id', ship_b, 'po_number', 'PO-2', 'buyer_name', 'x', 'goods_description', 'x',
                         'currency', 'USD', 'unit_of_measure', 'PCS'), '[]');
  exception when foreign_key_violation then raised := true;
  end;
  if not raised then raise exception 'ORDER BREACH: order linked to another company shipment'; end if;

  perform public.issue_order_documents(comp_a, order_a, user_a, 'INV-1', current_date, '{"total_amount":250}', '{"total_quantity":100}');
  perform public.issue_order_documents(comp_a, order_a, user_a, 'INV-1', current_date, '{"total_amount":250}', '{"total_quantity":100}');
  select count(*) into cnt from public.issued_documents i join public.documents d on d.id = i.document_id
   where i.order_id = order_a and d.status = 'confirmed' and i.version in (1, 2);
  if cnt <> 4 then raise exception 'ORDER: expected 2 versions of 2 documents, got %', cnt; end if;
  raised := false;
  begin
    update public.issued_documents set frozen_values = '{}' where order_id = order_a;
  exception when insufficient_privilege then raised := true;
  end;
  if not raised then raise exception 'ORDER BREACH: issued document was edited'; end if;

  foreach t in array array[
    format($q$update public.extractions set reviewed_json = '{"total_amount":1}' where document_id in (select document_id from public.issued_documents where order_id = %L)$q$, order_a),
    format($q$insert into public.extractions (company_id, document_id, pipeline, model, reviewed_json) select company_id, document_id, 'manual', 'x', '{}' from public.issued_documents where order_id = %L limit 1$q$, order_a),
    format($q$update public.documents set status = 'needs_review' where id in (select document_id from public.issued_documents where order_id = %L)$q$, order_a)
  ] loop
    raised := false;
    begin execute t; exception when insufficient_privilege then raised := true; end;
    if not raised then raise exception 'ORDER BREACH: issued source changed by %', t; end if;
  end loop;

  -- An owner can read these rows but not write any of them or call the write functions
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach t in array array['shipment_requirements','lc_verdicts','submissions','payments','orders','order_lines','issued_documents'] loop
    execute format('select count(*) from public.%I', t) into cnt;
    if cnt = 0 then raise exception 'Owner A cannot read %', t; end if;
    if not pg_temp.blocked(format('update public.%I set company_id = company_id', t)) then raise exception 'BREACH: owner updated %', t; end if;
    if not pg_temp.blocked(format('delete from public.%I', t)) then raise exception 'BREACH: owner deleted from %', t; end if;
  end loop;
  if not pg_temp.blocked(format($q$insert into public.lc_verdicts (company_id, shipment_id, stage, result, inputs_hash) values (%L, %L, 'ship', 'pass', 'x')$q$, comp_a, ship_a)) then
    raise exception 'BREACH: owner forged a verdict'; end if;
  if not pg_temp.blocked(format($q$select public.record_payment(%L, %L, current_date, 1, 0, null, null)$q$, comp_a, sub_a)) then
    raise exception 'BREACH: owner called record_payment'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', user_b::text, 'role', 'authenticated')::text, true);
  foreach t in array array['shipment_requirements','lc_verdicts','submissions','payments','orders','order_lines','issued_documents'] loop
    execute format('select count(*) from public.%I', t) into cnt;
    if cnt <> 0 then raise exception 'BREACH: Owner B reads Company A %', t; end if;
  end loop;
  reset role;

  -- A shipment with a submission cannot be deleted, but the whole company still can
  raised := false;
  begin
    delete from public.shipments where id = ship_a;
    set constraints all immediate;
  exception when foreign_key_violation then raised := true;
  end;
  if not raised then raise exception 'TRACKER BREACH: shipment with a submission was deleted'; end if;
  set constraints all deferred;
  delete from public.companies where id = comp_a;
  set constraints all immediate;

  reset role;
  raise notice 'ALL RLS ISOLATION & ROLE CHECKS PASSED';
end $$;

rollback;
