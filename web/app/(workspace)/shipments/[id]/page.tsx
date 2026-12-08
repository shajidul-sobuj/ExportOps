import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import { reapStuckDocuments } from '@/lib/alerts/reaper';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import ShipmentTabsClient, {
  type RequiredDocChecklistRow,
  type TimelineEntry,
} from '@/components/workspace/ShipmentTabsClient';
import type { ShipmentDocumentItem } from '@/components/workspace/ShipmentDocumentsPanel';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import type { ShipmentStatus } from '@/lib/documents/constants';

function buildChecklist(
  lcRequiredDocs: unknown
): RequiredDocChecklistRow[] {
  if (!Array.isArray(lcRequiredDocs) || lcRequiredDocs.length === 0) {
    return [
      { label: 'Commercial Invoice', extractableType: 'invoice' },
      { label: 'Packing List', extractableType: 'packing_list' },
    ];
  }
  const rows: RequiredDocChecklistRow[] = [];
  for (const item of lcRequiredDocs) {
    const label =
      typeof item === 'object' && item !== null && 'document' in item
        ? String((item as { document?: unknown }).document ?? '').trim()
        : String(item ?? '').trim();
    if (!label) continue;
    const lower = label.toLowerCase();
    const extractableType: RequiredDocChecklistRow['extractableType'] = lower.includes('invoice')
      ? 'invoice'
      : lower.includes('packing')
        ? 'packing_list'
        : lower.includes('lading') || lower.includes('b/l') || lower.includes('air waybill')
          ? 'bill_of_lading'
          : lower.includes('utilization declaration') || /\bud\b/.test(lower)
            ? 'utilization_declaration'
            : null;
    rows.push({ label, extractableType });
  }
  return rows.length > 0
    ? rows
    : [
        { label: 'Commercial Invoice', extractableType: 'invoice' },
        { label: 'Packing List', extractableType: 'packing_list' },
      ];
}

export default async function ShipmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ focus?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  // Section 15.3: reap stuck jobs (>10 min in queued/processing) whenever a shipment loads
  await reapStuckDocuments(supabase, companyId);

  const [{ data: shipment }, { data: docs }, { data: discrepancies }, { data: openLcs }, { data: audits }] =
    await Promise.all([
      supabase
        .from('shipments')
        .select('*, lcs ( id, lc_number, currency, required_documents )')
        .eq('company_id', companyId)
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('documents')
        .select(
          'id, doc_type, status, original_filename, mime_type, size_bytes, page_count, error_message, created_at'
        )
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('discrepancies')
        .select('*')
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('lcs')
        .select('id, lc_number')
        .eq('company_id', companyId)
        .eq('status', 'open')
        .order('created_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select('id, action, entity, created_at')
        .eq('company_id', companyId)
        .eq('entity_id', id)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  if (!shipment) notFound();

  const lcObj = Array.isArray(shipment.lcs) ? shipment.lcs[0] : shipment.lcs;
  let lcRemaining: number | null = null;
  if (shipment.lc_id) {
    const { data: bal } = await supabase
      .from('lc_balances')
      .select('remaining')
      .eq('company_id', companyId)
      .eq('lc_id', shipment.lc_id)
      .maybeSingle();
    if (bal) lcRemaining = Number(bal.remaining ?? 0);
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: 'Shipments', href: '/shipments' },
          { label: String(shipment.reference), mono: true },
        ]}
      />

      <ShipmentTabsClient
        companyId={companyId}
        shipment={{
          id: String(shipment.id),
          reference: String(shipment.reference),
          buyer_name: (shipment.buyer_name as string | null) ?? null,
          po_numbers: Array.isArray(shipment.po_numbers) ? (shipment.po_numbers as string[]) : [],
          lc_id: (shipment.lc_id as string | null) ?? null,
          lc_number: lcObj ? String((lcObj as { lc_number?: string }).lc_number ?? '') || null : null,
          lc_remaining: lcRemaining,
          lc_currency: lcObj ? String((lcObj as { currency?: string }).currency ?? '') || null : null,
          status: shipment.status as ShipmentStatus,
          port_of_loading: (shipment.port_of_loading as string | null) ?? null,
          port_of_discharge: (shipment.port_of_discharge as string | null) ?? null,
          planned_ship_date: (shipment.planned_ship_date as string | null) ?? null,
          notes: (shipment.notes as string | null) ?? null,
          manual_checklist: (shipment.manual_checklist as Record<string, boolean> | null) ?? {},
        }}
        openLcs={(openLcs ?? []).map((l) => ({ id: String(l.id), lc_number: String(l.lc_number) }))}
        documents={(docs ?? []) as ShipmentDocumentItem[]}
        discrepancies={(discrepancies ?? []) as DiscrepancyItem[]}
        timeline={(audits ?? []) as TimelineEntry[]}
        requiredChecklist={buildChecklist(
          lcObj ? (lcObj as { required_documents?: unknown }).required_documents : null
        )}
        autoFocusUpload={sp.focus === 'upload'}
        canDeleteDocs={ctx.role ? canDeleteData(ctx.role) : false}
      />
    </div>
  );
}
