import type { createClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/api/response';

/** A 409 when this document was issued from an order. The database refuses the change as well (0021). */
export async function refuseIfIssued(
  supabase: Awaited<ReturnType<typeof createClient>>,
  companyId: string,
  documentId: string
) {
  const { data, error } = await supabase
    .from('issued_documents')
    .select('id')
    .eq('company_id', companyId)
    .eq('document_id', documentId)
    .maybeSingle();
  if (error) return apiError(500, 'document_check_failed', 'Could not check this document. Please try again.');
  return data
    ? apiError(409, 'issued_document', 'This document was issued from an order and cannot be edited. Issue a new version from the order.')
    : null;
}
