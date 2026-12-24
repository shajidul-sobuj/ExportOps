import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { MAX_PRESENTATION_DAYS } from '@/lib/alerts/compute';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { revalidateShipmentsForLc } from '@/lib/shipments/revalidate';
import { computeLcAmendmentDiff, recordLcAmendment } from '@/lib/bonds/lc-amendments';

// Every linked shipment is re-checked when LC terms change.
export const maxDuration = 60;

const UuidSchema = z.string().uuid();

const PatchLcSchema = z.object({
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  latest_shipment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  presentation_days: z.number().int().min(0).max(MAX_PRESENTATION_DAYS).nullable().optional(),
  applicant_name: z.string().trim().max(200).nullable().optional(),
  beneficiary_name: z.string().trim().max(200).nullable().optional(),
  issuing_bank: z.string().trim().max(200).nullable().optional(),
  advising_bank: z.string().trim().max(200).nullable().optional(),
  currency: z.string().trim().length(3).nullable().optional(),
  amount: z.number().positive().nullable().optional(),
  tol_plus: z.number().min(0).max(100).optional(),
  tol_minus: z.number().min(0).max(100).optional(),
  partial_allowed: z.boolean().nullable().optional(),
  transhipment_allowed: z.boolean().nullable().optional(),
  incoterm: z.string().trim().max(80).nullable().optional(),
  port_of_loading: z.string().trim().max(120).nullable().optional(),
  port_of_discharge: z.string().trim().max(120).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin', 'member'] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid LC ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = PatchLcSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid LC terms.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('lcs')
    .select('*')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'LC not found.');
  }

  const { data: updated, error } = await db
    .from('lcs')
    .update(parsed.data)
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'lc_update_failed', 'Could not update LC terms.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'lc.updated',
    entity: 'lc',
    entityId: id,
    before: existing,
    after: updated,
  });

  const changedFields = computeLcAmendmentDiff(
    existing as Record<string, unknown>,
    updated as Record<string, unknown>
  );
  if (!auth.ctx.isDemoMode && Object.keys(changedFields).length > 0) {
    await revalidateShipmentsForLc(supabase, activeCompany.id, id);
  }

  let amendment = null;
  try {
    amendment = await recordLcAmendment({
      supabase,
      companyId: activeCompany.id,
      lcId: id,
      changedFields,
      sourceDocumentId: null,
      userId: user.id,
      isDemoMode: Boolean(auth.ctx.isDemoMode),
    });
  } catch (amendErr) {
    console.error('[api/lcs/[id]] recordLcAmendment failed', amendErr);
    return apiError(
      500,
      'lc_amendment_failed',
      'LC terms were updated, but recording the amendment history failed.'
    );
  }

  return NextResponse.json({ lc: updated, amendment });
}
