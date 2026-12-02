import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import ShipmentDocumentsPanel, {
  type ShipmentDocumentItem,
} from '@/components/workspace/ShipmentDocumentsPanel';
import type { ShipmentStatus } from '@/lib/documents/constants';

export default async function ShipmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ focus?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) {
    redirect('/login');
  }

  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: shipment } = await supabase
    .from('shipments')
    .select('*, lcs ( id, lc_number )')
    .eq('company_id', ctx.activeCompany.id)
    .eq('id', id)
    .maybeSingle();

  if (!shipment) {
    notFound();
  }

  const { data: docs } = await supabase
    .from('documents')
    .select(
      'id, doc_type, status, original_filename, mime_type, size_bytes, page_count, error_message, created_at'
    )
    .eq('company_id', ctx.activeCompany.id)
    .eq('shipment_id', id)
    .order('created_at', { ascending: false });

  const lcObj = Array.isArray(shipment.lcs) ? shipment.lcs[0] : shipment.lcs;

  return (
    <div className="space-y-6">
      <Link
        href="/shipments"
        className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to shipments</span>
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold font-mono text-ink-1">{shipment.reference}</h1>
            <ShipmentStatusChip status={shipment.status as ShipmentStatus} />
          </div>
          <p className="mt-1 text-sm text-ink-3">
            {shipment.buyer_name || 'Buyer not set'}
            {lcObj && (lcObj as { lc_number?: string }).lc_number
              ? ` · LC ${(lcObj as { lc_number?: string }).lc_number}`
              : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-surface-1 border border-line p-4">
          <div className="text-xs text-ink-3">PO Numbers</div>
          <div className="mt-1 text-sm font-mono text-ink-1">
            {Array.isArray(shipment.po_numbers) && shipment.po_numbers.length > 0
              ? shipment.po_numbers.join(', ')
              : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-surface-1 border border-line p-4">
          <div className="text-xs text-ink-3">Route</div>
          <div className="mt-1 text-sm text-ink-1">
            {shipment.port_of_loading || '—'} → {shipment.port_of_discharge || '—'}
          </div>
        </div>
        <div className="rounded-xl bg-surface-1 border border-line p-4">
          <div className="text-xs text-ink-3">Planned ship date</div>
          <div className="mt-1 text-sm font-mono text-ink-1">
            {shipment.planned_ship_date || '—'}
          </div>
        </div>
      </div>

      <ShipmentDocumentsPanel
        companyId={ctx.activeCompany.id}
        shipmentId={String(shipment.id)}
        initialDocuments={(docs ?? []) as ShipmentDocumentItem[]}
        autoFocusUpload={sp.focus === 'upload'}
      />
    </div>
  );
}
