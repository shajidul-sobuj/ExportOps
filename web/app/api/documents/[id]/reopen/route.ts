import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { recheckShipment } from '@/lib/shipments/revalidate';
import { refuseIfIssued } from '@/lib/orders/issued';
import { apiError } from '@/lib/api/response';
import { reverseAutoUdUtilizationForShipment } from '@/lib/bonds/ud-utilization';

const UuidSchema = z.string().uuid();

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin', 'member'] });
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
    .select('id, status, shipment_id')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }
  const issuedErr = await refuseIfIssued(supabase, activeCompany.id, documentId);
  if (issuedErr) return issuedErr;

  const { data: updated, error } = await db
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

  if (doc.shipment_id) {
    // A document under review no longer supports a verdict.
    await recheckShipment(supabase, auth.ctx, String(doc.shipment_id));
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id, status')
      .eq('company_id', activeCompany.id)
      .eq('id', doc.shipment_id)
      .maybeSingle();
    if (shipRow && shipRow.status !== 'shipped' && shipRow.status !== 'closed') {
      try {
        await reverseAutoUdUtilizationForShipment({
          supabase,
          companyId: activeCompany.id,
          shipmentId: String(doc.shipment_id),
          userId: user.id,
          reason: 'document_reopened',
          isDemoMode: Boolean(auth.ctx.isDemoMode),
        });
      } catch (udErr) {
        console.error('[api/documents/[id]/reopen] reverseAutoUdUtilization failed', udErr);
        return apiError(
          500,
          'ud_utilization_reversal_failed',
          'Document was reopened, but reversing automatic UD utilization failed.'
        );
      }
    }
  }

  return NextResponse.json({ document: updated });
}
