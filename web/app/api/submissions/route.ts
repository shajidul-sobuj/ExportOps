import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { canManageMembers } from '@/lib/auth/roles';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { isoDate } from '@/lib/orders/schema';

const CreateSchema = z.object({
  shipment_id: z.string().uuid(),
  /** Open-account shipments have no LC deadline, so a person sets one. */
  present_by: isoDate.nullable().optional(),
  override_reason: z.string().trim().min(3).max(500).optional(),
});

/** Start tracking a presentation by hand. A bank-gate pass does this by itself. */
export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');

  const { user, activeCompany, role } = auth.ctx;
  const supabase = await createClient();
  const { data: shipment } = await supabase
    .from('shipments')
    .select('id, lc_id')
    .eq('company_id', activeCompany.id)
    .eq('id', parsed.data.shipment_id)
    .maybeSingle();
  if (!shipment) return apiError(404, 'not_found', 'Shipment not found.');

  let presentBy = parsed.data.present_by ?? null;
  let bankName: string | null = null;
  let override: string | null = null;
  if (shipment.lc_id) {
    const [{ data: verdict }, { data: lc }] = await Promise.all([
      supabase
        .from('lc_verdicts')
        .select('result, present_by')
        .eq('company_id', activeCompany.id)
        .eq('shipment_id', shipment.id)
        .eq('stage', 'bank')
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from('lcs').select('advising_bank, issuing_bank').eq('company_id', activeCompany.id).eq('id', shipment.lc_id).maybeSingle(),
    ]);
    presentBy = verdict?.present_by ?? null;
    bankName = lc?.advising_bank ?? lc?.issuing_bank ?? null;
    if (verdict?.result !== 'pass') {
      if (!parsed.data.override_reason) {
        return apiError(409, 'bank_gate_not_passed', 'This shipment has not passed the bank checks.');
      }
      if (!canManageMembers(role)) {
        return apiError(403, 'forbidden', 'Only an owner or admin can track a presentation that did not pass.');
      }
      override = parsed.data.override_reason;
    }
  }

  const { data: invoiceDoc } = await supabase
    .from('documents')
    .select('id')
    .eq('company_id', activeCompany.id)
    .eq('shipment_id', shipment.id)
    .eq('doc_type', 'invoice')
    .eq('status', 'confirmed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: ext } = invoiceDoc
    ? await supabase
        .from('extractions')
        .select('reviewed_json')
        .eq('company_id', activeCompany.id)
        .eq('document_id', invoiceDoc.id)
        .eq('is_current', true)
        .maybeSingle()
    : { data: null };
  const invoice = (ext?.reviewed_json ?? null) as Record<string, unknown> | null;
  const amount = Number(invoice?.total_amount ?? 0);
  if (!invoice?.currency || !(amount > 0)) {
    return apiError(409, 'no_invoice', 'Confirm an invoice with an amount and currency first.');
  }

  const db = await createWriteClient(supabase);
  const { data: existing } = await supabase.from('submissions').select('id').eq('company_id', activeCompany.id).eq('shipment_id', shipment.id).maybeSingle();
  if (existing) return apiError(409, 'already_tracked', 'This shipment is already being tracked.');
  const { data: created, error } = await db
    .from('submissions')
    .insert({
      company_id: activeCompany.id,
      shipment_id: shipment.id,
      status: 'preparing',
      currency: String(invoice.currency).toUpperCase(),
      invoice_amount: amount,
      bank_name: bankName,
      present_by: presentBy,
      override_reason: override,
    })
    .select('*')
    .single();
  if (error?.code === '23505') return apiError(409, 'already_tracked', 'This shipment is already being tracked.');
  if (error || !created) return apiError(500, 'submission_create_failed', 'Could not start tracking this shipment.');

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'submission.create',
    entity: 'submission',
    entityId: String(created.id),
    after: { shipment_id: shipment.id, invoice_amount: amount, override_reason: override },
  });
  return NextResponse.json({ submission: created }, { status: 201 });
}
