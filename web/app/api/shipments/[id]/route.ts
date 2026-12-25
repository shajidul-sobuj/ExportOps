import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { recheckShipment, revalidateOrHold } from '@/lib/shipments/revalidate';
import { canManageMembers } from '@/lib/auth/roles';
import { createWriteClient } from '@/lib/supabase/write';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { SHIPMENT_STATUSES } from '@/lib/documents/constants';
import { apiError } from '@/lib/api/response';
import { exportDemoOverlay } from '@/lib/auth/demo-client';
import { attachDemoOverlayCookie } from '@/lib/auth/demo-state';
import { readJsonBody } from '@/lib/api/read-json';
import {
  reverseAutoUdUtilizationForShipment,
  syncAutoUdUtilizationForShipment,
  validateShipmentUdQuantities,
} from '@/lib/bonds/ud-utilization';

const UuidSchema = z.string().uuid();

const PatchShipmentSchema = z.object({
  buyer_name: z.string().trim().max(160).nullable().optional(),
  po_numbers: z.array(z.string().trim().min(1).max(60)).optional(),
  lc_id: z.string().uuid().nullable().optional(),
  port_of_loading: z.string().trim().max(120).nullable().optional(),
  port_of_discharge: z.string().trim().max(120).nullable().optional(),
  planned_ship_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Planned ship date must be YYYY-MM-DD.')
    .nullable()
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(SHIPMENT_STATUSES).optional(),
  manual_checklist: z.record(z.boolean()).optional(),
  open_account: z.boolean().optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid shipment ID.');
  }

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: shipment, error } = await supabase
    .from('shipments')
    .select('*, lcs ( id, lc_number, currency, amount, expiry_date )')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return apiError(500, 'shipment_fetch_failed', 'Could not load shipment.');
  }
  if (!shipment) {
    return apiError(404, 'not_found', 'Shipment not found.');
  }

  const { data: documents } = await supabase
    .from('documents')
    .select(
      'id, doc_type, status, original_filename, mime_type, size_bytes, page_count, error_message, created_at, processed_at'
    )
    .eq('company_id', activeCompany.id)
    .eq('shipment_id', id)
    .order('created_at', { ascending: false });

  return NextResponse.json({ shipment, documents: documents ?? [] });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin', 'member'] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid shipment ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = PatchShipmentSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { user, activeCompany, role } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('shipments')
    .select('*')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Shipment not found.');
  }

  // "No LC" is a decision, not the absence of one: it selects the lighter open-account rules.
  if (parsed.data.open_account !== undefined && parsed.data.open_account !== Boolean(existing.open_account)) {
    if (!canManageMembers(role)) {
      return apiError(403, 'forbidden', 'Only an owner or admin can change the open-account setting.');
    }
    if (parsed.data.open_account && (existing.lc_id || parsed.data.lc_id)) {
      return apiError(409, 'has_lc', 'A shipment with a linked LC cannot be open account.');
    }
  }

  // Dropping or swapping the LC changes which rules apply, so it is not a member's decision.
  if (existing.lc_id && parsed.data.lc_id !== undefined && parsed.data.lc_id !== existing.lc_id) {
    if (!canManageMembers(role)) {
      return apiError(403, 'forbidden', 'Only an owner or admin can change or remove the linked LC.');
    }
    const { data: tracked, error: trackedErr } = await supabase
      .from('submissions')
      .select('id')
      .eq('company_id', activeCompany.id)
      .eq('shipment_id', id)
      .maybeSingle();
    if (trackedErr) return apiError(500, 'shipment_update_failed', 'Could not update shipment.');
    if (tracked) {
      return apiError(409, 'already_tracked', 'This shipment is already in the payment tracker, so its LC can no longer be changed.');
    }
  }

  if (parsed.data.lc_id) {
    const { data: lcRow } = await supabase
      .from('lcs')
      .select('id')
      .eq('company_id', activeCompany.id)
      .eq('id', parsed.data.lc_id)
      .maybeSingle();
    if (!lcRow) {
      return apiError(404, 'lc_not_found', 'Linked LC was not found in your company.');
    }
  }

  const prevStatus = String(existing.status ?? 'draft');
  const plannedStatus = parsed.data.status !== undefined ? String(parsed.data.status) : prevStatus;
  // "Ready" is computed by the rule engine, and only a ready shipment can be shipped.
  if (!auth.ctx.isDemoMode && plannedStatus !== prevStatus) {
    if (plannedStatus === 'ready_to_ship') {
      return apiError(409, 'status_is_computed', 'Ready to ship is set by the checks. Re-run the checks instead.');
    }
    if (
      parsed.data.lc_id !== undefined ||
      parsed.data.open_account !== undefined ||
      parsed.data.planned_ship_date !== undefined ||
      parsed.data.manual_checklist !== undefined
    ) {
      return apiError(400, 'separate_status_change', 'Save shipment details first, then change the status.');
    }
    // A closed shipment may have been closed without ever being ready, so it is reopened via in_progress.
    // Open-account shipments have no LC to pass, so they are held to "no open findings" below instead.
    if (plannedStatus === 'shipped' && existing.lc_id && prevStatus !== 'ready_to_ship') {
      return apiError(409, 'not_ready', 'Clear or acknowledge every open finding before marking this shipment shipped.');
    }
  }
  if (
    plannedStatus !== prevStatus &&
    (plannedStatus === 'shipped' || (plannedStatus === 'closed' && prevStatus !== 'shipped'))
  ) {
    const nextLcId =
      parsed.data.lc_id !== undefined
        ? (parsed.data.lc_id ? String(parsed.data.lc_id) : null)
        : (existing.lc_id ? String(existing.lc_id) : null);
    const udValidation = await validateShipmentUdQuantities({
      supabase,
      companyId: activeCompany.id,
      shipmentId: id,
      lcId: nextLcId,
    });
    if (!udValidation.ok) {
      return apiError(400, 'invalid_ud_quantity', udValidation.reason);
    }
  }

  if (plannedStatus === 'shipped' && prevStatus !== 'shipped' && !existing.lc_id && existing.open_account !== true) {
    return apiError(409, 'lc_not_linked', 'Link an LC, or have an owner or admin mark this shipment as open account.');
  }

  const shipping = !auth.ctx.isDemoMode && plannedStatus === 'shipped' && prevStatus !== 'shipped';
  if (shipping) {
    // Never ship on a stored verdict: re-check now.
    const check = await revalidateOrHold(supabase, activeCompany.id, id);
    if (!check) {
      return apiError(502, 'worker_unreachable', 'Could not re-run the checks, so the shipment was not marked shipped. Please try again.');
    }
    const clear = existing.lc_id
      ? check.shipment_status === 'ready_to_ship'
      : check.shipment_status === 'in_progress' && check.errors === 0 && check.warnings === 0;
    if (!clear) {
      return apiError(409, 'not_ready', 'The latest checks found open items. Clear or acknowledge them before marking this shipment shipped.');
    }
  }

  // Linking an LC ends open-account treatment.
  const patch = parsed.data.lc_id ? { ...parsed.data, open_account: false } : parsed.data;
  let updateQuery = db.from('shipments').update(patch).eq('company_id', activeCompany.id).eq('id', id);
  if (shipping) {
    updateQuery = existing.lc_id
      ? updateQuery.eq('status', 'ready_to_ship')
      : updateQuery.is('lc_id', null).eq('open_account', true).eq('status', 'in_progress');
  }
  const { data: updated, error: updateErr } = await updateQuery.select('*').single();

  if (shipping && (updateErr?.code === 'PGRST116' || (!updateErr && !updated))) {
    return apiError(409, 'not_ready', 'This shipment changed while it was being marked shipped. Reload and try again.');
  }
  if (updateErr || !updated) {
    return apiError(500, 'shipment_update_failed', 'Could not update shipment.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'shipment.update',
    entity: 'shipment',
    entityId: id,
    before: existing,
    after: updated,
  });

  // The LC, the ship date and the ticked documents are all rule inputs.
  if (
    (parsed.data.lc_id !== undefined && parsed.data.lc_id !== existing.lc_id) ||
    (parsed.data.planned_ship_date !== undefined && parsed.data.planned_ship_date !== existing.planned_ship_date) ||
    parsed.data.manual_checklist !== undefined
  ) {
    await recheckShipment(supabase, auth.ctx, id);
  }

  const nextStatus = String(updated.status ?? prevStatus);
  if (nextStatus !== prevStatus) {
    try {
      if (
        nextStatus === 'shipped' ||
        (nextStatus === 'closed' && prevStatus !== 'shipped')
      ) {
        await syncAutoUdUtilizationForShipment({
          supabase,
          companyId: activeCompany.id,
          shipmentId: id,
          shipmentReference: String(updated.reference ?? id),
          lcId: updated.lc_id ? String(updated.lc_id) : null,
          userId: user.id,
          isDemoMode: Boolean(auth.ctx.isDemoMode),
        });
      } else if (
        (prevStatus === 'shipped' || prevStatus === 'closed') ||
        (prevStatus === 'ready_to_ship' && (nextStatus === 'draft' || nextStatus === 'in_progress'))
      ) {
        await reverseAutoUdUtilizationForShipment({
          supabase,
          companyId: activeCompany.id,
          shipmentId: id,
          userId: user.id,
          reason: `status_${prevStatus}_to_${nextStatus}`,
          isDemoMode: Boolean(auth.ctx.isDemoMode),
        });
      }
    } catch (udErr) {
      console.error('[api/shipments/[id]] UD utilization sync failed', udErr);
      try {
        const rollbackClient = auth.ctx.isDemoMode ? supabase : createAdminClient();
        await rollbackClient
          .from('shipments')
          .update({ status: prevStatus })
          .eq('company_id', activeCompany.id)
          .eq('id', id);
      } catch (rollbackErr) {
        console.error('[api/shipments/[id]] Failed to restore previous shipment status', rollbackErr);
      }
      return apiError(
        500,
        'ud_utilization_failed',
        'Synchronizing automatic UD utilization failed; previous shipment status was restored.'
      );
    }
  }

  const response = NextResponse.json({ shipment: updated });
  return attachDemoOverlayCookie(response, exportDemoOverlay(supabase));
}
