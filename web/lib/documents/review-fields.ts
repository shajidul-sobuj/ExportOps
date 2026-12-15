/** Review Studio field schema per document type (IMPLEMENTATION.md §5 schemas, §7.3) and its visual grouping. */

export interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'integer' | 'date' | 'boolean' | 'textarea' | 'csv_list';
  requiredForConfirm?: boolean;
}

export const FIELD_SPECS: Record<string, FieldSpec[]> = {
  invoice: [
    { key: 'invoice_number', label: 'Invoice Number', kind: 'text', requiredForConfirm: true },
    { key: 'invoice_date', label: 'Invoice Date', kind: 'date' },
    { key: 'currency', label: 'Currency (ISO)', kind: 'text', requiredForConfirm: true },
    { key: 'total_amount', label: 'Total Amount', kind: 'number', requiredForConfirm: true },
    { key: 'lc_number', label: 'LC Number', kind: 'text' },
    { key: 'lc_date', label: 'LC Date', kind: 'date' },
    { key: 'seller_name', label: 'Seller / Exporter', kind: 'text' },
    { key: 'seller_address', label: 'Seller Address', kind: 'textarea' },
    { key: 'buyer_name', label: 'Buyer / Applicant', kind: 'text' },
    { key: 'buyer_address', label: 'Buyer Address', kind: 'textarea' },
    { key: 'consignee_name', label: 'Consignee', kind: 'text' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'total_quantity', label: 'Total Quantity', kind: 'number' },
    { key: 'quantity_unit', label: 'Quantity Unit', kind: 'text' },
    { key: 'incoterm', label: 'Incoterm', kind: 'text' },
    { key: 'payment_terms', label: 'Payment Terms', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'country_of_origin', label: 'Country of Origin', kind: 'text' },
  ],
  packing_list: [
    { key: 'packing_list_number', label: 'Packing List Number', kind: 'text' },
    { key: 'packing_list_date', label: 'Packing List Date', kind: 'date' },
    { key: 'invoice_number', label: 'Invoice Number', kind: 'text' },
    { key: 'exporter_name', label: 'Exporter Name', kind: 'text' },
    { key: 'consignee_name', label: 'Consignee Name', kind: 'text' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'total_cartons', label: 'Total Cartons', kind: 'integer' },
    { key: 'total_quantity', label: 'Total Quantity', kind: 'number', requiredForConfirm: true },
    { key: 'quantity_unit', label: 'Quantity Unit', kind: 'text' },
    { key: 'gross_weight_kg', label: 'Gross Weight (kg)', kind: 'number' },
    { key: 'net_weight_kg', label: 'Net Weight (kg)', kind: 'number' },
    { key: 'total_cbm', label: 'Total CBM', kind: 'number' },
    { key: 'shipping_marks', label: 'Shipping Marks', kind: 'textarea' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
  ],
  letter_of_credit: [
    { key: 'lc_number', label: 'LC Number', kind: 'text', requiredForConfirm: true },
    { key: 'form_of_credit', label: 'Form of Credit', kind: 'text' },
    { key: 'currency', label: 'Currency (ISO)', kind: 'text', requiredForConfirm: true },
    { key: 'amount', label: 'LC Amount', kind: 'number', requiredForConfirm: true },
    { key: 'tolerance_plus_percent', label: 'Tolerance + (%)', kind: 'number' },
    { key: 'tolerance_minus_percent', label: 'Tolerance - (%)', kind: 'number' },
    { key: 'issue_date', label: 'Issue Date', kind: 'date' },
    { key: 'expiry_date', label: 'Expiry Date', kind: 'date', requiredForConfirm: true },
    { key: 'expiry_place', label: 'Expiry Place', kind: 'text' },
    { key: 'latest_shipment_date', label: 'Latest Shipment Date', kind: 'date' },
    { key: 'presentation_period_days', label: 'Presentation Period (days)', kind: 'integer' },
    { key: 'applicant_name', label: 'Applicant (Buyer)', kind: 'text' },
    { key: 'beneficiary_name', label: 'Beneficiary (Exporter)', kind: 'text' },
    { key: 'issuing_bank', label: 'Issuing Bank', kind: 'text' },
    { key: 'advising_bank', label: 'Advising Bank', kind: 'text' },
    { key: 'partial_shipments_allowed', label: 'Partial Shipments Allowed', kind: 'boolean' },
    { key: 'transhipment_allowed', label: 'Transhipment Allowed', kind: 'boolean' },
    { key: 'incoterm', label: 'Incoterm', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'goods_description', label: 'Goods Description', kind: 'textarea' },
  ],
  bill_of_lading: [
    { key: 'bl_number', label: 'B/L or AWB Number', kind: 'text', requiredForConfirm: true },
    { key: 'bl_date', label: 'B/L Issue Date', kind: 'date' },
    { key: 'on_board_date', label: 'Shipped On-Board Date', kind: 'date' },
    { key: 'lc_number', label: 'LC Number', kind: 'text' },
    { key: 'shipper_name', label: 'Shipper / Exporter', kind: 'text' },
    { key: 'consignee_name', label: 'Consignee', kind: 'text' },
    { key: 'notify_party', label: 'Notify Party', kind: 'text' },
    { key: 'vessel_name', label: 'Vessel / Carrier', kind: 'text' },
    { key: 'voyage_number', label: 'Voyage / Flight No.', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'total_cartons', label: 'Total Cartons / Packages', kind: 'integer' },
    { key: 'gross_weight_kg', label: 'Gross Weight (kg)', kind: 'number' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'container_numbers', label: 'Container Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'freight_terms', label: 'Freight Terms (Collect / Prepaid)', kind: 'text' },
    { key: 'is_clean_on_board', label: 'Clean On Board (No Clauses)', kind: 'boolean' },
  ],
  utilization_declaration: [
    { key: 'ud_number', label: 'UD Reference Number', kind: 'text', requiredForConfirm: true },
    { key: 'issuer', label: 'Issuer (BGMEA / BKMEA)', kind: 'text' },
    { key: 'issue_date', label: 'UD Issue Date', kind: 'date' },
    { key: 'expiry_date', label: 'UD Expiry Date', kind: 'date' },
    { key: 'lc_number', label: 'Linked Master LC Number', kind: 'text' },
    { key: 'exporter_name', label: 'Exporter / Factory Name', kind: 'text' },
    { key: 'material_description', label: 'Raw Material Description', kind: 'textarea' },
    { key: 'allowed_qty', label: 'Allowed Raw Material Qty', kind: 'number', requiredForConfirm: true },
    { key: 'unit', label: 'Unit (KG / YDS / MTR)', kind: 'text' },
    { key: 'garment_qty', label: 'Export Garment Quantity', kind: 'number' },
  ],
};

export const FIELD_SECTIONS: Record<string, { title: string; keys: string[] }[]> = {
  invoice: [
    { title: 'Reference', keys: ['invoice_number', 'invoice_date', 'lc_number', 'lc_date', 'po_numbers'] },
    { title: 'Amount and quantity', keys: ['currency', 'total_amount', 'total_quantity', 'quantity_unit', 'incoterm', 'payment_terms'] },
    { title: 'Parties', keys: ['seller_name', 'buyer_name', 'consignee_name', 'seller_address', 'buyer_address'] },
    { title: 'Route', keys: ['port_of_loading', 'port_of_discharge', 'country_of_origin'] },
  ],
  packing_list: [
    { title: 'Reference', keys: ['packing_list_number', 'packing_list_date', 'invoice_number', 'po_numbers'] },
    { title: 'Parties', keys: ['exporter_name', 'consignee_name'] },
    { title: 'Quantities and weights', keys: ['total_cartons', 'total_quantity', 'quantity_unit', 'total_cbm', 'gross_weight_kg', 'net_weight_kg'] },
    { title: 'Shipping', keys: ['port_of_loading', 'port_of_discharge', 'shipping_marks'] },
  ],
  letter_of_credit: [
    { title: 'Credit', keys: ['lc_number', 'form_of_credit', 'currency', 'amount', 'tolerance_plus_percent', 'tolerance_minus_percent'] },
    { title: 'Dates', keys: ['issue_date', 'expiry_date', 'expiry_place', 'latest_shipment_date', 'presentation_period_days'] },
    { title: 'Parties and banks', keys: ['applicant_name', 'beneficiary_name', 'issuing_bank', 'advising_bank'] },
    { title: 'Shipment terms', keys: ['partial_shipments_allowed', 'transhipment_allowed', 'incoterm', 'port_of_loading', 'port_of_discharge', 'goods_description'] },
  ],
  bill_of_lading: [
    { title: 'Reference', keys: ['bl_number', 'bl_date', 'on_board_date', 'lc_number', 'po_numbers'] },
    { title: 'Parties', keys: ['shipper_name', 'consignee_name', 'notify_party'] },
    { title: 'Carriage', keys: ['vessel_name', 'voyage_number', 'port_of_loading', 'port_of_discharge', 'freight_terms', 'is_clean_on_board', 'container_numbers'] },
    { title: 'Cargo', keys: ['total_cartons', 'gross_weight_kg'] },
  ],
  utilization_declaration: [
    { title: 'Reference', keys: ['ud_number', 'issuer', 'issue_date', 'expiry_date', 'lc_number'] },
    { title: 'Exporter and materials', keys: ['exporter_name', 'allowed_qty', 'unit', 'garment_qty', 'material_description'] },
  ],
};

/** Groups a doc type's field specs into titled sections; any spec not listed lands in "Other". */
export function buildSections(docType: string, specs: FieldSpec[]) {
  const byKey = new Map(specs.map((s) => [s.key, s]));
  const used = new Set<string>();
  const out: { id: string; title: string; specs: FieldSpec[] }[] = [];
  for (const sec of FIELD_SECTIONS[docType] ?? []) {
    const secSpecs = sec.keys.map((k) => byKey.get(k)).filter((s): s is FieldSpec => Boolean(s));
    secSpecs.forEach((s) => used.add(s.key));
    if (secSpecs.length > 0) out.push({ id: sec.title.toLowerCase().replace(/\W+/g, '-'), title: sec.title, specs: secSpecs });
  }
  const rest = specs.filter((s) => !used.has(s.key));
  if (rest.length > 0) out.push({ id: 'other', title: out.length > 0 ? 'Other' : 'Fields', specs: rest });
  return out;
}
