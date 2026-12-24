import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { canManageMembers } from '@/lib/auth/roles';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { recheckShipment } from '@/lib/shipments/revalidate';

const PatchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('attach'), document_id: z.string().uuid() }),
  z.object({ action: z.literal('detach') }),
  z.object({ action: z.literal('tick') }),
  z.object({ action: z.literal('untick') }),
  z.object({ action: z.literal('waive'), reason: z.string().trim().min(3, 'Give a reason for the waiver.').max(500) }),
  z.object({ action: z.literal('unwaive') }),
]);

async function loadRow(context: { params: Promise<{ id: string }> }) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return { ok: false as const, response: auth.response };
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return { ok: false as const, response: apiError(400, 'invalid_id', 'Invalid checklist row ID.') };
  const supabase = await createClient();
  const { data: row } = await supabase
    .from('shipment_requirements')
    .select('*')
    .eq('company_id', auth.ctx.activeCompany.id)
    .eq('id', id)
    .maybeSingle();
  if (!row) return { ok: false as const, response: apiError(404, 'not_found', 'Checklist row not found.') };
  return { ok: true as const, ctx: auth.ctx, supabase, row, id };
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadRow(context);
  if (!loaded.ok) return loaded.response;
  const { ctx, supabase, row, id } = loaded;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  const input = parsed.data;

  const isCondition = row.kind === 'condition';
  if ((input.action === 'tick' || input.action === 'untick') && !isCondition) {
    return apiError(409, 'needs_file', 'A document is done when its file is attached, not ticked.');
  }
  if ((input.action === 'attach' || input.action === 'detach') && (isCondition || row.doc_type)) {
    return apiError(409, 'not_attachable', 'This row follows its own confirmed document.');
  }
  if ((input.action === 'waive' || input.action === 'unwaive') && !canManageMembers(ctx.role)) {
    return apiError(403, 'forbidden', 'Only an owner or admin can waive a checklist row.');
  }

  let patch: Record<string, unknown>;
  const done = { done_by: ctx.user.id, done_at: new Date().toISOString() };
  const notDone = { done_by: null, done_at: null };
  if (input.action === 'attach') {
    const { data: doc } = await supabase
      .from('documents')
      .select('id, doc_type, status')
      .eq('company_id', ctx.activeCompany.id)
      .eq('shipment_id', row.shipment_id)
      .eq('id', input.document_id)
      .maybeSingle();
    if (!doc || doc.doc_type !== 'other' || doc.status !== 'confirmed') {
      return apiError(409, 'invalid_document', 'Choose a file uploaded to this shipment as "Other".');
    }
    patch = { document_id: doc.id, ...done };
  } else if (input.action === 'detach') patch = { document_id: null, ...notDone };
  else if (input.action === 'tick') patch = done;
  else if (input.action === 'untick') patch = notDone;
  else if (input.action === 'waive') patch = { waived_reason: input.reason, waived_by: ctx.user.id };
  else patch = { waived_reason: null, waived_by: null };

  const db = await createWriteClient(supabase);
  const { data: updated, error } = await db
    .from('shipment_requirements')
    .update(patch)
    .eq('company_id', ctx.activeCompany.id)
    .eq('id', id)
    .select('*')
    .single();
  if (error || !updated) return apiError(500, 'requirement_failed', 'Could not update the checklist.');

  await writeAuditLog({
    companyId: ctx.activeCompany.id,
    userId: ctx.user.id,
    action: `requirement.${input.action}`,
    entity: 'shipment',
    entityId: String(row.shipment_id),
    after: { label: row.label, ...patch },
  });
  await recheckShipment(supabase, ctx, String(row.shipment_id));
  return NextResponse.json({ requirement: updated });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadRow(context);
  if (!loaded.ok) return loaded.response;
  const { ctx, supabase, row, id } = loaded;
  if (!canManageMembers(ctx.role)) return apiError(403, 'forbidden', 'Only an owner or admin can remove a checklist row.');
  if (row.source !== 'manual') {
    return apiError(409, 'from_lc', 'This row comes from the LC. Waive it, or correct the LC.');
  }

  const db = await createWriteClient(supabase);
  const { error } = await db.from('shipment_requirements').delete().eq('company_id', ctx.activeCompany.id).eq('id', id);
  if (error) return apiError(500, 'requirement_failed', 'Could not remove this row.');
  await writeAuditLog({
    companyId: ctx.activeCompany.id,
    userId: ctx.user.id,
    action: 'requirement.remove',
    entity: 'shipment',
    entityId: String(row.shipment_id),
    before: { label: row.label },
  });
  await recheckShipment(supabase, ctx, String(row.shipment_id));
  return NextResponse.json({ deleted: true });
}
