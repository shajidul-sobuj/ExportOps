import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid LC ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: existing } = await supabase
    .from('lcs')
    .select('id, status, lc_number')
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'LC not found.');
  }

  const { data: updated, error } = await db
    .from('lcs')
    .update({ status: 'closed' })
    .eq('company_id', activeCompany.id)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'lc_close_failed', 'Could not close LC.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'lc.closed',
    entity: 'lc',
    entityId: id,
    before: { status: existing.status },
    after: { status: 'closed' },
  });

  return NextResponse.json({ lc: updated });
}
