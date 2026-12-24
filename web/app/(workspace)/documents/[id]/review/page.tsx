import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import ReviewForm from '@/components/domain/ReviewForm';
import type { FieldBox } from '@/lib/schemas/extraction';
import type { DocStatus, DocType } from '@/lib/documents/constants';

export const dynamic = 'force-dynamic';

export default async function DocumentReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from('documents')
    .select('id, shipment_id, doc_type, status, original_filename, page_count, error_message')
    .eq('company_id', ctx.activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!doc) {
    notFound();
  }

  // Documents issued from an order have no scan to review: show the frozen version instead.
  const { data: issued } = await supabase
    .from('issued_documents')
    .select('id, order_id')
    .eq('company_id', ctx.activeCompany.id)
    .eq('document_id', id)
    .maybeSingle();
  if (issued) redirect(`/orders/${issued.order_id}/documents/${issued.id}`);

  const [{ data: extraction }, shipmentRes] = await Promise.all([
    supabase
      .from('extractions')
      .select('raw_json, reviewed_json, field_boxes, warnings')
      .eq('company_id', ctx.activeCompany.id)
      .eq('document_id', id)
      .eq('is_current', true)
      .maybeSingle(),
    doc.shipment_id
      ? supabase
          .from('shipments')
          .select('reference')
          .eq('company_id', ctx.activeCompany.id)
          .eq('id', doc.shipment_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const initialData =
    (extraction?.reviewed_json as Record<string, unknown> | null) ??
    (extraction?.raw_json as Record<string, unknown> | null) ??
    null;

  return (
    <ReviewForm
      documentId={String(doc.id)}
      shipmentId={(doc.shipment_id as string | null) ?? null}
      shipmentReference={
        shipmentRes.data?.reference ? String(shipmentRes.data.reference) : null
      }
      docType={doc.doc_type as DocType}
      status={doc.status as DocStatus}
      originalFilename={String(doc.original_filename)}
      pageCount={Number(doc.page_count ?? 1)}
      errorMessage={(doc.error_message as string | null) ?? null}
      initialData={initialData}
      fieldBoxes={(extraction?.field_boxes as Record<string, FieldBox> | null) ?? {}}
      warnings={Array.isArray(extraction?.warnings) ? (extraction.warnings as string[]) : []}
    />
  );
}
