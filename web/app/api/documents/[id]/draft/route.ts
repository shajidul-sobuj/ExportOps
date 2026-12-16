import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { getExtractionSchema } from '@/lib/schemas/extraction';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  let body: { reviewed_json?: unknown };
  try {
    body = await readJsonBody<{ reviewed_json?: unknown }>(request, 4 * 1024 * 1024);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from('documents')
    .select('id, doc_type, status')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  const schema = getExtractionSchema(String(doc.doc_type));
  if (!schema) {
    return apiError(400, 'unsupported_doc_type', 'This document type does not have an extraction form.');
  }

  const parsed = schema.safeParse(body.reviewed_json);
  if (!parsed.success) {
    return apiError(
      400,
      'validation_error',
      parsed.error.issues[0]?.message ?? 'Invalid reviewed document payload.'
    );
  }

  const { data: currentExt } = await supabase
    .from('extractions')
    .select('id')
    .eq('company_id', activeCompany.id)
    .eq('document_id', documentId)
    .eq('is_current', true)
    .maybeSingle();

  if (currentExt) {
    const { error: updErr } = await supabase
      .from('extractions')
      .update({ reviewed_json: parsed.data })
      .eq('id', currentExt.id)
      .eq('company_id', activeCompany.id);

    if (updErr) {
      return apiError(500, 'draft_save_failed', 'Could not save draft.');
    }
  } else {
    // Manual entry path when extraction failed or did not exist yet
    const { error: insErr } = await supabase.from('extractions').insert({
      company_id: activeCompany.id,
      document_id: documentId,
      version: 1,
      is_current: true,
      pipeline: 'manual',
      model: 'manual',
      raw_json: null,
      reviewed_json: parsed.data,
    });
    if (insErr) {
      return apiError(500, 'draft_save_failed', 'Could not save manual draft.');
    }
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.draft_saved',
    entity: 'document',
    entityId: documentId,
  });

  return NextResponse.json({ saved: true, reviewed_json: parsed.data });
}
