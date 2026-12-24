import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { isoDate } from '@/lib/orders/schema';

const money = z.number().max(1e12).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-4, 'Amounts can have at most 2 decimals.');
const PaymentSchema = z.object({
  received_on: isoDate,
  amount: money.refine((n) => n > 0, 'Amount must be above zero.'),
  bank_charges: money.refine((n) => n >= 0, 'Charges cannot be negative.').default(0),
  note: z.string().trim().max(500).nullable().optional(),
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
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
  const parsed = PaymentSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid payment.');

  const { user, activeCompany } = auth.ctx;
  const db = await createWriteClient(await createClient());
  const { data, error } = await db.rpc('record_payment', {
    p_company_id: activeCompany.id,
    p_submission_id: id,
    p_received_on: parsed.data.received_on,
    p_amount: parsed.data.amount,
    p_bank_charges: parsed.data.bank_charges,
    p_note: parsed.data.note ?? null,
    p_user_id: user.id,
  });
  if (error?.code === 'P0002') return apiError(404, 'not_found', 'Submission not found.');
  if (error?.code === '23514') {
    return apiError(409, 'payment_refused', 'Payments need an accepted submission, and receipts plus charges cannot exceed the invoice amount.');
  }
  const submission = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  if (error || !submission) return apiError(500, 'payment_failed', 'Could not record the payment.');

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'submission.payment',
    entity: 'submission',
    entityId: id,
    after: { ...parsed.data, status: submission.status },
  });
  return NextResponse.json({ submission }, { status: 201 });
}
