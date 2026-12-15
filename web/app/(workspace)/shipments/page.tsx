import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import ShipmentsListClient, {
  type ShipmentFilter,
  type ShipmentListRow,
} from '@/components/workspace/ShipmentsListClient';
import type { ShipmentStatus } from '@/lib/documents/constants';
import { getTranslator } from '@/lib/i18n/server';

const FILTER_VALUES: ShipmentFilter[] = ['all', 'errors', 'missing', 'draft', 'in_progress', 'ready_to_ship', 'shipped', 'closed'];

export default async function ShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const sp = await searchParams;
  const initialFilter = FILTER_VALUES.includes(sp.filter as ShipmentFilter) ? (sp.filter as ShipmentFilter) : 'all';

  const supabase = await createClient();
  const { t } = await getTranslator();
  const companyId = ctx.activeCompany.id;

  const [{ data }, { data: openDiscrepancies }] = await Promise.all([
    supabase
      .from('shipments')
      .select(
        'id, reference, buyer_name, po_numbers, status, port_of_loading, port_of_discharge, planned_ship_date, manual_checklist, created_at, lcs ( lc_number ), documents ( id, doc_type, status )'
      )
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('discrepancies').select('shipment_id, severity').eq('company_id', companyId).eq('status', 'open'),
  ]);

  const errMap = new Map<string, number>();
  const warnMap = new Map<string, number>();
  for (const d of openDiscrepancies ?? []) {
    const sid = String(d.shipment_id);
    if (d.severity === 'error') errMap.set(sid, (errMap.get(sid) ?? 0) + 1);
    if (d.severity === 'warning') warnMap.set(sid, (warnMap.get(sid) ?? 0) + 1);
  }

  const rows: ShipmentListRow[] = (data ?? []).map((row) => {
    const lcObj = Array.isArray(row.lcs) ? row.lcs[0] : row.lcs;
    const docs = (Array.isArray(row.documents) ? row.documents : []) as { doc_type?: string; status?: string }[];
    const manual = (row.manual_checklist as Record<string, boolean> | null) ?? {};
    const confirmed = new Set(docs.filter((d) => d.status === 'confirmed').map((d) => String(d.doc_type)));
    const missing: string[] = [];
    if (!confirmed.has('invoice') && !manual['Commercial Invoice']) missing.push(t('dash.missing_invoice'));
    if (!confirmed.has('packing_list') && !manual['Packing List']) missing.push(t('dash.missing_packing_list'));
    const sid = String(row.id);
    return {
      id: sid,
      reference: String(row.reference),
      buyer_name: (row.buyer_name as string | null) ?? null,
      po_numbers: Array.isArray(row.po_numbers) ? (row.po_numbers as string[]) : [],
      status: row.status as ShipmentStatus,
      port_of_loading: (row.port_of_loading as string | null) ?? null,
      port_of_discharge: (row.port_of_discharge as string | null) ?? null,
      planned_ship_date: (row.planned_ship_date as string | null) ?? null,
      lc_number: lcObj ? String((lcObj as { lc_number?: string }).lc_number ?? '') || null : null,
      docs_confirmed: docs.filter((d) => d.status === 'confirmed').length,
      docs_total: docs.length,
      open_errors: errMap.get(sid) ?? 0,
      open_warnings: warnMap.get(sid) ?? 0,
      missing_docs: missing,
      created_at: (row.created_at as string | null) ?? null,
    };
  });

  return (
    <Suspense>
      <ShipmentsListClient initialShipments={rows} initialFilter={initialFilter} />
    </Suspense>
  );
}
