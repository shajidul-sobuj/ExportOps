import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';
import { recheckShipment } from '@/lib/shipments/revalidate';

const AddSchema = z.object({
  kind: z.enum(['document', 'condition']),
  label: z.string().trim().min(2, 'Describe the document or condition.').max(500),
  stage: z.enum(['ship', 'bank']).default('bank'),
});

/** Add a checklist row the LC extraction missed. */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return apiError(400, 'invalid_id', 'Invalid shipment ID.');

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const parsed = AddSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const { data: shipment } = await supabase.from('shipments').select('id').eq('company_id', activeCompany.id).eq('id', id).maybeSingle();
  if (!shipment) return apiError(404, 'not_found', 'Shipment not found.');

  const db = await createWriteClient(supabase);
  const { data: row, error } = await db
    .from('shipment_requirements')
    .insert({ ...parsed.data, company_id: activeCompany.id, shipment_id: id, source: 'manual' })
    .select('*')
    .single();
  if (error?.code === '23505') return apiError(409, 'duplicate', 'This is already on the checklist.');
  if (error || !row) return apiError(500, 'requirement_failed', 'Could not add this to the checklist.');

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'requirement.add',
    entity: 'shipment',
    entityId: id,
    after: parsed.data,
  });
  await recheckShipment(supabase, auth.ctx, id);
  return NextResponse.json({ requirement: row }, { status: 201 });
}
