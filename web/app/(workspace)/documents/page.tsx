import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import { reapStuckDocuments } from '@/lib/alerts/reaper';
import { parseDocStatusFilter } from '@/lib/documents/hub-filter';
import DocumentsHubClient, {
  type DocumentHubRow,
} from '@/components/workspace/DocumentsHubClient';
import type { DocStatus, DocType } from '@/lib/documents/constants';

export default async function DocumentsHubPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const { status } = await searchParams;
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  await reapStuckDocuments(await createWriteClient(supabase), companyId);

  const [{ data: docs }, { data: shipments }] = await Promise.all([
    supabase
      .from('documents')
      .select(
        'id, shipment_id, doc_type, status, original_filename, mime_type, size_bytes, page_count, error_message, created_at'
      )
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('shipments')
      .select('id, reference')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const shipMap = new Map<string, string>();
  for (const s of shipments ?? []) {
    shipMap.set(String(s.id), String(s.reference));
  }

  const rows: DocumentHubRow[] = (docs ?? []).map((d) => ({
    id: String(d.id),
    shipment_id: (d.shipment_id as string | null) ?? null,
    shipment_reference: d.shipment_id ? (shipMap.get(String(d.shipment_id)) ?? null) : null,
    doc_type: d.doc_type as DocType,
    status: d.status as DocStatus,
    original_filename: String(d.original_filename),
    size_bytes: Number(d.size_bytes ?? 0),
    page_count: d.page_count !== null && d.page_count !== undefined ? Number(d.page_count) : null,
    error_message: (d.error_message as string | null) ?? null,
    created_at: String(d.created_at),
  }));

  return (
    <DocumentsHubClient
      initialDocuments={rows}
      shipments={(shipments ?? []).map((s) => ({
        id: String(s.id),
        reference: String(s.reference),
      }))}
      canDelete={ctx.role ? canDeleteData(ctx.role) : false}
      initialStatus={parseDocStatusFilter(status)}
    />
  );
}
