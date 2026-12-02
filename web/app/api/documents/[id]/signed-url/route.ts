import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();
const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes per Section 13 & 15.1

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') ?? 'original';
  const pageNum = Math.max(1, Number.parseInt(url.searchParams.get('n') ?? '1', 10) || 1);

  if (kind !== 'original' && kind !== 'page') {
    return apiError(400, 'invalid_kind', "Query param 'kind' must be 'original' or 'page'.");
  }

  const { activeCompany } = auth.ctx;
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from('documents')
    .select('id, storage_path, page_count')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  const objectPath =
    kind === 'original'
      ? String(doc.storage_path)
      : `${activeCompany.id}/${documentId}/page-${pageNum}.jpg`;

  const { data: signed, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);

  if (error || !signed?.signedUrl) {
    return apiError(404, 'object_not_found', 'Requested document file or page was not found.');
  }

  return NextResponse.json({ url: signed.signedUrl });
}
