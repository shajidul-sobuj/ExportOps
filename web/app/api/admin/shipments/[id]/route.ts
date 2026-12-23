import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { SHIPMENT_STATUSES } from '@/lib/documents/constants';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';
import {
  reverseAutoUdUtilizationForShipment,
  syncAutoUdUtilizationForShipment,
  validateShipmentUdQuantities,
} from '@/lib/bonds/ud-utilization';

const UuidSchema = z.string().uuid();

const PatchAdminShipmentSchema = z.object({
  status: z.enum(SHIPMENT_STATUSES).optional(),
  buyer_name: z.string().trim().max(160).nullable().optional(),
  planned_ship_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ship date must be YYYY-MM-DD.')
    .nullable()
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid shipment ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = PatchAdminShipmentSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('shipments')
    .select('id, company_id, reference, status, lc_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Shipment not found.');
  }

  const prevStatus = String(existing.status ?? 'draft');
  const plannedStatus = parsed.data.status !== undefined ? String(parsed.data.status) : prevStatus;
  if (
    plannedStatus !== prevStatus &&
    (plannedStatus === 'shipped' || (plannedStatus === 'closed' && prevStatus !== 'shipped'))
  ) {
    const udValidation = await validateShipmentUdQuantities({
      supabase: admin,
      companyId: String(existing.company_id),
      shipmentId: id,
      lcId: existing.lc_id ? String(existing.lc_id) : null,
    });
    if (!udValidation.ok) {
      return apiError(400, 'invalid_ud_quantity', udValidation.reason);
    }
  }

  const { data: updated, error } = await admin
    .from('shipments')
    .update(parsed.data)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'shipment_update_failed', 'Could not update shipment.');
  }

  await admin.from('audit_log').insert({
    company_id: existing.company_id,
    user_id: ctx.user.id,
    action: 'admin.shipment_override',
    entity: 'shipment',
    entity_id: id,
    before: { status: existing.status },
    after: parsed.data,
  });

  if (parsed.data.status && parsed.data.status !== existing.status) {
    const nextStatus = String(parsed.data.status);
    try {
      if (
        nextStatus === 'shipped' ||
        (nextStatus === 'closed' && prevStatus !== 'shipped')
      ) {
        await syncAutoUdUtilizationForShipment({
          supabase: admin,
          companyId: String(existing.company_id),
          shipmentId: id,
          shipmentReference: String(existing.reference ?? id),
          lcId: existing.lc_id ? String(existing.lc_id) : null,
          userId: ctx.user.id,
          isDemoMode: false,
        });
      } else if (
        prevStatus === 'shipped' ||
        prevStatus === 'closed' ||
        (prevStatus === 'ready_to_ship' && (nextStatus === 'draft' || nextStatus === 'in_progress'))
      ) {
        await reverseAutoUdUtilizationForShipment({
          supabase: admin,
          companyId: String(existing.company_id),
          shipmentId: id,
          userId: ctx.user.id,
          reason: `admin_status_${prevStatus}_to_${nextStatus}`,
          isDemoMode: false,
        });
      }
    } catch (udErr) {
      console.error('[api/admin/shipments/[id]] UD utilization sync failed', udErr);
      try {
        await admin
          .from('shipments')
          .update({ status: prevStatus })
          .eq('company_id', existing.company_id)
          .eq('id', id);
      } catch (rollbackErr) {
        console.error('[api/admin/shipments/[id]] Failed to restore previous shipment status', rollbackErr);
      }
      return apiError(
        500,
        'ud_utilization_failed',
        'Synchronizing automatic UD utilization failed; previous shipment status was restored.'
      );
    }

    await emitWorkspaceNotification({
      companyId: String(existing.company_id),
      kind: 'shipment_updated',
      severity: 'info',
      shipmentId: id,
      message: `Shipment ${existing.reference} status updated to ${parsed.data.status.replaceAll('_', ' ')}.`,
      client: admin,
    });
  }

  return NextResponse.json({ shipment: updated });
}
