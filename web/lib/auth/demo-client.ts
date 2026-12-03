import type { SupabaseClient } from '@supabase/supabase-js';
import { DEMO_COMPANY_ID, DEMO_EMAIL, DEMO_USER_ID } from '@/lib/auth/demo';

const DEMO_LC_ID = '00000000-0000-4000-8000-000000000201';
const DEMO_SHIP_1_ID = '00000000-0000-4000-8000-000000000301';
const DEMO_SHIP_2_ID = '00000000-0000-4000-8000-000000000302';
const DEMO_BOND_ID = '00000000-0000-4000-8000-000000000401';
const DEMO_DOC_LC_ID = '00000000-0000-4000-8000-000000000501';
const DEMO_DOC_INV1_ID = '00000000-0000-4000-8000-000000000502';
const DEMO_DOC_PL1_ID = '00000000-0000-4000-8000-000000000503';
const DEMO_DOC_INV2_ID = '00000000-0000-4000-8000-000000000504';
const DEMO_DOC_PL2_ID = '00000000-0000-4000-8000-000000000505';
const DEMO_USER_2_ID = '00000000-0000-4000-8000-000000000002';

function makePreviewSvgDataUrl(title: string, lines: string[]): string {
  const rows = lines
    .map(
      (line, idx) =>
        `<text x="48" y="${150 + idx * 42}" fill="#0f172a" font-family="monospace" font-size="18">${line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</text>`
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1040" viewBox="0 0 800 1040">
    <rect width="800" height="1040" fill="#f8fafc"/>
    <rect x="24" y="24" width="752" height="992" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" rx="8"/>
    <rect x="24" y="24" width="752" height="72" fill="#0f172a" rx="8"/>
    <text x="48" y="68" fill="#34d399" font-family="sans-serif" font-weight="bold" font-size="22">${title}</text>
    <text x="580" y="66" fill="#94a3b8" font-family="monospace" font-size="13">SAMPLE DEMO SCAN</text>
    ${rows}
    <line x1="48" y1="920" x2="752" y2="920" stroke="#cbd5e1" stroke-width="1"/>
    <text x="48" y="960" fill="#64748b" font-family="sans-serif" font-size="13">ExportOps Demo Sandbox · Appendix B Fixture Document Preview</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildDemoTables(): Record<string, Record<string, unknown>[]> {
  const now = new Date();
  const isoDateOffset = (days: number) =>
    new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const isoTsOffset = (hours: number) =>
    new Date(now.getTime() + hours * 3_600_000).toISOString();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

  const company = {
    id: DEMO_COMPANY_ID,
    name: 'Sample Garments Ltd',
    legal_name: 'Sample Garments Limited (Dhaka, Bangladesh)',
    country: 'BD',
    plan: 'pilot',
    plan_expires_at: isoTsOffset(24 * 25),
    created_at: isoTsOffset(-24 * 5),
  };

  const lc = {
    id: DEMO_LC_ID,
    company_id: DEMO_COMPANY_ID,
    document_id: DEMO_DOC_LC_ID,
    lc_number: 'LC-2026-0457',
    currency: 'USD',
    amount: 120000,
    tol_plus: 5,
    tol_minus: 5,
    issue_date: isoDateOffset(-40),
    expiry_date: isoDateOffset(12),
    latest_shipment_date: isoDateOffset(9),
    presentation_days: 21,
    applicant_name: 'Northwind Retail GmbH',
    beneficiary_name: 'Sample Garments Ltd',
    issuing_bank: 'Commerzbank AG, Hamburg',
    advising_bank: 'BRAC Bank PLC, Dhaka',
    partial_allowed: true,
    transhipment_allowed: true,
    incoterm: 'FOB Chattogram',
    port_of_loading: 'Chattogram',
    port_of_discharge: 'Hamburg',
    required_documents: [
      { document: 'Commercial Invoice', originals: 3, copies: 3 },
      { document: 'Packing List', originals: 3, copies: 3 },
      { document: 'Bill of Lading', originals: 3, copies: 3 },
    ],
    status: 'open',
    created_at: isoTsOffset(-24 * 4),
  };

  const docs: Record<string, unknown>[] = [
    {
      id: DEMO_DOC_LC_ID,
      company_id: DEMO_COMPANY_ID,
      shipment_id: null,
      doc_type: 'letter_of_credit',
      status: 'confirmed',
      original_filename: 'LC-2026-0457.pdf',
      storage_path: `${DEMO_COMPANY_ID}/${DEMO_DOC_LC_ID}/original.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 284120,
      page_count: 1,
      error_message: null,
      created_at: isoTsOffset(-96),
    },
    {
      id: DEMO_DOC_INV1_ID,
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_1_ID,
      doc_type: 'invoice',
      status: 'confirmed',
      original_filename: 'INV-2026-041.pdf',
      storage_path: `${DEMO_COMPANY_ID}/${DEMO_DOC_INV1_ID}/original.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 194500,
      page_count: 1,
      error_message: null,
      created_at: isoTsOffset(-48),
    },
    {
      id: DEMO_DOC_PL1_ID,
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_1_ID,
      doc_type: 'packing_list',
      status: 'confirmed',
      original_filename: 'PL-2026-041.pdf',
      storage_path: `${DEMO_COMPANY_ID}/${DEMO_DOC_PL1_ID}/original.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 162400,
      page_count: 1,
      error_message: null,
      created_at: isoTsOffset(-46),
    },
    {
      id: DEMO_DOC_INV2_ID,
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_2_ID,
      doc_type: 'invoice',
      status: 'confirmed',
      original_filename: 'INV-2026-045.pdf',
      storage_path: `${DEMO_COMPANY_ID}/${DEMO_DOC_INV2_ID}/original.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 215800,
      page_count: 1,
      error_message: null,
      created_at: isoTsOffset(-6),
    },
    {
      id: DEMO_DOC_PL2_ID,
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_2_ID,
      doc_type: 'packing_list',
      status: 'needs_review',
      original_filename: 'PL-2026-045-photo.jpg',
      storage_path: `${DEMO_COMPANY_ID}/${DEMO_DOC_PL2_ID}/original.jpg`,
      mime_type: 'image/jpeg',
      size_bytes: 412300,
      page_count: 1,
      error_message: null,
      created_at: isoTsOffset(-2),
    },
  ];

  const shipments: Record<string, unknown>[] = [
    {
      id: DEMO_SHIP_1_ID,
      company_id: DEMO_COMPANY_ID,
      reference: 'SAMPLE-SHIP-001',
      buyer_name: 'Northwind Retail GmbH',
      po_numbers: ['4468', '4469'],
      lc_id: DEMO_LC_ID,
      status: 'ready_to_ship',
      port_of_loading: 'Chattogram',
      port_of_discharge: 'Hamburg',
      planned_ship_date: isoDateOffset(14),
      notes: 'All documents confirmed and verified clean against LC-2026-0457.',
      manual_checklist: { 'Bill of Lading': true },
      created_at: isoTsOffset(-72),
      lcs: {
        id: lc.id,
        lc_number: lc.lc_number,
        currency: lc.currency,
        required_documents: lc.required_documents,
      },
      documents: docs.filter((d) => d.shipment_id === DEMO_SHIP_1_ID),
    },
    {
      id: DEMO_SHIP_2_ID,
      company_id: DEMO_COMPANY_ID,
      reference: 'SAMPLE-SHIP-002',
      buyer_name: 'Northwind Retail GmbH',
      po_numbers: ['4471', '4472'],
      lc_id: DEMO_LC_ID,
      status: 'in_progress',
      port_of_loading: 'Chattogram',
      port_of_discharge: 'Hamburg',
      planned_ship_date: isoDateOffset(5),
      notes: 'Urgent vessel cut-off — verify quantity mismatch & LC tolerance before bank submission.',
      manual_checklist: {},
      created_at: isoTsOffset(-8),
      lcs: {
        id: lc.id,
        lc_number: lc.lc_number,
        currency: lc.currency,
        required_documents: lc.required_documents,
      },
      documents: docs.filter((d) => d.shipment_id === DEMO_SHIP_2_ID),
    },
  ];

  const discrepancies: Record<string, unknown>[] = [
    {
      id: '00000000-0000-4000-8000-000000000601',
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_2_ID,
      rule_id: 'R03',
      severity: 'error',
      title: 'Cumulative LC utilization exceeds limit (+5% tolerance)',
      detail:
        'Confirmed invoices on LC-2026-0457 total USD 130,000.00 (USD 78,000.00 + USD 52,000.00), exceeding the LC max of USD 126,000.00 (+5% tolerance).',
      doc_a: DEMO_DOC_INV2_ID,
      field_a: 'invoice.total_amount (cumulative)',
      value_a: 'USD 130,000.00',
      doc_b: DEMO_DOC_LC_ID,
      field_b: 'lc.amount (+5% tol)',
      value_b: 'USD 126,000.00',
      status: 'open',
      created_at: isoTsOffset(-5),
    },
    {
      id: '00000000-0000-4000-8000-000000000602',
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_2_ID,
      rule_id: 'R13',
      severity: 'error',
      title: 'Invoice quantity differs from Packing List',
      detail: 'Commercial Invoice INV-2026/045 lists 6,000 PCS while Packing List lists 5,940 PCS (difference: 60 PCS).',
      doc_a: DEMO_DOC_INV2_ID,
      field_a: 'invoice.total_quantity',
      value_a: '6000 PCS',
      doc_b: DEMO_DOC_PL2_ID,
      field_b: 'packing_list.total_quantity',
      value_b: '5940 PCS',
      status: 'open',
      created_at: isoTsOffset(-5),
    },
    {
      id: '00000000-0000-4000-8000-000000000603',
      company_id: DEMO_COMPANY_ID,
      shipment_id: DEMO_SHIP_2_ID,
      rule_id: 'R09',
      severity: 'warning',
      title: 'Invoice does not quote the LC number',
      detail: 'Linked LC is LC-2026-0457, but invoice.lc_number is blank. Confirm whether the bank requires the LC number printed on the invoice.',
      doc_a: DEMO_DOC_INV2_ID,
      field_a: 'invoice.lc_number',
      value_a: null,
      doc_b: DEMO_DOC_LC_ID,
      field_b: 'lc.lc_number',
      value_b: 'LC-2026-0457',
      status: 'open',
      created_at: isoTsOffset(-5),
    },
  ];

  const extractions: Record<string, unknown>[] = [
    {
      id: '00000000-0000-4000-8000-000000000701',
      company_id: DEMO_COMPANY_ID,
      document_id: DEMO_DOC_INV2_ID,
      is_current: true,
      raw_json: null,
      reviewed_json: {
        invoice_number: 'INV-2026/045',
        invoice_date: isoDateOffset(-1),
        currency: 'USD',
        total_amount: 52000,
        lc_number: null,
        seller_name: 'স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4471', '4472'],
        total_quantity: 6000,
        quantity_unit: 'PCS',
        incoterm: 'FOB Chattogram',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        country_of_origin: 'Bangladesh',
        line_items: [
          {
            description: '100% Cotton Men Crewneck Tee',
            style_number: 'ST-4471',
            hs_code: '6109.10',
            quantity: 3500,
            unit: 'PCS',
            unit_price: 8.5,
            amount: 29750,
          },
          {
            description: 'Cotton Blend Fleece Hoodie',
            style_number: 'ST-4472',
            hs_code: '6110.20',
            quantity: 2500,
            unit: 'PCS',
            unit_price: 8.9,
            amount: 22250,
          },
        ],
      },
      field_boxes: {
        invoice_number: { page: 1, x: 0.06, y: 0.12, w: 0.42, h: 0.04 },
        seller_name: { page: 1, x: 0.06, y: 0.16, w: 0.72, h: 0.045 },
        buyer_name: { page: 1, x: 0.06, y: 0.21, w: 0.56, h: 0.04 },
        total_quantity: { page: 1, x: 0.06, y: 0.29, w: 0.4, h: 0.04 },
        total_amount: { page: 1, x: 0.06, y: 0.33, w: 0.46, h: 0.04 },
      },
      warnings: ['lc_number was not printed on the invoice scan.'],
    },
    {
      id: '00000000-0000-4000-8000-000000000702',
      company_id: DEMO_COMPANY_ID,
      document_id: DEMO_DOC_PL2_ID,
      is_current: true,
      raw_json: {
        packing_list_number: 'PL-2026/045',
        packing_list_date: isoDateOffset(-1),
        invoice_number: 'INV-2026/045',
        exporter_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
        consignee_name: 'Northwind Retail GmbH',
        po_numbers: ['4471', '4472'],
        total_cartons: 198,
        total_quantity: 5940,
        quantity_unit: 'PCS',
        gross_weight_kg: 1920,
        net_weight_kg: 1740,
        total_cbm: 24.6,
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        carton_lines: [
          { style_number: 'ST-4471', quantity_pcs: 3440, gross_weight_kg: 1080, net_weight_kg: 980 },
          { style_number: 'ST-4472', quantity_pcs: 2500, gross_weight_kg: 840, net_weight_kg: 760 },
        ],
      },
      reviewed_json: null,
      field_boxes: {
        packing_list_number: { page: 1, x: 0.06, y: 0.12, w: 0.42, h: 0.04 },
        exporter_name: { page: 1, x: 0.06, y: 0.16, w: 0.68, h: 0.045 },
        total_quantity: { page: 1, x: 0.06, y: 0.25, w: 0.4, h: 0.04 },
        gross_weight_kg: { page: 1, x: 0.06, y: 0.29, w: 0.45, h: 0.04 },
      },
      warnings: ['total_quantity (5940 PCS) differs from linked Invoice (6000 PCS). Verify carton count.'],
    },
    {
      id: '00000000-0000-4000-8000-000000000703',
      company_id: DEMO_COMPANY_ID,
      document_id: DEMO_DOC_LC_ID,
      is_current: true,
      raw_json: null,
      reviewed_json: {
        lc_number: lc.lc_number,
        currency: lc.currency,
        amount: lc.amount,
        tolerance_plus_percent: lc.tol_plus,
        tolerance_minus_percent: lc.tol_minus,
        issue_date: lc.issue_date,
        expiry_date: lc.expiry_date,
        latest_shipment_date: lc.latest_shipment_date,
        presentation_period_days: lc.presentation_days,
        applicant_name: lc.applicant_name,
        beneficiary_name: lc.beneficiary_name,
        issuing_bank: lc.issuing_bank,
        advising_bank: lc.advising_bank,
        partial_shipments_allowed: true,
        transhipment_allowed: true,
        incoterm: lc.incoterm,
        port_of_loading: lc.port_of_loading,
        port_of_discharge: lc.port_of_discharge,
        required_documents: lc.required_documents,
      },
      field_boxes: {
        lc_number: { page: 1, x: 0.06, y: 0.12, w: 0.42, h: 0.04 },
        amount: { page: 1, x: 0.06, y: 0.16, w: 0.48, h: 0.04 },
      },
      warnings: [],
    },
  ];

  const bondEntry = {
    id: DEMO_BOND_ID,
    company_id: DEMO_COMPANY_ID,
    kind: 'ud',
    reference_no: 'SAMPLE-UD-001',
    issuer: 'BGMEA',
    material_description: '100% Cotton Single Jersey 180 GSM & Sewing Thread',
    allowed_qty: 10000,
    unit: 'KG',
    issue_date: isoDateOffset(-60),
    expiry_date: isoDateOffset(11),
    status: 'open',
    created_at: isoTsOffset(-120),
  };

  return {
    companies: [company],
    profiles: [
      { id: DEMO_USER_ID, full_name: 'Rafiqul Islam (Demo)', phone: '+880 1711-000000' },
      { id: DEMO_USER_2_ID, full_name: 'Nusrat Jahan', phone: '+880 1811-000000' },
    ],
    memberships: [
      {
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_ID,
        role: 'owner',
        created_at: isoTsOffset(-120),
        companies: company,
      },
      {
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_2_ID,
        role: 'admin',
        created_at: isoTsOffset(-72),
        companies: company,
      },
    ],
    invites: [],
    lcs: [lc],
    lc_balances: [
      {
        company_id: DEMO_COMPANY_ID,
        lc_id: DEMO_LC_ID,
        lc_number: lc.lc_number,
        currency: lc.currency,
        amount: 120000,
        tol_plus: 5,
        used: 130000,
        remaining: -10000,
        remaining_with_tolerance: -4000,
      },
    ],
    bond_entries: [bondEntry],
    bond_balances: [
      {
        company_id: DEMO_COMPANY_ID,
        bond_entry_id: DEMO_BOND_ID,
        used: 8000,
        remaining: 2000,
      },
    ],
    bond_utilizations: [
      {
        id: '00000000-0000-4000-8000-000000000801',
        company_id: DEMO_COMPANY_ID,
        bond_entry_id: DEMO_BOND_ID,
        shipment_id: DEMO_SHIP_1_ID,
        qty_used: 4800,
        used_on: isoDateOffset(-10),
        note: 'Fabric consumption for SAMPLE-SHIP-001',
        shipments: { reference: 'SAMPLE-SHIP-001' },
      },
      {
        id: '00000000-0000-4000-8000-000000000802',
        company_id: DEMO_COMPANY_ID,
        bond_entry_id: DEMO_BOND_ID,
        shipment_id: DEMO_SHIP_2_ID,
        qty_used: 3200,
        used_on: isoDateOffset(-2),
        note: 'Fabric consumption for SAMPLE-SHIP-002',
        shipments: { reference: 'SAMPLE-SHIP-002' },
      },
    ],
    shipments,
    documents: docs,
    extractions,
    discrepancies,
    alerts: [
      {
        id: '00000000-0000-4000-8000-000000000901',
        company_id: DEMO_COMPANY_ID,
        kind: 'errors_open',
        severity: 'error',
        shipment_id: DEMO_SHIP_2_ID,
        lc_id: null,
        bond_entry_id: null,
        due_date: isoDateOffset(5),
        message: 'SAMPLE-SHIP-002 has 2 open discrepancy errors (R03, R13) with ship date in 5 days.',
        read_at: null,
        created_at: isoTsOffset(-4),
      },
      {
        id: '00000000-0000-4000-8000-000000000902',
        company_id: DEMO_COMPANY_ID,
        kind: 'latest_shipment',
        severity: 'warning',
        shipment_id: null,
        lc_id: DEMO_LC_ID,
        bond_entry_id: null,
        due_date: isoDateOffset(9),
        message: 'LC-2026-0457 latest shipment date is in 9 days.',
        read_at: null,
        created_at: isoTsOffset(-12),
      },
      {
        id: '00000000-0000-4000-8000-000000000903',
        company_id: DEMO_COMPANY_ID,
        kind: 'bond_expiry',
        severity: 'warning',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: DEMO_BOND_ID,
        due_date: isoDateOffset(11),
        message: 'UD SAMPLE-UD-001 expires in 11 days (80% utilized).',
        read_at: null,
        created_at: isoTsOffset(-18),
      },
    ],
    audit_log: [
      {
        id: 101,
        company_id: DEMO_COMPANY_ID,
        entity: 'document',
        entity_id: DEMO_SHIP_2_ID,
        action: 'document.processed',
        after: { filename: 'PL-2026-045-photo.jpg' },
        created_at: isoTsOffset(-2),
      },
      {
        id: 102,
        company_id: DEMO_COMPANY_ID,
        entity: 'document',
        entity_id: DEMO_SHIP_2_ID,
        action: 'document.confirm',
        after: { invoice_number: 'INV-2026/045' },
        created_at: isoTsOffset(-5),
      },
      {
        id: 103,
        company_id: DEMO_COMPANY_ID,
        entity: 'shipment',
        entity_id: DEMO_SHIP_2_ID,
        action: 'shipment.create',
        after: { reference: 'SAMPLE-SHIP-002' },
        created_at: isoTsOffset(-8),
      },
      {
        id: 104,
        company_id: DEMO_COMPANY_ID,
        entity: 'document',
        entity_id: DEMO_LC_ID,
        action: 'document.confirm',
        after: { lc_number: 'LC-2026-0457' },
        created_at: isoTsOffset(-96),
      },
    ],
    usage_counters: [
      {
        company_id: DEMO_COMPANY_ID,
        month: monthStart,
        docs_processed: 5,
        shipments_created: 2,
      },
    ],
  };
}

class DemoQueryBuilder {
  private rows: Record<string, unknown>[];
  private headOnly = false;
  private wantSingle = false;
  private wantMaybeSingle = false;

  constructor(rows: Record<string, unknown>[]) {
    this.rows = rows.map((r) => ({ ...r }));
  }

  select(_cols?: string, opts?: { count?: string; head?: boolean }) {
    if (opts?.head) this.headOnly = true;
    return this;
  }

  eq(col: string, val: unknown) {
    this.rows = this.rows.filter((r) => r[col] === val);
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.rows = this.rows.filter((r) => vals.includes(r[col]));
    return this;
  }

  is(col: string, val: unknown) {
    this.rows = this.rows.filter((r) => (r[col] ?? null) === val);
    return this;
  }

  gt(col: string, val: string) {
    this.rows = this.rows.filter((r) => String(r[col] ?? '') > val);
    return this;
  }

  lt(col: string, val: string) {
    this.rows = this.rows.filter((r) => String(r[col] ?? '') < val);
    return this;
  }

  gte(col: string, val: string) {
    this.rows = this.rows.filter((r) => String(r[col] ?? '') >= val);
    return this;
  }

  or(expr: string) {
    // Handles patterns like "reference.ilike.%foo%,buyer_name.ilike.%foo%"
    const parts = expr.split(',');
    this.rows = this.rows.filter((row) =>
      parts.some((part) => {
        const match = part.trim().match(/^([^.]+)\.ilike\.%(.*)%$/i);
        if (!match) return false;
        const [, field, needle] = match;
        return String(row[field] ?? '')
          .toLowerCase()
          .includes(needle.toLowerCase());
      })
    );
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    const asc = opts?.ascending !== false;
    this.rows.sort((a, b) => {
      const av = String(a[col] ?? '');
      const bv = String(b[col] ?? '');
      return asc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return this;
  }

  limit(n: number) {
    this.rows = this.rows.slice(0, n);
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.rows = this.rows.map((r) => ({ ...r, ...patch }));
    return this;
  }

  insert(row: Record<string, unknown> | Record<string, unknown>[]) {
    const list = Array.isArray(row) ? row : [row];
    this.rows = list.map((r, i) => ({ id: r.id ?? `demo-new-${i}`, ...r }));
    return this;
  }

  upsert(row: Record<string, unknown>) {
    this.rows = [row];
    return this;
  }

  delete() {
    this.rows = [];
    return this;
  }

  single() {
    this.wantSingle = true;
    return this;
  }

  maybeSingle() {
    this.wantMaybeSingle = true;
    return this;
  }

  private resolveResult() {
    const count = this.rows.length;
    if (this.headOnly) {
      return { data: null, count, error: null };
    }
    if (this.wantSingle || this.wantMaybeSingle) {
      return { data: this.rows[0] ?? null, count, error: null };
    }
    return { data: this.rows, count, error: null };
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: ReturnType<DemoQueryBuilder['resolveResult']>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.resolveResult()).then(onfulfilled, onrejected);
  }
}

export function createDemoSupabaseClient(): SupabaseClient {
  const tables = buildDemoTables();

  const demoClient = {
    auth: {
      async getUser() {
        return {
          data: {
            user: {
              id: DEMO_USER_ID,
              email: DEMO_EMAIL,
              app_metadata: {},
              user_metadata: { full_name: 'Rafiqul Islam (Demo)' },
              aud: 'authenticated',
              created_at: new Date().toISOString(),
            },
          },
          error: null,
        };
      },
      async signOut() {
        return { error: null };
      },
    },
    from(table: string) {
      return new DemoQueryBuilder(tables[table] ?? []);
    },
    storage: {
      from() {
        return {
          async createSignedUrl(path: string) {
            if (path.includes(DEMO_DOC_PL2_ID)) {
              return {
                data: {
                  signedUrl: makePreviewSvgDataUrl('PACKING LIST · PL-2026/045', [
                    'Packing List No: PL-2026/045  |  Invoice: INV-2026/045',
                    'Exporter: স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)',
                    'Consignee: Northwind Retail GmbH, Hamburg',
                    'Total Quantity: 5,940 PCS  (198 Cartons)',
                    'Gross Weight: 1,920 KG  |  Net Weight: 1,740 KG',
                    'PO Numbers: 4471, 4472  |  Port: Chattogram -> Hamburg',
                  ]),
                },
                error: null,
              };
            }
            if (path.includes(DEMO_DOC_LC_ID)) {
              return {
                data: {
                  signedUrl: makePreviewSvgDataUrl('IRREVOCABLE LETTER OF CREDIT · MT700', [
                    'LC Number: LC-2026-0457  |  Currency: USD',
                    'Amount: USD 120,000.00  (Tolerance: +5% / -5%)',
                    'Applicant: Northwind Retail GmbH',
                    'Beneficiary: Sample Garments Ltd, Dhaka, Bangladesh',
                    'Incoterm: FOB Chattogram  |  Partial Shipments: Allowed',
                    'Required Docs: Commercial Invoice, Packing List, B/L',
                  ]),
                },
                error: null,
              };
            }
            return {
              data: {
                signedUrl: makePreviewSvgDataUrl('COMMERCIAL INVOICE · INV-2026/045', [
                  'Invoice No: INV-2026/045  |  PO: 4471, 4472',
                  'Exporter: স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd)',
                  'Buyer: Northwind Retail GmbH, Hamburg, Germany',
                  'Incoterm: FOB Chattogram  |  Origin: Bangladesh',
                  'Total Quantity: 6,000 PCS',
                  'Total Amount: USD 52,000.00  (LC Number: not quoted)',
                ]),
              },
              error: null,
            };
          },
        };
      },
    },
  };

  return demoClient as unknown as SupabaseClient;
}
