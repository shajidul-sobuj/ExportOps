import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; uid: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { id: bondEntryId, uid } = await context.params;
  if (!UuidSchema.safeParse(bondEntryId).success || !UuidSchema.safeParse(uid).success) {
    return apiError(400, 'invalid_id', 'Invalid bond or utilization ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('bond_utilizations')
    .select('id, qty_used, bond_entry_id, is_auto')
    .eq('company_id', activeCompany.id)
    .eq('bond_entry_id', bondEntryId)
    .eq('id', uid)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Utilization record not found.');
  }

  // Auto-posted rows are owned by the shipment ledger; only reverse_auto_ud_utilization removes them.
  if (existing.is_auto === true) {
    return apiError(
      409,
      'auto_utilization',
      'This utilization was posted automatically from a shipment. Reopen the shipment to reverse it.'
    );
  }

  const { error } = await db
    .from('bond_utilizations')
    .delete()
    .eq('company_id', activeCompany.id)
    .eq('id', uid)
    .eq('is_auto', false);

  if (error) {
    return apiError(500, 'delete_failed', 'Could not delete utilization record.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'bond.utilization_delete',
    entity: 'bond_utilization',
    entityId: uid,
    before: existing,
  });

  return NextResponse.json({ deleted: true, id: uid });
}
