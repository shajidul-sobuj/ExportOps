import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { exportDemoOverlay } from '@/lib/auth/demo-client';
import { attachDemoOverlayCookie } from '@/lib/auth/demo-state';
import { recheckShipment } from '@/lib/shipments/revalidate';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const UpdateStatusSchema = z.object({
  status: z.enum(['open', 'acknowledged', 'resolved']),
  note: z.string().trim().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: discrepancyId } = await context.params;
  if (!UuidSchema.safeParse(discrepancyId).success) {
    return apiError(400, 'invalid_id', 'Invalid discrepancy ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = UpdateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  if (parsed.data.status !== 'open' && (!parsed.data.note || parsed.data.note.length < 3)) {
    return apiError(
      400,
      'note_required',
      'Please add a short note (at least 3 characters) explaining this decision.'
    );
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('discrepancies')
    .select('id, shipment_id, rule_id, severity, status')
    .eq('company_id', activeCompany.id)
    .eq('id', discrepancyId)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Discrepancy not found.');
  }

  const nowIso = new Date().toISOString();
  const patch =
    parsed.data.status === 'open'
      ? { status: 'open', resolved_by: null, resolved_at: null, ack_reason: null }
      : {
          status: parsed.data.status,
          resolved_by: user.id,
          resolved_at: nowIso,
          ack_reason: parsed.data.status === 'acknowledged' ? parsed.data.note : null,
        };

  const { data: updated, error } = await db
    .from('discrepancies')
    .update(patch)
    .eq('company_id', activeCompany.id)
    .eq('id', discrepancyId)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'update_failed', 'Could not update discrepancy status.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: `discrepancy.${parsed.data.status}`,
    entity: 'discrepancy',
    entityId: discrepancyId,
    before: { status: existing.status },
    after: {
      status: parsed.data.status,
      rule_id: existing.rule_id,
      shipment_id: existing.shipment_id,
      note: parsed.data.note ?? null,
    },
  });

  // Acknowledging or re-opening changes whether the shipment is ready. "Resolved" waits for the next
  // check, which re-opens the finding if the documents still disagree.
  if (auth.ctx.isDemoMode || parsed.data.status !== 'resolved') {
    await recheckShipment(supabase, auth.ctx, String(existing.shipment_id));
  }

  const response = NextResponse.json({ discrepancy: updated });
  return attachDemoOverlayCookie(response, exportDemoOverlay(supabase));
}
