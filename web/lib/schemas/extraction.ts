import { z } from 'zod';

const nullableStr = z.string().nullable();
const nullableNum = z.number().finite().nullable();
const nullableInt = z.number().int().nullable();
const nullableBool = z.boolean().nullable();

export const InvoiceLineSchema = z.object({
  description: nullableStr,
  style_number: nullableStr,
  hs_code: nullableStr,
  quantity: nullableNum,
  unit: nullableStr,
  unit_price: nullableNum,
  amount: nullableNum,
});

export const InvoiceExtractionSchema = z.object({
  invoice_number: nullableStr,
  invoice_date: nullableStr,
  seller_name: nullableStr,
  seller_address: nullableStr,
  buyer_name: nullableStr,
  buyer_address: nullableStr,
  consignee_name: nullableStr,
  currency: nullableStr,
  total_amount: nullableNum,
  incoterm: nullableStr,
  payment_terms: nullableStr,
  lc_number: nullableStr,
  lc_date: nullableStr,
  po_numbers: z.array(z.string()),
  port_of_loading: nullableStr,
  port_of_discharge: nullableStr,
  country_of_origin: nullableStr,
  total_quantity: nullableNum,
  quantity_unit: nullableStr,
  line_items: z.array(InvoiceLineSchema),
  extraction_warnings: z.array(z.string()).default([]),
});

export const CartonLineSchema = z.object({
  carton_from: nullableInt,
  carton_to: nullableInt,
  style_number: nullableStr,
  color: nullableStr,
  quantity_pcs: nullableNum,
  gross_weight_kg: nullableNum,
  net_weight_kg: nullableNum,
});

export const PackingListExtractionSchema = z.object({
  packing_list_number: nullableStr,
  packing_list_date: nullableStr,
  invoice_number: nullableStr,
  exporter_name: nullableStr,
  consignee_name: nullableStr,
  po_numbers: z.array(z.string()),
  total_cartons: nullableInt,
  total_quantity: nullableNum,
  quantity_unit: nullableStr,
  gross_weight_kg: nullableNum,
  net_weight_kg: nullableNum,
  total_cbm: nullableNum,
  shipping_marks: nullableStr,
  port_of_loading: nullableStr,
  port_of_discharge: nullableStr,
  carton_lines: z.array(CartonLineSchema),
  extraction_warnings: z.array(z.string()).default([]),
});

export const RequiredDocSchema = z.object({
  document: nullableStr,
  originals: nullableInt,
  copies: nullableInt,
});

export const LetterOfCreditExtractionSchema = z.object({
  lc_number: nullableStr,
  form_of_credit: nullableStr,
  issue_date: nullableStr,
  expiry_date: nullableStr,
  expiry_place: nullableStr,
  latest_shipment_date: nullableStr,
  presentation_period_days: nullableInt,
  applicant_name: nullableStr,
  beneficiary_name: nullableStr,
  issuing_bank: nullableStr,
  advising_bank: nullableStr,
  currency: nullableStr,
  amount: nullableNum,
  tolerance_plus_percent: nullableNum,
  tolerance_minus_percent: nullableNum,
  partial_shipments_allowed: nullableBool,
  transhipment_allowed: nullableBool,
  port_of_loading: nullableStr,
  port_of_discharge: nullableStr,
  incoterm: nullableStr,
  goods_description: nullableStr,
  required_documents: z.array(RequiredDocSchema),
  additional_conditions: z.array(z.string()),
  extraction_warnings: z.array(z.string()).default([]),
});

export const BillOfLadingExtractionSchema = z.object({
  bl_number: nullableStr,
  bl_date: nullableStr,
  on_board_date: nullableStr,
  shipper_name: nullableStr,
  consignee_name: nullableStr,
  notify_party: nullableStr,
  vessel_name: nullableStr,
  voyage_number: nullableStr,
  port_of_loading: nullableStr,
  port_of_discharge: nullableStr,
  lc_number: nullableStr,
  po_numbers: z.array(z.string()).default([]),
  total_cartons: nullableInt,
  gross_weight_kg: nullableNum,
  container_numbers: z.array(z.string()).default([]),
  freight_terms: nullableStr,
  is_clean_on_board: nullableBool,
  extraction_warnings: z.array(z.string()).default([]),
});

export const UtilizationDeclarationExtractionSchema = z.object({
  ud_number: nullableStr,
  issue_date: nullableStr,
  expiry_date: nullableStr,
  issuer: nullableStr,
  exporter_name: nullableStr,
  lc_number: nullableStr,
  material_description: nullableStr,
  allowed_qty: nullableNum,
  unit: nullableStr,
  garment_qty: nullableNum,
  extraction_warnings: z.array(z.string()).default([]),
});

export type InvoiceExtraction = z.infer<typeof InvoiceExtractionSchema>;
export type PackingListExtraction = z.infer<typeof PackingListExtractionSchema>;
export type LetterOfCreditExtraction = z.infer<typeof LetterOfCreditExtractionSchema>;
export type BillOfLadingExtraction = z.infer<typeof BillOfLadingExtractionSchema>;
export type UtilizationDeclarationExtraction = z.infer<
  typeof UtilizationDeclarationExtractionSchema
>;
export type AnyExtraction =
  | InvoiceExtraction
  | PackingListExtraction
  | LetterOfCreditExtraction
  | BillOfLadingExtraction
  | UtilizationDeclarationExtraction;

export interface FieldBox {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
}

export function getExtractionSchema(docType: string) {
  switch (docType) {
    case 'invoice':
      return InvoiceExtractionSchema;
    case 'packing_list':
      return PackingListExtractionSchema;
    case 'letter_of_credit':
      return LetterOfCreditExtractionSchema;
    case 'bill_of_lading':
      return BillOfLadingExtractionSchema;
    case 'utilization_declaration':
      return UtilizationDeclarationExtractionSchema;
    default:
      return null;
  }
}

export function emptyExtractionFor(docType: string): Record<string, unknown> {
  if (docType === 'invoice') {
    return {
      invoice_number: null,
      invoice_date: null,
      seller_name: null,
      seller_address: null,
      buyer_name: null,
      buyer_address: null,
      consignee_name: null,
      currency: null,
      total_amount: null,
      incoterm: null,
      payment_terms: null,
      lc_number: null,
      lc_date: null,
      po_numbers: [],
      port_of_loading: null,
      port_of_discharge: null,
      country_of_origin: null,
      total_quantity: null,
      quantity_unit: 'PCS',
      line_items: [],
      extraction_warnings: [],
    };
  }
  if (docType === 'packing_list') {
    return {
      packing_list_number: null,
      packing_list_date: null,
      invoice_number: null,
      exporter_name: null,
      consignee_name: null,
      po_numbers: [],
      total_cartons: null,
      total_quantity: null,
      quantity_unit: 'PCS',
      gross_weight_kg: null,
      net_weight_kg: null,
      total_cbm: null,
      shipping_marks: null,
      port_of_loading: null,
      port_of_discharge: null,
      carton_lines: [],
      extraction_warnings: [],
    };
  }
  if (docType === 'bill_of_lading') {
    return {
      bl_number: null,
      bl_date: null,
      on_board_date: null,
      shipper_name: null,
      consignee_name: null,
      notify_party: null,
      vessel_name: null,
      voyage_number: null,
      port_of_loading: null,
      port_of_discharge: null,
      lc_number: null,
      po_numbers: [],
      total_cartons: null,
      gross_weight_kg: null,
      container_numbers: [],
      freight_terms: null,
      is_clean_on_board: true,
      extraction_warnings: [],
    };
  }
  if (docType === 'utilization_declaration') {
    return {
      ud_number: null,
      issue_date: null,
      expiry_date: null,
      issuer: 'BGMEA',
      exporter_name: null,
      lc_number: null,
      material_description: null,
      allowed_qty: null,
      unit: 'KG',
      garment_qty: null,
      extraction_warnings: [],
    };
  }
  return {
    lc_number: null,
    form_of_credit: null,
    issue_date: null,
    expiry_date: null,
    expiry_place: null,
    latest_shipment_date: null,
    presentation_period_days: null,
    applicant_name: null,
    beneficiary_name: null,
    issuing_bank: null,
    advising_bank: null,
    currency: null,
    amount: null,
    tolerance_plus_percent: null,
    tolerance_minus_percent: null,
    partial_shipments_allowed: null,
    transhipment_allowed: null,
    port_of_loading: null,
    port_of_discharge: null,
    incoterm: null,
    goods_description: null,
    required_documents: [],
    additional_conditions: [],
    extraction_warnings: [],
  };
}

/**
 * Validate required fields before confirming (Section 7.3).
 */
export function getMissingConfirmFields(
  docType: string,
  data: Record<string, unknown>
): string[] {
  const missing: string[] = [];
  const hasStr = (k: string) => typeof data[k] === 'string' && String(data[k]).trim().length > 0;
  const hasNum = (k: string) => typeof data[k] === 'number' && Number.isFinite(data[k] as number);

  if (docType === 'invoice') {
    if (!hasStr('invoice_number')) missing.push('invoice_number');
    if (!hasNum('total_amount')) missing.push('total_amount');
    if (!hasStr('currency')) missing.push('currency');
  } else if (docType === 'packing_list') {
    if (!hasNum('total_quantity')) missing.push('total_quantity');
  } else if (docType === 'letter_of_credit') {
    if (!hasStr('lc_number')) missing.push('lc_number');
    if (!hasNum('amount')) missing.push('amount');
    if (!hasStr('currency')) missing.push('currency');
    if (!hasStr('expiry_date')) missing.push('expiry_date');
  } else if (docType === 'bill_of_lading') {
    if (!hasStr('bl_number')) missing.push('bl_number');
  } else if (docType === 'utilization_declaration') {
    if (!hasStr('ud_number')) missing.push('ud_number');
    if (!hasNum('allowed_qty')) missing.push('allowed_qty');
  }
  return missing;
}

export function diffChangedFields(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown>
): string[] {
  const prev = before ?? {};
  const keys = new Set([...Object.keys(prev), ...Object.keys(after)]);
  const changed: string[] = [];
  for (const key of keys) {
    if (key === 'extraction_warnings') continue;
    if (JSON.stringify(prev[key] ?? null) !== JSON.stringify(after[key] ?? null)) {
      changed.push(key);
    }
  }
  return changed.sort();
}

export function containsBengali(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return /[\u0980-\u09FF]/.test(value);
}
