import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import ShipmentsListClient, {
  type ShipmentListRow,
} from '@/components/workspace/ShipmentsListClient';
import type { ShipmentStatus } from '@/lib/documents/constants';

export default async function ShipmentsPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  const [{ data }, { data: openDiscrepancies }] = await Promise.all([
    supabase
      .from('shipments')
      .select(
        'id, reference, buyer_name, po_numbers, status, port_of_loading, port_of_discharge, planned_ship_date, lcs ( lc_number ), documents ( id, status )'
      )
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('discrepancies')
      .select('shipment_id, severity')
      .eq('company_id', companyId)
      .eq('status', 'open'),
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
    const docs = Array.isArray(row.documents) ? row.documents : [];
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
      docs_confirmed: docs.filter((d) => (d as { status?: string }).status === 'confirmed').length,
      docs_total: docs.length,
      open_errors: errMap.get(sid) ?? 0,
      open_warnings: warnMap.get(sid) ?? 0,
    };
  });

  return <ShipmentsListClient initialShipments={rows} />;
}
