import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { buildOrderDocuments, OrderDocsError, type OrderLine } from '@/lib/orders/build-docs';
import { loadLcTerms } from '@/lib/orders/lc-terms';
import { isoDate } from '@/lib/orders/schema';
import { recheckShipment } from '@/lib/shipments/revalidate';

export const maxDuration = 60;

const IssueSchema = z.object({
  number: z.string().trim().min(1, 'Invoice number is required.').max(60),
  issued_on: isoDate,
});
const numberOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Freeze a new invoice + packing list version and run the checks on it. */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return apiError(400, 'invalid_id', 'Invalid order ID.');

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = IssueSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const { data: order } = await supabase.from('orders').select('*').eq('company_id', activeCompany.id).eq('id', id).maybeSingle();
  if (!order) return apiError(404, 'not_found', 'Order not found.');
  if (!order.shipment_id) return apiError(409, 'no_shipment', 'Link the order to a shipment before issuing documents.');

  const [{ data: lineRows }, { data: shipment }] = await Promise.all([
    supabase.from('order_lines').select('*').eq('company_id', activeCompany.id).eq('order_id', id).order('position', { ascending: true }),
    supabase.from('shipments').select('id, lc_id, status').eq('company_id', activeCompany.id).eq('id', order.shipment_id).maybeSingle(),
  ]);
  if (!shipment) return apiError(404, 'shipment_not_found', 'The linked shipment was not found.');
  if (shipment.status === 'shipped' || shipment.status === 'closed') {
    return apiError(409, 'already_shipped', 'This shipment has already left. Its documents can no longer be reissued here.');
  }
  if (order.lc_id && shipment.lc_id !== order.lc_id) {
    return apiError(409, 'lc_differs', 'The order and the shipment are linked to different LCs. Link both to the same LC first.');
  }

  const lc = shipment.lc_id ? await loadLcTerms(supabase, activeCompany.id, String(shipment.lc_id)) : null;
  if (lc?.currency && lc.currency.toUpperCase() !== String(order.currency).toUpperCase()) {
    return apiError(409, 'currency_differs', `The LC is in ${lc.currency}, but the order is in ${order.currency}.`);
  }

  const lines: OrderLine[] = (lineRows ?? []).map((l) => ({
    style_number: String(l.style_number),
    color: l.color ?? null,
    size: l.size ?? null,
    hs_code: l.hs_code ?? null,
    quantity: Number(l.quantity),
    unit_price: Number(l.unit_price),
    pcs_per_carton: numberOrNull(l.pcs_per_carton),
    net_kg_per_carton: numberOrNull(l.net_kg_per_carton),
    gross_kg_per_carton: numberOrNull(l.gross_kg_per_carton),
  }));

  let docs: ReturnType<typeof buildOrderDocuments>;
  try {
    docs = buildOrderDocuments({
      order: {
        po_number: String(order.po_number),
        buyer_name: String(order.buyer_name),
        buyer_address: order.buyer_address ?? null,
        goods_description: String(order.goods_description),
        currency: String(order.currency),
        unit_of_measure: String(order.unit_of_measure),
      },
      lines,
      lc,
      companyName: activeCompany.legal_name || activeCompany.name,
      number: parsed.data.number,
      issuedOn: parsed.data.issued_on,
    });
  } catch (err) {
    if (err instanceof OrderDocsError) return apiError(409, 'order_incomplete', err.message);
    throw err;
  }

  const db = await createWriteClient(supabase);
  const { data: issued, error } = await db.rpc('issue_order_documents', {
    p_company_id: activeCompany.id,
    p_order_id: id,
    p_user_id: user.id,
    p_number: parsed.data.number,
    p_issued_on: parsed.data.issued_on,
    p_invoice: docs.invoice,
    p_packing_list: docs.packing_list,
  });
  if (error || !Array.isArray(issued) || issued.length !== 2) {
    return apiError(500, 'issue_failed', 'Could not issue the documents.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'order.issue_documents',
    entity: 'order',
    entityId: id,
    after: { number: parsed.data.number, version: issued[0].version, total_amount: docs.invoice.total_amount },
  });
  const check = await recheckShipment(supabase, auth.ctx, String(shipment.id));

  return NextResponse.json(
    {
      issued: issued.map((d: Record<string, unknown>) => ({ id: d.id, kind: d.kind, version: d.version })),
      shipment_status: check?.shipment_status ?? null,
    },
    { status: 201 }
  );
}
