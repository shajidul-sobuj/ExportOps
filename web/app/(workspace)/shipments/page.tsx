import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import ShipmentsListClient, {
  type ShipmentListRow,
} from '@/components/workspace/ShipmentsListClient';
import type { ShipmentStatus } from '@/lib/documents/constants';

export default async function ShipmentsPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) {
    redirect('/login');
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('shipments')
    .select(
      'id, reference, buyer_name, po_numbers, status, planned_ship_date, lcs ( lc_number ), documents ( id, status )'
    )
    .eq('company_id', ctx.activeCompany.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const rows: ShipmentListRow[] = (data ?? []).map((row) => {
    const lcObj = Array.isArray(row.lcs) ? row.lcs[0] : row.lcs;
    const docs = Array.isArray(row.documents) ? row.documents : [];
    return {
      id: String(row.id),
      reference: String(row.reference),
      buyer_name: (row.buyer_name as string | null) ?? null,
      po_numbers: Array.isArray(row.po_numbers) ? (row.po_numbers as string[]) : [],
      status: row.status as ShipmentStatus,
      planned_ship_date: (row.planned_ship_date as string | null) ?? null,
      lc_number: lcObj ? String((lcObj as { lc_number?: string }).lc_number ?? '') || null : null,
      docs_confirmed: docs.filter((d) => (d as { status?: string }).status === 'confirmed').length,
      docs_total: docs.length,
    };
  });

  return <ShipmentsListClient initialShipments={rows} />;
}
