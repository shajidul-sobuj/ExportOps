import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const PatchBondSchema = z.object({
  issuer: z.string().trim().max(160).nullable().optional(),
  material_description: z.string().trim().max(500).nullable().optional(),
  allowed_qty: z.number().positive().optional(),
  unit: z.string().trim().min(1).max(24).optional(),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  lc_id: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(['open', 'closed', 'expired']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid bond entry ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = PatchBondSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('bond_entries')
    .select('*')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Bond entry not found.');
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

  const { data: updated, error } = await db
    .from('bond_entries')
    .update(parsed.data)
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'bond_update_failed', 'Could not update bond entry.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: parsed.data.status === 'closed' ? 'bond.close' : 'bond.update',
    entity: 'bond_entry',
    entityId: id,
    before: existing,
    after: updated,
  });

  return NextResponse.json({ bond: updated });
}
