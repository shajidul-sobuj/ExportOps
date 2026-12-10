import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id: companyId } = await context.params;
  if (!UuidSchema.safeParse(companyId).success) {
    return apiError(400, 'invalid_id', 'Invalid company ID.');
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('companies')
    .select('id, name')
    .eq('id', companyId)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Company not found.');
  }

  // Clean up any uploaded document objects in storage under {companyId}/
  try {
    const { data: docs } = await admin
      .from('documents')
      .select('storage_path')
      .eq('company_id', companyId);
    const paths = (docs ?? [])
      .map((d) => String(d.storage_path ?? '').trim())
      .filter(Boolean);
    if (paths.length > 0) {
      await admin.storage.from('documents').remove(paths);
    }
  } catch {
    // Best-effort storage cleanup before DB cascade delete
  }

  const { error: delErr } = await admin.from('companies').delete().eq('id', companyId);
  if (delErr) {
    return apiError(500, 'delete_failed', 'Could not delete company.');
  }

  return NextResponse.json({ deleted: true, id: companyId, name: existing.name });
}
