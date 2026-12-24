import { z } from 'zod';

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => v || null);

export const OrderLineSchema = z.object({
  style_number: z.string().trim().min(1, 'Every line needs a style number.').max(80),
  color: optionalText(80),
  size: optionalText(40),
  hs_code: optionalText(20),
  quantity: z.number().int().positive('Quantity must be above zero.').max(100_000_000),
  unit_price: z.number().min(0).max(1_000_000).refine((n) => Math.abs(n * 1e4 - Math.round(n * 1e4)) < 1e-6, 'Unit price can have at most 4 decimals.'),
  pcs_per_carton: z.number().int().positive().max(100_000).nullable(),
  net_kg_per_carton: z.number().min(0).max(99_999).nullable(),
  gross_kg_per_carton: z.number().min(0).max(99_999).nullable(),
});

export const SaveOrderSchema = z.object({
  shipment_id: z.string().uuid().nullable(),
  lc_id: z.string().uuid().nullable(),
  po_number: z.string().trim().min(1, 'PO number is required.').max(60),
  buyer_name: z.string().trim().min(1, 'Buyer name is required.').max(200),
  buyer_address: optionalText(500),
  goods_description: z.string().trim().min(1, 'Goods description is required.').max(1000),
  currency: z.string().trim().length(3, 'Currency must be a 3-letter code.').transform((c) => c.toUpperCase()),
  unit_of_measure: z.string().trim().min(1).max(20).default('PCS'),
  lines: z.array(OrderLineSchema).min(1, 'Add at least one order line.').max(500),
});
export type SaveOrderInput = z.infer<typeof SaveOrderSchema>;

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates must be YYYY-MM-DD.')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, 'That date does not exist.');
