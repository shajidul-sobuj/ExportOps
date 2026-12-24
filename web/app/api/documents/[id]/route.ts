import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { triggerWorkerValidateShipment } from '@/lib/worker/client';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: doc } = await supabase
    .from('documents')
    .select('id, shipment_id, storage_path, page_count, doc_type')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  const pathsToRemove = [String(doc.storage_path)];
  const pages = Number(doc.page_count ?? 0);
  for (let i = 1; i <= pages; i += 1) {
    pathsToRemove.push(`${activeCompany.id}/${documentId}/page-${i}.jpg`);
  }

  await supabase.storage.from('documents').remove(pathsToRemove);

  const { error: delErr } = await db
    .from('documents')
    .delete()
    .eq('id', documentId)
    .eq('company_id', activeCompany.id);

  if (delErr) {
    return apiError(500, 'delete_failed', 'Could not delete document.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.delete',
    entity: 'document',
    entityId: documentId,
    before: { doc_type: doc.doc_type, shipment_id: doc.shipment_id },
  });

  if (doc.shipment_id) {
    await triggerWorkerValidateShipment(String(doc.shipment_id), activeCompany.id);
  }

  return NextResponse.json({ deleted: true, id: documentId });
}
