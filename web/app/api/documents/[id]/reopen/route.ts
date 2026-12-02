import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from('documents')
    .select('id, status')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  const { data: updated, error } = await supabase
    .from('documents')
    .update({ status: 'needs_review' })
    .eq('id', documentId)
    .eq('company_id', activeCompany.id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'reopen_failed', 'Could not reopen document for review.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.reopen',
    entity: 'document',
    entityId: documentId,
    before: { status: doc.status },
    after: { status: 'needs_review' },
  });

  return NextResponse.json({ document: updated });
}
