import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import OrderEditor, { type EditableOrder, type IssuedVersion } from '@/components/workspace/OrderEditor';
import { getAuthContext } from '@/lib/auth/tenancy';
import { todayDhakaIso } from '@/lib/format';
import type { LcTerms } from '@/lib/orders/build-docs';
import { loadLcTerms } from '@/lib/orders/lc-terms';
import { createClient } from '@/lib/supabase/server';

/** `/orders/new` and `/orders/[id]` share this page. */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');

  const { id } = await params;
  const isNew = id === 'new';
  if (!isNew && !z.string().uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;
  const [{ data: shipments }, { data: lcRows }] = await Promise.all([
    supabase.from('shipments').select('id, reference, lc_id, status').eq('company_id', companyId).order('created_at', { ascending: false }),
    supabase.from('lcs').select('id, lc_number').eq('company_id', companyId).order('created_at', { ascending: false }),
  ]);

  let order: EditableOrder | null = null;
  let issued: IssuedVersion[] = [];
  if (!isNew) {
    const [{ data: row }, { data: lines }, { data: docs }] = await Promise.all([
      supabase.from('orders').select('*').eq('company_id', companyId).eq('id', id).maybeSingle(),
      supabase.from('order_lines').select('*').eq('company_id', companyId).eq('order_id', id).order('position', { ascending: true }),
      supabase.from('issued_documents').select('id, kind, number, version, issued_on').eq('company_id', companyId).eq('order_id', id).order('version', { ascending: false }),
    ]);
    if (!row) notFound();
    const num = (v: unknown) => (v === null || v === undefined ? '' : String(Number(v)));
    order = {
      id: String(row.id),
      shipment_id: row.shipment_id ?? '',
      lc_id: row.lc_id ?? '',
      po_number: String(row.po_number),
      buyer_name: String(row.buyer_name),
      buyer_address: row.buyer_address ?? '',
      goods_description: String(row.goods_description),
      currency: String(row.currency),
      unit_of_measure: String(row.unit_of_measure),
      lines: (lines ?? []).map((l) => ({
        style_number: String(l.style_number),
        color: l.color ?? '',
        size: l.size ?? '',
        hs_code: l.hs_code ?? '',
        quantity: num(l.quantity),
        unit_price: num(l.unit_price),
        pcs_per_carton: num(l.pcs_per_carton),
        net_kg_per_carton: num(l.net_kg_per_carton),
        gross_kg_per_carton: num(l.gross_kg_per_carton),
      })),
    };
    issued = (docs ?? []) as IssuedVersion[];
  }

  const lcs: Record<string, LcTerms & { currency: string | null }> = {};
  await Promise.all(
    (lcRows ?? []).map(async (l) => {
      const terms = await loadLcTerms(supabase, companyId, String(l.id));
      if (terms) lcs[String(l.id)] = terms;
    })
  );

  return (
    <OrderEditor
      key={id}
      order={order}
      issued={issued}
      lcs={lcs}
      shipments={(shipments ?? []).map((s) => ({ id: String(s.id), reference: String(s.reference), lc_id: (s.lc_id as string | null) ?? null }))}
      today={todayDhakaIso()}
    />
  );
}
