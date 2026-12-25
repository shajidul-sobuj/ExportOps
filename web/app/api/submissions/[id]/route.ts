import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { canManageMembers } from '@/lib/auth/roles';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { isoDate } from '@/lib/orders/schema';
import { checkBankGate } from '@/lib/payments/bank-gate';
import { MANUAL_MOVES, type SubmissionStatus } from '@/lib/payments/submission';

export const maxDuration = 60;

const text = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const PatchSchema = z.discriminatedUnion('to', [
  z.object({
    to: z.literal('sent_to_bank'),
    sent_on: isoDate,
    bank_reference: text(120, 'Bank reference is required.'),
    /** Owner or admin only, when the bank checks have not passed. */
    override_reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(500).nullish(),
  }),
  z.object({ to: z.literal('discrepancy'), discrepancy_reason: text(1000, "Enter the bank's reason.") }),
  z.object({ to: z.literal('accepted'), accepted_on: isoDate, payment_due: isoDate }),
  z.object({
    to: z.literal('details'),
    exp_number: z.string().trim().max(80).nullable(),
    bank_name: z.string().trim().max(160).nullable(),
  }),
]);

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return apiError(400, 'invalid_id', 'Invalid submission ID.');

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  if (parsed.data.to === 'accepted' && parsed.data.payment_due < parsed.data.accepted_on) {
    return apiError(400, 'validation_error', 'Payment cannot be due before the bank accepted.');
  }

  const { user, activeCompany, role } = auth.ctx;
  const supabase = await createClient();
  const { data: existing } = await supabase.from('submissions').select('*').eq('company_id', activeCompany.id).eq('id', id).maybeSingle();
  if (!existing) return apiError(404, 'not_found', 'Submission not found.');

  const from = existing.status as SubmissionStatus;
  const { to, ...input } = parsed.data;
  const values: Record<string, unknown> = { ...input };
  if (to !== 'details' && !MANUAL_MOVES[from].includes(to)) {
    return apiError(409, 'invalid_move', `A submission cannot move from ${from} to ${to}.`);
  }

  if (to === 'sent_to_bank') {
    const reason = parsed.data.to === 'sent_to_bank' ? parsed.data.override_reason : null;
    delete values.override_reason;
    // The pass that opened this row may have been withdrawn since, so judge again now.
    const { data: shipment } = await supabase
      .from('shipments')
      .select('id, lc_id, open_account')
      .eq('company_id', activeCompany.id)
      .eq('id', existing.shipment_id)
      .maybeSingle();
    if (!shipment) return apiError(404, 'not_found', 'Shipment not found.');
    const gate = await checkBankGate(supabase, auth.ctx, {
      id: String(shipment.id),
      lc_id: shipment.lc_id ?? null,
      open_account: shipment.open_account,
    });
    if (gate.state === 'unreachable') {
      return apiError(502, 'worker_unreachable', 'Could not re-run the checks. Please try again.');
    }
    // An earlier override covers only the result it was given for, not problems found since.
    const covered = Boolean(existing.override_reason) && existing.override_basis === gate.basis;
    if (gate.state === 'blocked' && !covered) {
      if (!canManageMembers(role)) {
        return apiError(409, 'bank_gate_not_passed', 'This shipment does not pass the bank checks. An owner or admin can send it with a reason.');
      }
      if (!reason) {
        return apiError(409, 'bank_gate_not_passed', 'This shipment does not pass the bank checks. Give a reason to send it anyway.');
      }
      values.override_reason = reason;
      values.override_basis = gate.basis;
    }
  }

  const db = await createWriteClient(supabase);
  // Matching on the old status means two people cannot both record a move from it.
  const { data: rows, error } = await db
    .from('submissions')
    .update(to === 'details' ? values : { ...values, status: to })
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .eq('status', from)
    .select('*');
  if (error) return apiError(500, 'submission_update_failed', 'Could not update the submission.');
  const updated = rows?.[0];
  if (!updated) return apiError(409, 'changed_meanwhile', 'Someone else just updated this submission. Reload and try again.');

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: to === 'details' ? 'submission.update' : `submission.${to}`,
    entity: 'submission',
    entityId: id,
    before: { status: from },
    after: { status: updated.status, ...values },
  });
  return NextResponse.json({ submission: updated });
}
