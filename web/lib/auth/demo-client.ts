import type { SupabaseClient } from '@supabase/supabase-js';
import { runDemoTradeRpc } from '@/lib/auth/demo-rpc';
import { DEMO_COMPANY_ID, DEMO_EMAIL, DEMO_USER_ID } from '@/lib/auth/demo';
import type {
  DemoOverlayDocument,
  DemoOverlayShipment,
  DemoOverlayState,
} from '@/lib/auth/demo-state';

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

type TableMap = Record<string, Record<string, unknown>[]>;

declare global {
  // eslint-disable-next-line no-var
  var __exportOpsDemoStores: Map<string, TableMap> | undefined;
}

/** Each demo session gets its own sandbox tables, so visitors on the same instance never see each other's changes. */
const SHARED_DEMO_SESSION = 'shared';
const MAX_DEMO_SESSIONS = 300;
const DEMO_STORE_KEY = Symbol.for('exportops.demoStore');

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

function buildDemoTables(): TableMap {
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
    preferred_locale: 'en',
    whatsapp_phone: '+8801711000000',
    whatsapp_alerts_enabled: true,
    email_digest_enabled: true,
    billing_email: 'accounts@samplegarments.bd',
    bin_vat_number: '001928374-0101',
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
      detail:
        'Commercial Invoice INV-2026/045 lists 6,000 PCS while Packing List lists 5,940 PCS (difference: 60 PCS).',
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
      detail:
        'Linked LC is LC-2026-0457, but invoice.lc_number is blank. Confirm whether the bank requires the LC number printed on the invoice.',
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
      id: '00000000-0000-4000-8000-000000000713',
      company_id: DEMO_COMPANY_ID,
      document_id: DEMO_DOC_INV1_ID,
      is_current: true,
      raw_json: null,
      reviewed_json: {
        invoice_number: 'INV-2026/041',
        invoice_date: isoDateOffset(-3),
        currency: 'USD',
        total_amount: 78000,
        lc_number: 'LC-2026-0457',
        seller_name: 'Sample Garments Ltd',
        buyer_name: 'Northwind Retail GmbH',
        po_numbers: ['4468', '4469'],
        total_quantity: 9000,
        quantity_unit: 'PCS',
        incoterm: 'FOB Chattogram',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        country_of_origin: 'Bangladesh',
        line_items: [],
        extraction_warnings: [],
      },
    },
    {
      id: '00000000-0000-4000-8000-000000000714',
      company_id: DEMO_COMPANY_ID,
      document_id: DEMO_DOC_PL1_ID,
      is_current: true,
      raw_json: null,
      reviewed_json: {
        packing_list_number: 'PL-2026/041',
        packing_list_date: isoDateOffset(-3),
        invoice_number: 'INV-2026/041',
        exporter_name: 'Sample Garments Ltd',
        consignee_name: 'Northwind Retail GmbH',
        po_numbers: ['4468', '4469'],
        total_quantity: 9000,
        quantity_unit: 'PCS',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        carton_lines: [],
        extraction_warnings: [],
      },
    },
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
          {
            style_number: 'ST-4471',
            quantity_pcs: 3440,
            gross_weight_kg: 1080,
            net_weight_kg: 980,
          },
          {
            style_number: 'ST-4472',
            quantity_pcs: 2500,
            gross_weight_kg: 840,
            net_weight_kg: 760,
          },
        ],
      },
      reviewed_json: null,
      field_boxes: {
        packing_list_number: { page: 1, x: 0.06, y: 0.12, w: 0.42, h: 0.04 },
        exporter_name: { page: 1, x: 0.06, y: 0.16, w: 0.68, h: 0.045 },
        total_quantity: { page: 1, x: 0.06, y: 0.25, w: 0.4, h: 0.04 },
        gross_weight_kg: { page: 1, x: 0.06, y: 0.29, w: 0.45, h: 0.04 },
      },
      warnings: [
        'total_quantity (5940 PCS) differs from linked Invoice (6000 PCS). Verify carton count.',
      ],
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
    lc_id: DEMO_LC_ID,
    status: 'open',
    created_at: isoTsOffset(-120),
  };

  const lcAmendments: Record<string, unknown>[] = [
    {
      id: '00000000-0000-4000-8000-000000000851',
      company_id: DEMO_COMPANY_ID,
      lc_id: DEMO_LC_ID,
      amendment_no: 1,
      changed_fields: {
        amount: { before: 110000, after: 120000 },
        latest_shipment_date: { before: isoDateOffset(2), after: isoDateOffset(9) },
      },
      source_document_id: DEMO_DOC_LC_ID,
      created_by: DEMO_USER_ID,
      created_at: isoTsOffset(-36),
    },
  ];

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
      },
      {
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_2_ID,
        role: 'admin',
        created_at: isoTsOffset(-72),
      },
    ],
    invites: [],
    lcs: [lc],
    lc_amendments: lcAmendments,
    bond_entries: [bondEntry],
    bond_utilizations: [
      {
        id: '00000000-0000-4000-8000-000000000801',
        company_id: DEMO_COMPANY_ID,
        bond_entry_id: DEMO_BOND_ID,
        shipment_id: DEMO_SHIP_1_ID,
        qty_used: 4800,
        amount_used: 78000,
        currency: 'USD',
        is_auto: false,
        used_on: isoDateOffset(-10),
        note: 'Fabric consumption for SAMPLE-SHIP-001',
      },
      {
        id: '00000000-0000-4000-8000-000000000802',
        company_id: DEMO_COMPANY_ID,
        bond_entry_id: DEMO_BOND_ID,
        shipment_id: DEMO_SHIP_2_ID,
        qty_used: 3200,
        amount_used: 52000,
        currency: 'USD',
        is_auto: false,
        used_on: isoDateOffset(-2),
        note: 'Fabric consumption for SAMPLE-SHIP-002',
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
        message:
          'SAMPLE-SHIP-002 has 2 open discrepancy errors (R03, R13) with ship date in 5 days.',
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
        user_id: null,
        entity: 'document',
        entity_id: DEMO_DOC_PL2_ID,
        action: 'document.processed',
        after: { filename: 'PL-2026-045-photo.jpg' },
        created_at: isoTsOffset(-2),
      },
      {
        id: 102,
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_ID,
        entity: 'document',
        entity_id: DEMO_DOC_INV2_ID,
        action: 'document.confirm',
        after: { invoice_number: 'INV-2026/045' },
        created_at: isoTsOffset(-5),
      },
      {
        id: 103,
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_2_ID,
        entity: 'shipment',
        entity_id: DEMO_SHIP_2_ID,
        action: 'shipment.create',
        after: { reference: 'SAMPLE-SHIP-002' },
        created_at: isoTsOffset(-8),
      },
      {
        id: 104,
        company_id: DEMO_COMPANY_ID,
        user_id: DEMO_USER_ID,
        entity: 'lc',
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
    plan_requests: [],
    billing_invoices: [
      {
        id: '00000000-0000-4000-8000-000000000901',
        company_id: DEMO_COMPANY_ID,
        invoice_number: 'EO-INV-202612-DEMO01',
        plan: 'starter',
        currency: 'BDT',
        amount: 15000,
        payment_method: 'bank_transfer',
        payment_reference: 'DEMO-PILOT-SAMPLE',
        gateway_tran_id: null,
        status: 'pending',
        notes: 'Sample proforma invoice for testing print/PDF output.',
        requested_by: DEMO_USER_ID,
        issued_at: isoTsOffset(-24 * 2),
        paid_at: null,
      },
    ],
  };
}

function getStore(sessionId: string = SHARED_DEMO_SESSION): TableMap {
  const stores = (globalThis.__exportOpsDemoStores ??= new Map<string, TableMap>());
  const existing = stores.get(sessionId);
  if (existing) {
    // Refresh recency so the least recently used sandbox is evicted first.
    stores.delete(sessionId);
    stores.set(sessionId, existing);
    return existing;
  }
  const created = buildDemoTables();
  stores.set(sessionId, created);
  while (stores.size > MAX_DEMO_SESSIONS) {
    const oldest = stores.keys().next().value;
    if (oldest === undefined) break;
    stores.delete(oldest);
  }
  return created;
}

/** Reset one session's sandbox, or every sandbox when no session is given. */
export function resetDemoTables(sessionId?: string): void {
  if (sessionId) {
    globalThis.__exportOpsDemoStores?.delete(sessionId);
  } else {
    globalThis.__exportOpsDemoStores?.clear();
  }
}

const SEEDED_SHIPMENT_IDS = new Set([DEMO_SHIP_1_ID, DEMO_SHIP_2_ID]);
const SEEDED_DOC_IDS = new Set([
  DEMO_DOC_LC_ID,
  DEMO_DOC_INV1_ID,
  DEMO_DOC_PL1_ID,
  DEMO_DOC_INV2_ID,
  DEMO_DOC_PL2_ID,
]);

export function hydrateDemoOverlay(overlay: DemoOverlayState | null, store: TableMap = getStore()): void {
  if (!overlay) return;

  for (const [id, status] of Object.entries(overlay.findings ?? {})) {
    const row = store.discrepancies.find((d) => d.id === id);
    if (!row) continue;
    row.status = status;
    if (status === 'open') {
      row.resolved_by = null;
      row.resolved_at = null;
    } else {
      row.resolved_by = row.resolved_by ?? DEMO_USER_ID;
      row.resolved_at = row.resolved_at ?? new Date().toISOString();
    }
  }

  for (const s of overlay.shipments) {
    const idx = store.shipments.findIndex((row) => row.id === s.id);
    const record: Record<string, unknown> = {
      id: s.id,
      company_id: DEMO_COMPANY_ID,
      reference: s.reference,
      buyer_name: s.buyer_name,
      po_numbers: s.po_numbers,
      lc_id: s.lc_id,
      status: s.status,
      port_of_loading: s.port_of_loading,
      port_of_discharge: s.port_of_discharge,
      planned_ship_date: s.planned_ship_date,
      notes: s.notes,
      manual_checklist: s.manual_checklist ?? {},
      created_at: s.created_at,
    };
    if (idx >= 0) {
      store.shipments[idx] = { ...store.shipments[idx], ...record };
    } else {
      store.shipments.unshift(record);
    }
  }

  for (const d of overlay.documents) {
    const idx = store.documents.findIndex((row) => row.id === d.id);
    const record: Record<string, unknown> = {
      id: d.id,
      company_id: DEMO_COMPANY_ID,
      shipment_id: d.shipment_id,
      doc_type: d.doc_type,
      status: d.status,
      original_filename: d.original_filename,
      storage_path: `${DEMO_COMPANY_ID}/${d.id}/original`,
      mime_type: d.mime_type,
      size_bytes: d.size_bytes,
      page_count: 1,
      error_message: null,
      created_at: d.created_at,
    };
    if (idx >= 0) {
      store.documents[idx] = { ...store.documents[idx], ...record };
    } else {
      store.documents.unshift(record);
    }
  }
}

/** Serialise a session's changes for the overlay cookie. Pass the request's demo client to pick its sandbox. */
export function exportDemoOverlay(client?: unknown): DemoOverlayState {
  const attached =
    client && typeof client === 'object' ? (client as Record<symbol, TableMap | undefined>)[DEMO_STORE_KEY] : undefined;
  const store: TableMap = attached ?? getStore();
  const shipments: DemoOverlayShipment[] = (store.shipments ?? [])
    .filter((s) => !SEEDED_SHIPMENT_IDS.has(String(s.id)))
    .map((s) => ({
      id: String(s.id),
      reference: String(s.reference ?? ''),
      buyer_name: (s.buyer_name as string | null) ?? null,
      po_numbers: Array.isArray(s.po_numbers) ? (s.po_numbers as string[]) : [],
      lc_id: (s.lc_id as string | null) ?? null,
      status: String(s.status ?? 'draft'),
      port_of_loading: (s.port_of_loading as string | null) ?? null,
      port_of_discharge: (s.port_of_discharge as string | null) ?? null,
      planned_ship_date: (s.planned_ship_date as string | null) ?? null,
      notes: s.notes ? String(s.notes).slice(0, 220) : null,
      manual_checklist: (s.manual_checklist as Record<string, boolean> | null) ?? {},
      created_at: String(s.created_at ?? new Date().toISOString()),
    }));

  const documents: DemoOverlayDocument[] = (store.documents ?? [])
    .filter((d) => !SEEDED_DOC_IDS.has(String(d.id)))
    .map((d) => ({
      id: String(d.id),
      shipment_id: (d.shipment_id as string | null) ?? null,
      doc_type: String(d.doc_type ?? 'invoice'),
      status: String(d.status ?? 'uploaded'),
      original_filename: String(d.original_filename ?? 'document.pdf').slice(0, 80),
      mime_type: String(d.mime_type ?? 'application/pdf'),
      size_bytes: Number(d.size_bytes ?? 0),
      created_at: String(d.created_at ?? new Date().toISOString()),
    }));

  const findings: Record<string, 'open' | 'acknowledged' | 'resolved'> = {};
  for (const d of store.discrepancies ?? []) {
    const status = String(d.status ?? 'open');
    if (status === 'acknowledged' || status === 'resolved') findings[String(d.id)] = status;
  }

  return { shipments, documents, findings };
}

/**
 * Dynamically hydrate views (`lc_balances`, `bond_balances`) and common PostgREST joins.
 */
function resolveTableRows(store: TableMap, table: string): Record<string, unknown>[] {
  if (table === 'lc_balances') {
    return (store.lcs ?? []).map((lc) => {
      const amount = Number(lc.amount ?? 0);
      const tolPlus = Number(lc.tol_plus ?? 0);
      const used = lc.id === DEMO_LC_ID ? 130000 : 0;
      const maxTol = amount * (1 + tolPlus / 100);
      return {
        company_id: lc.company_id,
        lc_id: lc.id,
        lc_number: lc.lc_number,
        currency: lc.currency ?? 'USD',
        amount,
        tol_plus: tolPlus,
        used,
        remaining: amount - used,
        remaining_with_tolerance: maxTol - used,
      };
    });
  }

  if (table === 'bond_balances') {
    const utils = store.bond_utilizations ?? [];
    return (store.bond_entries ?? []).map((b) => {
      const used = utils
        .filter((u) => u.bond_entry_id === b.id)
        .reduce((sum, u) => sum + Number(u.qty_used ?? 0), 0);
      const allowed = Number(b.allowed_qty ?? 0);
      return {
        company_id: b.company_id,
        bond_entry_id: b.id,
        used,
        remaining: allowed - used,
      };
    });
  }

  if (table === 'shipments') {
    const lcs = store.lcs ?? [];
    const docs = store.documents ?? [];
    return (store.shipments ?? []).map((s) => {
      const matchedLc = lcs.find((l) => l.id === s.lc_id) ?? null;
      return {
        ...s,
        // Embed the full LC row like PostgREST does, so pages selecting amount / expiry via the join see real values.
        lcs: matchedLc ? { ...matchedLc } : null,
        documents: docs.filter((d) => d.shipment_id === s.id),
      };
    });
  }

  if (table === 'memberships') {
    const companies = store.companies ?? [];
    return (store.memberships ?? []).map((m) => ({
      ...m,
      companies: companies.find((c) => c.id === m.company_id) ?? null,
    }));
  }

  if (table === 'bond_utilizations') {
    const ships = store.shipments ?? [];
    return (store.bond_utilizations ?? []).map((u) => {
      const s = ships.find((sh) => sh.id === u.shipment_id);
      return {
        ...u,
        shipments: s ? { reference: s.reference } : null,
      };
    });
  }

  return (store[table] ?? []).map((r) => ({ ...r }));
}

type Predicate = (row: Record<string, unknown>) => boolean;

function sqlLikeToRegex(pattern: string, caseInsensitive: boolean): RegExp {
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      out += pattern[i + 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i += 1;
    } else if (ch === '%') {
      out += '.*';
    } else if (ch === '_') {
      out += '.';
    } else {
      out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  out += '$';
  return new RegExp(out, caseInsensitive ? 'i' : '');
}

class DemoQueryBuilder {
  private store: TableMap;
  private table: string;
  private mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private predicates: Predicate[] = [];
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private sortCols: Array<{ col: string; asc: boolean }> = [];
  private maxRows: number | null = null;
  private headOnly = false;
  private wantSingle = false;
  private wantMaybeSingle = false;

  constructor(store: TableMap, table: string) {
    this.store = store;
    this.table = table;
  }

  select(_cols?: string, opts?: { count?: string; head?: boolean }) {
    if (opts?.head) this.headOnly = true;
    return this;
  }

  eq(col: string, val: unknown) {
    this.predicates.push((r) => r[col] === val);
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.predicates.push((r) => vals.includes(r[col]));
    return this;
  }

  is(col: string, val: unknown) {
    this.predicates.push((r) => (r[col] ?? null) === val);
    return this;
  }

  gt(col: string, val: string) {
    this.predicates.push((r) => String(r[col] ?? '') > val);
    return this;
  }

  lt(col: string, val: string) {
    this.predicates.push((r) => String(r[col] ?? '') < val);
    return this;
  }

  gte(col: string, val: string) {
    this.predicates.push((r) => String(r[col] ?? '') >= val);
    return this;
  }

  lte(col: string, val: string) {
    this.predicates.push((r) => String(r[col] ?? '') <= val);
    return this;
  }

  like(col: string, pattern: string) {
    const regex = sqlLikeToRegex(pattern, false);
    this.predicates.push((r) => regex.test(String(r[col] ?? '')));
    return this;
  }

  ilike(col: string, pattern: string) {
    const regex = sqlLikeToRegex(pattern, true);
    this.predicates.push((r) => regex.test(String(r[col] ?? '')));
    return this;
  }

  or(expr: string) {
    const keysetMatch = expr.match(
      /^created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.(\d+)\)$/
    );
    if (keysetMatch) {
      const [, tsLt, tsEq, idLtStr] = keysetMatch;
      const idLt = Number(idLtStr);
      this.predicates.push((row) => {
        const ts = String(row.created_at ?? '');
        if (ts < tsLt) return true;
        if (ts === tsEq) {
          const rowId = Number(row.id ?? 0);
          return Number.isFinite(rowId) ? rowId < idLt : String(row.id ?? '') < idLtStr;
        }
        return false;
      });
      return this;
    }

    const parts = expr.split(',');
    this.predicates.push((row) =>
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
    this.sortCols.push({ col, asc: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.maxRows = n;
    return this;
  }

  insert(row: Record<string, unknown> | Record<string, unknown>[]) {
    this.mode = 'insert';
    this.payload = row;
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.mode = 'update';
    this.payload = patch;
    return this;
  }

  upsert(row: Record<string, unknown>) {
    this.mode = 'upsert';
    this.payload = row;
    return this;
  }

  delete() {
    this.mode = 'delete';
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

  private matches(row: Record<string, unknown>): boolean {
    return this.predicates.every((p) => p(row));
  }

  private execute() {
    const nowIso = new Date().toISOString();
    let affected: Record<string, unknown>[] = [];

    if (this.mode === 'insert') {
      if (!this.store[this.table]) this.store[this.table] = [];
      const list = Array.isArray(this.payload)
        ? this.payload
        : this.payload
          ? [this.payload]
          : [];
      for (const item of list) {
        const defaultId =
          this.table === 'audit_log'
            ? (this.store.audit_log ?? []).reduce(
                (max, row) => Math.max(max, Number(row.id) || 0),
                100
              ) + 1
            : globalThis.crypto.randomUUID();
        const created: Record<string, unknown> = {
          id: item.id ?? defaultId,
          created_at: item.created_at ?? nowIso,
          ...item,
        };
        if (this.table === 'shipments' && !created.status) created.status = 'draft';
        if (this.table === 'bond_entries' && !created.status) created.status = 'open';
        if (this.table === 'lcs' && !created.status) created.status = 'open';
        this.store[this.table].unshift(created);
        affected.push({ ...created });
      }
    } else if (this.mode === 'update') {
      const target = this.store[this.table] ?? [];
      const patch = (this.payload as Record<string, unknown>) ?? {};
      for (let i = 0; i < target.length; i += 1) {
        if (this.matches(target[i])) {
          target[i] = { ...target[i], ...patch };
          affected.push({ ...target[i] });
        }
      }
    } else if (this.mode === 'upsert') {
      if (!this.store[this.table]) this.store[this.table] = [];
      const row = (this.payload as Record<string, unknown>) ?? {};
      const target = this.store[this.table];
      const existingIdx = target.findIndex(
        (r) =>
          (row.id && r.id === row.id) ||
          (this.table === 'usage_counters' &&
            r.company_id === row.company_id &&
            r.month === row.month) ||
          (this.table === 'lcs' &&
            r.company_id === row.company_id &&
            r.lc_number === row.lc_number) ||
          (this.table === 'bond_entries' &&
            r.company_id === row.company_id &&
            r.kind === row.kind &&
            r.reference_no === row.reference_no) ||
          (this.table === 'discrepancies' &&
            r.shipment_id === row.shipment_id &&
            r.fingerprint === row.fingerprint)
      );
      if (existingIdx >= 0) {
        target[existingIdx] = { ...target[existingIdx], ...row };
        affected.push({ ...target[existingIdx] });
      } else {
        const created: Record<string, unknown> = {
          id: row.id ?? globalThis.crypto.randomUUID(),
          created_at: row.created_at ?? nowIso,
          ...row,
        };
        target.unshift(created);
        affected.push({ ...created });
      }
    } else if (this.mode === 'delete') {
      const target = this.store[this.table] ?? [];
      const kept: Record<string, unknown>[] = [];
      for (const r of target) {
        if (this.matches(r)) affected.push({ ...r });
        else kept.push(r);
      }
      this.store[this.table] = kept;
    } else {
      affected = resolveTableRows(this.store, this.table).filter((r) => this.matches(r));
    }

    if (this.sortCols.length > 0) {
      const cols = this.sortCols;
      affected.sort((a, b) => {
        for (const { col, asc } of cols) {
          const rawA = a[col];
          const rawB = b[col];
          let cmp = 0;
          if (typeof rawA === 'number' && typeof rawB === 'number') {
            cmp = rawA - rawB;
          } else {
            cmp = String(rawA ?? '').localeCompare(String(rawB ?? ''));
          }
          if (cmp !== 0) return asc ? cmp : -cmp;
        }
        return 0;
      });
    }

    const count = affected.length;
    if (this.maxRows !== null) {
      affected = affected.slice(0, this.maxRows);
    }

    if (this.headOnly) {
      return { data: null, count, error: null };
    }
    if (this.wantSingle || this.wantMaybeSingle) {
      return { data: affected[0] ?? null, count, error: null };
    }
    return { data: affected, count, error: null };
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?:
      | ((value: ReturnType<DemoQueryBuilder['execute']>) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

export function createDemoSupabaseClient(overlay?: DemoOverlayState | null, sessionId?: string): SupabaseClient {
  const store = getStore(sessionId);
  if (overlay) {
    hydrateDemoOverlay(overlay, store);
  }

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
      return new DemoQueryBuilder(store, table);
    },
    async rpc(fn: string, params: Record<string, unknown> = {}) {
      const trade = runDemoTradeRpc(store, fn, params);
      if (trade) return trade;
      const nowIso = new Date().toISOString();
      if (fn === 'record_lc_amendment') {
        const companyId = String(params.p_company_id ?? '');
        const lcId = String(params.p_lc_id ?? '');
        const lcRow = (store.lcs ?? []).find((l) => l.id === lcId && l.company_id === companyId);
        if (!lcRow) {
          return { data: null, error: { message: 'lc not found in company' } };
        }
        if (!store.lc_amendments) store.lc_amendments = [];
        const maxNo = store.lc_amendments
          .filter((a) => a.lc_id === lcId)
          .reduce((m, a) => Math.max(m, Number(a.amendment_no ?? 0)), 0);
        const created = {
          id: globalThis.crypto.randomUUID(),
          company_id: companyId,
          lc_id: lcId,
          amendment_no: maxNo + 1,
          changed_fields: (params.p_changed_fields as Record<string, unknown>) ?? {},
          source_document_id: params.p_source_document_id ?? null,
          created_by: params.p_created_by ?? DEMO_USER_ID,
          created_at: nowIso,
        };
        store.lc_amendments.unshift(created);
        return { data: created, error: null };
      }

      if (fn === 'post_auto_ud_utilization') {
        const companyId = String(params.p_company_id ?? '');
        const bondId = String(params.p_bond_entry_id ?? '');
        const shipId = String(params.p_shipment_id ?? '');
        const qtyUsed = Math.round(Number(params.p_qty_used ?? 0) * 1000) / 1000;
        const amountUsed =
          params.p_amount_used !== null && params.p_amount_used !== undefined
            ? Math.round(Number(params.p_amount_used) * 100) / 100
            : null;
        const currency = params.p_currency ? String(params.p_currency) : null;
        const usedOn = String(params.p_used_on ?? nowIso.slice(0, 10));
        const note = params.p_note ? String(params.p_note) : null;

        const bond = (store.bond_entries ?? []).find(
          (b) => b.id === bondId && b.company_id === companyId && b.kind === 'ud'
        );
        if (!bond) return { data: [], error: null };

        if (!store.bond_utilizations) store.bond_utilizations = [];
        const existing = store.bond_utilizations.find(
          (u) =>
            u.company_id === companyId &&
            u.bond_entry_id === bondId &&
            u.shipment_id === shipId &&
            u.is_auto === true
        );

        let utilId: string;
        let created = false;
        let usedBefore = 0;

        if (existing) {
          usedBefore = store.bond_utilizations
            .filter((u) => u.bond_entry_id === bondId && u.id !== existing.id)
            .reduce((sum, u) => sum + Number(u.qty_used ?? 0), 0);
          existing.qty_used = qtyUsed;
          existing.amount_used = amountUsed;
          existing.currency = currency;
          existing.used_on = usedOn;
          existing.note = note;
          utilId = String(existing.id);
        } else {
          usedBefore = store.bond_utilizations
            .filter((u) => u.bond_entry_id === bondId)
            .reduce((sum, u) => sum + Number(u.qty_used ?? 0), 0);
          utilId = globalThis.crypto.randomUUID();
          store.bond_utilizations.unshift({
            id: utilId,
            company_id: companyId,
            bond_entry_id: bondId,
            shipment_id: shipId,
            qty_used: qtyUsed,
            amount_used: amountUsed,
            currency,
            used_on: usedOn,
            note,
            is_auto: true,
            created_by: params.p_actor_id ?? DEMO_USER_ID,
            created_at: nowIso,
          });
          created = true;
        }

        const allowedQty = Number(bond.allowed_qty ?? 0);
        const usedAfter = Math.round((usedBefore + qtyUsed) * 1000) / 1000;
        const remainingAfter = Math.round((allowedQty - usedAfter) * 1000) / 1000;
        return {
          data: [
            {
              utilization_id: utilId,
              created,
              allowed_qty: allowedQty,
              used_before: Math.round(usedBefore * 1000) / 1000,
              used_after: usedAfter,
              remaining_after: remainingAfter,
              exceeded: remainingAfter < 0,
              over_by: remainingAfter < 0 ? Math.round(-remainingAfter * 1000) / 1000 : 0,
              unit: String(bond.unit ?? 'KG'),
              reference_no: String(bond.reference_no ?? ''),
            },
          ],
          error: null,
        };
      }

      if (fn === 'reverse_auto_ud_utilization') {
        const companyId = String(params.p_company_id ?? '');
        const shipId = String(params.p_shipment_id ?? '');
        const removed: Record<string, unknown>[] = [];
        const kept: Record<string, unknown>[] = [];
        for (const u of store.bond_utilizations ?? []) {
          if (u.company_id === companyId && u.shipment_id === shipId && u.is_auto === true) {
            const bond = (store.bond_entries ?? []).find((b) => b.id === u.bond_entry_id);
            removed.push({
              utilization_id: u.id,
              bond_entry_id: u.bond_entry_id,
              qty_used: Number(u.qty_used ?? 0),
              amount_used: u.amount_used ?? null,
              reference_no: String(bond?.reference_no ?? ''),
              unit: String(bond?.unit ?? 'KG'),
            });
          } else {
            kept.push(u);
          }
        }
        store.bond_utilizations = kept;
        return { data: removed, error: null };
      }

      return { data: null, error: null };
    },
    storage: {
      from() {
        return {
          async createSignedUploadUrl() {
            return {
              data: { signedUrl: 'demo://upload', token: 'demo-token' },
              error: null,
            };
          },
          async download() {
            return {
              data: new Blob(['%PDF-1.4\n%Demo sandbox file'], { type: 'application/pdf' }),
              error: null,
            };
          },
          async createSignedUrl(path: string) {
            if (path.includes(DEMO_DOC_PL2_ID)) {
              return { data: { signedUrl: '/sample-docs/PL-02.pdf' }, error: null };
            }
            if (path.includes(DEMO_DOC_PL1_ID)) {
              return { data: { signedUrl: '/sample-docs/PL-01.pdf' }, error: null };
            }
            if (path.includes(DEMO_DOC_LC_ID)) {
              return { data: { signedUrl: '/sample-docs/LC-01.pdf' }, error: null };
            }
            if (path.includes(DEMO_DOC_INV1_ID)) {
              return { data: { signedUrl: '/sample-docs/INV-01.pdf' }, error: null };
            }
            if (path.includes(DEMO_DOC_INV2_ID)) {
              return { data: { signedUrl: '/sample-docs/INV-02.pdf' }, error: null };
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

  Object.defineProperty(demoClient, DEMO_STORE_KEY, { value: store, enumerable: false });
  return demoClient as unknown as SupabaseClient;
}
