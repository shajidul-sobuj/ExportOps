import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { SaveOrderSchema } from '@/lib/orders/schema';

/** Shared by POST /api/orders (orderId null) and PUT /api/orders/[id]. */
export async function saveOrder(request: NextRequest, orderId: string | null) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = SaveOrderSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid order.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const { lines, ...order } = parsed.data;

  for (const [table, id] of [['shipments', order.shipment_id], ['lcs', order.lc_id]] as const) {
    if (!id) continue;
    const { data: row } = await supabase.from(table).select('id').eq('company_id', activeCompany.id).eq('id', id).maybeSingle();
    if (!row) return apiError(404, 'link_not_found', 'The linked shipment or LC was not found in your company.');
  }

  const db = await createWriteClient(supabase);
  const { data, error } = await db.rpc('save_order', {
    p_company_id: activeCompany.id,
    p_order_id: orderId,
    p_order: order,
    p_lines: lines.map((l, position) => ({ ...l, position })),
  });
  if (error?.code === '23505') return apiError(409, 'duplicate_po', 'An order with this PO number already exists.');
  if (error?.code === 'P0002') return apiError(404, 'not_found', 'Order not found.');
  if (error || !data) return apiError(500, 'order_save_failed', 'Could not save the order.');

  const id = String(data);
  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: orderId ? 'order.update' : 'order.create',
    entity: 'order',
    entityId: id,
    after: { ...order, line_count: lines.length },
  });
  return NextResponse.json({ id }, { status: orderId ? 200 : 201 });
}
