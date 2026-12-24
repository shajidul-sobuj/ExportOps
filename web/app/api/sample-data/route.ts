import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * POST /api/sample-data — loads Section 14.2 & Appendix B sample workspace data.
 * Does NOT increment usage_counters (sample data does not count toward plan limits).
 */
export async function POST() {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);
  const cid = activeCompany.id;

  // 1. Upsert SAMPLE-LC-001 (USD 120,000 +5% tolerance, expiry 30 days ahead)
  const { data: lc, error: lcErr } = await db
    .from('lcs')
    .upsert(
      {
        company_id: cid,
        lc_number: 'SAMPLE-LC-001',
        issue_date: addDaysIso(-40),
        expiry_date: addDaysIso(30),
        latest_shipment_date: addDaysIso(12),
        presentation_days: 21,
        applicant_name: 'Northwind Retail GmbH',
        beneficiary_name: 'Sample Garments Ltd',
        issuing_bank: 'Commerzbank AG',
        advising_bank: 'Eastern Bank PLC',
        currency: 'USD',
        amount: 120000,
        tol_plus: 5,
        tol_minus: 5,
        partial_allowed: true,
        transhipment_allowed: true,
        incoterm: 'FOB Chattogram',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        required_documents: [
          { document: 'Commercial Invoice', originals: 3, copies: 3 },
          { document: 'Packing List', originals: 3, copies: 3 },
          { document: 'Bill of Lading', originals: 3, copies: 0 },
        ],
        status: 'open',
      },
      { onConflict: 'company_id,lc_number' }
    )
    .select('id')
    .single();

  if (lcErr || !lc) {
    return apiError(500, 'sample_load_failed', 'Could not create sample LC.');
  }

  // 2. Upsert SAMPLE-SHIP-001 (clean, ready_to_ship) & SAMPLE-SHIP-002 (demo discrepancies)
  const { data: ship1 } = await db
    .from('shipments')
    .upsert(
      {
        company_id: cid,
        reference: 'SAMPLE-SHIP-001',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4470'],
        lc_id: lc.id,
        status: 'ready_to_ship',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        planned_ship_date: addDaysIso(10),
        notes: 'Clean sample shipment — all documents agree with LC.',
        created_by: user.id,
      },
      { onConflict: 'company_id,reference' }
    )
    .select('id')
    .single();

  const { data: ship2 } = await db
    .from('shipments')
    .upsert(
      {
        company_id: cid,
        reference: 'SAMPLE-SHIP-002',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471', '4472'],
        lc_id: lc.id,
        status: 'in_progress',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        planned_ship_date: addDaysIso(5),
        notes: 'Demo shipment showing R03 cumulative LC overuse, R13 quantity mismatch, and R09 missing LC quote.',
        created_by: user.id,
      },
      { onConflict: 'company_id,reference' }
    )
    .select('id')
    .single();

  // 3. Synthetic confirmed invoice & packing list documents + extractions (idempotent)
  if (ship1) {
    const samplePath1 = `${cid}/sample/SAMPLE-INV-041.pdf`;
    const { data: existingDoc1 } = await supabase
      .from('documents')
      .select('id')
      .eq('company_id', cid)
      .eq('storage_path', samplePath1)
      .maybeSingle();

    if (!existingDoc1) {
      const { data: doc1 } = await db
        .from('documents')
        .insert({
          company_id: cid,
          shipment_id: ship1.id,
          doc_type: 'invoice',
          status: 'confirmed',
          storage_path: samplePath1,
          original_filename: 'SAMPLE-INV-2026-041.pdf',
          mime_type: 'application/pdf',
          size_bytes: 12400,
          page_count: 1,
          uploaded_by: user.id,
        })
        .select('id')
        .single();

      if (doc1) {
        await db.from('extractions').insert({
          company_id: cid,
          document_id: doc1.id,
          pipeline: 'sample',
          model: 'sample',
          raw_json: { invoice_number: 'INV-2026/041', total_amount: 78000, currency: 'USD', total_quantity: 6000 },
          reviewed_json: {
            invoice_number: 'INV-2026/041',
            invoice_date: addDaysIso(-2),
            seller_name: 'Sample Garments Ltd',
            buyer_name: 'Northwind Retail GmbH',
            currency: 'USD',
            total_amount: 78000,
            lc_number: 'SAMPLE-LC-001',
            po_numbers: ['4470'],
            total_quantity: 6000,
            quantity_unit: 'PCS',
            line_items: [],
            extraction_warnings: [],
          },
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
        });
      }
    }
  }

  if (ship2) {
    const samplePath2Inv = `${cid}/sample/SAMPLE-INV-045.pdf`;
    const samplePath2Pl = `${cid}/sample/SAMPLE-PL-045.pdf`;

    const [{ data: existingDoc2Inv }, { data: existingDoc2Pl }] = await Promise.all([
      supabase
        .from('documents')
        .select('id')
        .eq('company_id', cid)
        .eq('storage_path', samplePath2Inv)
        .maybeSingle(),
      supabase
        .from('documents')
        .select('id')
        .eq('company_id', cid)
        .eq('storage_path', samplePath2Pl)
        .maybeSingle(),
    ]);

    let doc2Inv = existingDoc2Inv;
    if (!doc2Inv) {
      const { data: insertedInv } = await db
        .from('documents')
        .insert({
          company_id: cid,
          shipment_id: ship2.id,
          doc_type: 'invoice',
          status: 'confirmed',
          storage_path: samplePath2Inv,
          original_filename: 'SAMPLE-INV-2026-045.pdf',
          mime_type: 'application/pdf',
          size_bytes: 14200,
          page_count: 1,
          uploaded_by: user.id,
        })
        .select('id')
        .single();
      doc2Inv = insertedInv;

      if (doc2Inv) {
        await db.from('extractions').insert({
          company_id: cid,
          document_id: doc2Inv.id,
          pipeline: 'sample',
          model: 'sample',
          raw_json: { invoice_number: 'INV-2026/045', total_amount: 52000, currency: 'USD', total_quantity: 6000 },
          reviewed_json: {
            invoice_number: 'INV-2026/045',
            invoice_date: addDaysIso(-1),
            seller_name: 'Sample Garments Ltd',
            buyer_name: 'Northwind Retail GmbH',
            currency: 'USD',
            total_amount: 52000,
            lc_number: null,
            po_numbers: ['4471', '4472'],
            total_quantity: 6000,
            quantity_unit: 'PCS',
            line_items: [],
            extraction_warnings: [],
          },
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
        });
      }
    }

    let doc2Pl = existingDoc2Pl;
    if (!doc2Pl) {
      const { data: insertedPl } = await db
        .from('documents')
        .insert({
          company_id: cid,
          shipment_id: ship2.id,
          doc_type: 'packing_list',
          status: 'confirmed',
          storage_path: samplePath2Pl,
          original_filename: 'SAMPLE-PL-2026-045.pdf',
          mime_type: 'application/pdf',
          size_bytes: 11800,
          page_count: 1,
          uploaded_by: user.id,
        })
        .select('id')
        .single();
      doc2Pl = insertedPl;

      if (doc2Pl) {
        await db.from('extractions').insert({
          company_id: cid,
          document_id: doc2Pl.id,
          pipeline: 'sample',
          model: 'sample',
          raw_json: { invoice_number: 'INV-2026/045', total_quantity: 5940 },
          reviewed_json: {
            invoice_number: 'INV-2026/045',
            consignee_name: 'Northwind Retail GmbH',
            po_numbers: ['4471', '4472'],
            total_cartons: 120,
            total_quantity: 5940,
            quantity_unit: 'PCS',
            gross_weight_kg: 1820,
            net_weight_kg: 1680,
            carton_lines: [],
            extraction_warnings: [],
          },
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
        });
      }
    }

    // Seed Appendix B exact findings (2 errors: R03, R13 + 1 warning: R09)
    await db.from('discrepancies').upsert(
      [
        {
          company_id: cid,
          shipment_id: ship2.id,
          rule_id: 'R03',
          severity: 'error',
          title: 'Cumulative LC use exceeds limit',
          detail: 'Cumulative invoices USD 130,000.00 exceed LC limit USD 126,000.00 (remaining balance: USD -4,000.00).',
          doc_a: doc2Inv?.id ?? null,
          field_a: 'total_amount',
          value_a: 'USD 130,000.00',
          field_b: 'amount',
          value_b: 'USD 126,000.00',
          fingerprint: 'sample-r03-demo',
          status: 'open',
        },
        {
          company_id: cid,
          shipment_id: ship2.id,
          rule_id: 'R13',
          severity: 'error',
          title: 'Total quantity differs between invoice and packing list',
          detail: 'Invoice states 6000 PCS, while packing list states 5940 PCS.',
          doc_a: doc2Inv?.id ?? null,
          field_a: 'total_quantity',
          value_a: '6000 PCS',
          doc_b: doc2Pl?.id ?? null,
          field_b: 'total_quantity',
          value_b: '5940 PCS',
          fingerprint: 'sample-r13-demo',
          status: 'open',
        },
        {
          company_id: cid,
          shipment_id: ship2.id,
          rule_id: 'R09',
          severity: 'warning',
          title: 'Invoice does not quote the LC number',
          detail: 'Invoice is missing the LC reference number (SAMPLE-LC-001).',
          doc_a: doc2Inv?.id ?? null,
          field_a: 'lc_number',
          value_a: 'null',
          field_b: 'lc_number',
          value_b: 'SAMPLE-LC-001',
          fingerprint: 'sample-r09-demo',
          status: 'open',
        },
      ],
      { onConflict: 'shipment_id,fingerprint' }
    );
  }

  // 4. SAMPLE-UD-001 about 80% used
  const { data: bond } = await db
    .from('bond_entries')
    .upsert(
      {
        company_id: cid,
        kind: 'ud',
        reference_no: 'SAMPLE-UD-001',
        issuer: 'BGMEA',
        material_description: '100% Cotton Single Jersey 180 GSM',
        allowed_qty: 10000,
        unit: 'KG',
        issue_date: addDaysIso(-60),
        expiry_date: addDaysIso(12),
        lc_id: lc.id,
        status: 'open',
      },
      { onConflict: 'company_id,kind,reference_no' }
    )
    .select('id')
    .single();

  if (bond) {
    const { count: existingUtils } = await supabase
      .from('bond_utilizations')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', cid)
      .eq('bond_entry_id', bond.id);

    if ((existingUtils ?? 0) === 0) {
      await db.from('bond_utilizations').insert({
        company_id: cid,
        bond_entry_id: bond.id,
        shipment_id: ship1?.id ?? null,
        qty_used: 8000,
        used_on: addDaysIso(-3),
        note: 'Sample utilization (80% of UD quota)',
        created_by: user.id,
      });
    }
  }

  await writeAuditLog({
    companyId: cid,
    userId: user.id,
    action: 'sample_data.load',
    entity: 'company',
    entityId: cid,
  });

  return NextResponse.json({ loaded: true }, { status: 201 });
}

/**
 * DELETE /api/sample-data — removes everything whose reference starts with SAMPLE-.
 */
export async function DELETE() {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);
  const cid = activeCompany.id;

  await db.from('shipments').delete().eq('company_id', cid).like('reference', 'SAMPLE-%');
  await db.from('bond_entries').delete().eq('company_id', cid).like('reference_no', 'SAMPLE-%');
  await db.from('lcs').delete().eq('company_id', cid).like('lc_number', 'SAMPLE-%');

  await writeAuditLog({
    companyId: cid,
    userId: user.id,
    action: 'sample_data.remove',
    entity: 'company',
    entityId: cid,
  });

  return NextResponse.json({ removed: true });
}
