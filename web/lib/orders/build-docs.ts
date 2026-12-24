import type { z } from 'zod';
import type { InvoiceExtractionSchema, PackingListExtractionSchema } from '@/lib/schemas/extraction';

export interface OrderLine {
  style_number: string;
  color: string | null;
  size: string | null;
  hs_code: string | null;
  quantity: number;
  unit_price: number;
  pcs_per_carton: number | null;
  net_kg_per_carton: number | null;
  gross_kg_per_carton: number | null;
}

export interface OrderHeader {
  po_number: string;
  buyer_name: string;
  buyer_address: string | null;
  goods_description: string;
  currency: string;
  unit_of_measure: string;
}

/** Terms copied from the confirmed LC. They win over the order and are locked on screen. */
export interface LcTerms {
  lc_number: string;
  issue_date: string | null;
  applicant_name: string | null;
  beneficiary_name: string | null;
  goods_description: string | null;
  incoterm: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
}

/** Thrown when an order cannot be turned into documents without guessing. */
export class OrderDocsError extends Error {}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** quantity x price in cents. Prices have up to 4 decimals, so multiply whole ten-thousandths. */
export function lineCents(quantity: number, unitPrice: number): number {
  return Math.round((quantity * Math.round(unitPrice * 10_000)) / 100);
}

export function buildTotals(lines: OrderLine[]) {
  if (lines.length === 0) throw new OrderDocsError('Add at least one order line.');
  let cents = 0;
  let pcs = 0;
  let cartons = 0;
  let net = 0;
  let gross = 0;
  const cartonLines = lines.map((l) => {
    if (!l.pcs_per_carton || l.net_kg_per_carton === null || l.gross_kg_per_carton === null) {
      throw new OrderDocsError(`${l.style_number}: enter pieces per carton and carton weights.`);
    }
    // A part carton needs a person to enter its weight, so refuse to guess.
    if (l.quantity % l.pcs_per_carton !== 0) {
      throw new OrderDocsError(`${l.style_number}: ${l.quantity} pcs does not fill whole cartons of ${l.pcs_per_carton}.`);
    }
    if (l.gross_kg_per_carton < l.net_kg_per_carton) {
      throw new OrderDocsError(`${l.style_number}: gross weight is below net weight.`);
    }
    const n = l.quantity / l.pcs_per_carton;
    const amountCents = lineCents(l.quantity, l.unit_price);
    const row = {
      ...l,
      amount: amountCents / 100,
      carton_from: cartons + 1,
      carton_to: cartons + n,
      net_weight_kg: round3(n * l.net_kg_per_carton),
      gross_weight_kg: round3(n * l.gross_kg_per_carton),
    };
    cartons += n;
    pcs += l.quantity;
    cents += amountCents;
    net += row.net_weight_kg;
    gross += row.gross_weight_kg;
    return row;
  });
  return {
    cartonLines,
    total_quantity: pcs,
    total_cartons: cartons,
    total_amount: cents / 100,
    net_weight_kg: round3(net),
    gross_weight_kg: round3(gross),
  };
}

/** Both documents from one order record, in the same shape as a confirmed extraction. */
export function buildOrderDocuments(input: {
  order: OrderHeader;
  lines: OrderLine[];
  lc: LcTerms | null;
  companyName: string;
  number: string;
  issuedOn: string;
}): { invoice: z.infer<typeof InvoiceExtractionSchema>; packing_list: z.infer<typeof PackingListExtractionSchema> } {
  const { order, lines, lc, number, issuedOn } = input;
  const totals = buildTotals(lines);
  const seller = lc?.beneficiary_name || input.companyName;
  const buyer = lc?.applicant_name || order.buyer_name;
  const goods = lc?.goods_description || order.goods_description;
  const ports = { port_of_loading: lc?.port_of_loading ?? null, port_of_discharge: lc?.port_of_discharge ?? null };

  return {
    invoice: {
      invoice_number: number,
      invoice_date: issuedOn,
      seller_name: seller,
      seller_address: null,
      buyer_name: buyer,
      buyer_address: order.buyer_address,
      consignee_name: buyer,
      currency: order.currency,
      total_amount: totals.total_amount,
      incoterm: lc?.incoterm ?? null,
      payment_terms: null,
      lc_number: lc?.lc_number ?? null,
      lc_date: lc?.issue_date ?? null,
      po_numbers: [order.po_number],
      ...ports,
      country_of_origin: 'Bangladesh',
      total_quantity: totals.total_quantity,
      quantity_unit: order.unit_of_measure,
      line_items: totals.cartonLines.map((l) => ({
        description: [goods, l.color, l.size].filter(Boolean).join(', '),
        style_number: l.style_number,
        hs_code: l.hs_code,
        quantity: l.quantity,
        unit: order.unit_of_measure,
        unit_price: l.unit_price,
        amount: l.amount,
      })),
      extraction_warnings: [],
    },
    packing_list: {
      packing_list_number: number,
      packing_list_date: issuedOn,
      invoice_number: number,
      exporter_name: seller,
      consignee_name: buyer,
      po_numbers: [order.po_number],
      total_cartons: totals.total_cartons,
      total_quantity: totals.total_quantity,
      quantity_unit: order.unit_of_measure,
      gross_weight_kg: totals.gross_weight_kg,
      net_weight_kg: totals.net_weight_kg,
      total_cbm: null,
      shipping_marks: null,
      ...ports,
      carton_lines: totals.cartonLines.map((l) => ({
        carton_from: l.carton_from,
        carton_to: l.carton_to,
        style_number: l.style_number,
        color: [l.color, l.size].filter(Boolean).join(' / ') || null,
        quantity_pcs: l.quantity,
        gross_weight_kg: l.gross_weight_kg,
        net_weight_kg: l.net_weight_kg,
      })),
      extraction_warnings: [],
    },
  };
}
