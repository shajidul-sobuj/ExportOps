-- ExportOps RLS Cross-Company Isolation Test Suite (Section 4.2 & Day 1)
-- Run against a Supabase / Postgres database with migrations 0001-0004 applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--
-- Runs inside a transaction and rolls back at the end so it leaves no test data behind.

begin;

-- Deterministic UUIDs for test fixtures
-- User A (owner of Company A), User A Member (member of Company A), User B (owner of Company B)
do $$
declare
  user_a uuid := '11111111-1111-1111-1111-111111111111';
  user_a_member uuid := '11111111-1111-1111-1111-111111111112';
  user_b uuid := '22222222-2222-2222-2222-222222222222';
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
  bond_b uuid := 'bbbb0006-0000-0000-0000-000000000006';
  util_b uuid := 'bbbb0007-0000-0000-0000-000000000007';
  alert_b uuid := 'bbbb0008-0000-0000-0000-000000000008';
  invite_b uuid := 'bbbb0009-0000-0000-0000-000000000009';
  plan_req_b uuid := 'bbbb0010-0000-0000-0000-000000000010';
  inv_a uuid := 'aaaa0011-0000-0000-0000-000000000011';
  inv_b uuid := 'bbbb0011-0000-0000-0000-000000000011';
  job_a uuid := 'aaaa0012-0000-0000-0000-000000000012';
  job_b uuid := 'bbbb0012-0000-0000-0000-000000000012';
  claimed_job public.processing_jobs%rowtype;
  cnt int;
  affected int;
  insert_blocked boolean;
  update_blocked boolean;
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
    (bond_b, comp_b, 'ud', 'UD-B-001', 5000.000, 'KG', lc_b);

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

  select count(*) into cnt from storage.objects
   where bucket_id = 'documents' and name = comp_b::text || '/' || doc_b::text || '/original.pdf';
  if cnt <> 0 then raise exception 'RLS BREACH: User A selected Company B storage object'; end if;

  -- UPDATE isolation on Company B rows (must affect 0 rows)
  update public.companies set name = 'Hacked' where id = comp_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated Company B'; end if;

  update public.shipments set buyer_name = 'Hacked' where id = ship_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated Company B shipment'; end if;

  update public.documents set status = 'failed' where id = doc_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated Company B document'; end if;

  update public.lcs set status = 'closed' where id = lc_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A updated Company B LC'; end if;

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
  delete from public.shipments where id = ship_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A deleted Company B shipment'; end if;

  delete from public.documents where id = doc_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A deleted Company B document'; end if;

  delete from public.bond_entries where id = bond_b;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: User A deleted Company B bond_entry'; end if;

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

  -- service_role CAN update plan and plan_expires_at, and unique indexes enforce non-null uniqueness
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;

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

  delete from public.shipments where id = ship_a;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'RLS BREACH: non-admin member deleted shipment'; end if;

  insert_blocked := false;
  begin
    insert into public.invites (company_id, email, role) values (comp_a, 'someone@test.local', 'member');
  exception when insufficient_privilege then
    insert_blocked := true;
  end;
  if not insert_blocked then raise exception 'RLS BREACH: non-admin member created invite'; end if;

  reset role;
  raise notice 'ALL RLS ISOLATION & ROLE CHECKS PASSED';
end $$;

rollback;
