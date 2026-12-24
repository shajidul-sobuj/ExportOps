import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { isoDate } from '@/lib/orders/schema';
import { MANUAL_MOVES, type SubmissionStatus } from '@/lib/payments/submission';

const text = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const PatchSchema = z.discriminatedUnion('to', [
  z.object({ to: z.literal('sent_to_bank'), sent_on: isoDate, bank_reference: text(120, 'Bank reference is required.') }),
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

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const { data: existing } = await supabase.from('submissions').select('*').eq('company_id', activeCompany.id).eq('id', id).maybeSingle();
  if (!existing) return apiError(404, 'not_found', 'Submission not found.');

  const from = existing.status as SubmissionStatus;
  const { to, ...values } = parsed.data;
  if (to !== 'details' && !MANUAL_MOVES[from].includes(to)) {
    return apiError(409, 'invalid_move', `A submission cannot move from ${from} to ${to}.`);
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
