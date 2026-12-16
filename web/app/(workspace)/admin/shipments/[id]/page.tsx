import { notFound, redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import AdminShipmentView, {
  type AdminShipmentDocument,
  type AdminShipmentFinding,
} from '@/components/admin/AdminShipmentView';

export const dynamic = 'force-dynamic';

/** Platform Admin, read-only view of any customer shipment; stays inside the admin portal. */
export default async function AdminShipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  const { id } = await params;
  if (!ctx) redirect(`/login?next=/admin/shipments/${encodeURIComponent(id)}`);
  if (!ctx.isPlatformAdmin) redirect('/dashboard');

  const admin = createAdminClient();
  const { data: shipment } = await admin
    .from('shipments')
    .select(
      'id, company_id, reference, buyer_name, port_of_loading, port_of_discharge, planned_ship_date, status, notes, created_at'
    )
    .eq('id', id)
    .maybeSingle();
  if (!shipment) notFound();

  const [companyRes, documentsRes, findingsRes] = await Promise.all([
    admin.from('companies').select('name').eq('id', String(shipment.company_id)).maybeSingle(),
    admin
      .from('documents')
      .select('id, doc_type, status, original_filename, created_at')
      .eq('shipment_id', id)
      .order('created_at', { ascending: false }),
    admin
      .from('discrepancies')
      .select('id, rule_id, severity, title, status')
      .eq('shipment_id', id)
      .order('created_at', { ascending: false }),
  ]);

  // Fail loudly instead of showing a shipment that silently has "no documents" or "no findings".
  const loadError = companyRes.error ?? documentsRes.error ?? findingsRes.error;
  if (loadError) {
    console.error('[admin/shipments] related rows failed to load', { shipmentId: id, code: loadError.code });
    throw new Error('Could not load this shipment’s documents and findings. Try again.');
  }
  const company = companyRes.data;
  const documents = documentsRes.data;
  const findings = findingsRes.data;

  return (
    <AdminShipmentView
      shipment={{
        id: String(shipment.id),
        reference: String(shipment.reference),
        company_name: company?.name ? String(company.name) : 'Unknown company',
        buyer_name: (shipment.buyer_name as string | null) ?? null,
        port_of_loading: (shipment.port_of_loading as string | null) ?? null,
        port_of_discharge: (shipment.port_of_discharge as string | null) ?? null,
        planned_ship_date: (shipment.planned_ship_date as string | null) ?? null,
        status: String(shipment.status),
        notes: (shipment.notes as string | null) ?? null,
        created_at: String(shipment.created_at),
      }}
      documents={(documents ?? []) as AdminShipmentDocument[]}
      findings={(findings ?? []) as AdminShipmentFinding[]}
    />
  );
}
