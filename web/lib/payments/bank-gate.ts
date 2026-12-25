import type { createClient } from '@/lib/supabase/server';
import { recheckShipment } from '@/lib/shipments/revalidate';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

/** The latest confirmed invoice's values, or null. */
export async function loadConfirmedInvoice(
  supabase: SessionClient,
  companyId: string,
  shipmentId: string
): Promise<Record<string, unknown> | null> {
  const { data: doc } = await supabase
    .from('documents')
    .select('id')
    .eq('company_id', companyId)
    .eq('shipment_id', shipmentId)
    .eq('doc_type', 'invoice')
    .eq('status', 'confirmed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!doc) return null;
  const { data: ext } = await supabase
    .from('extractions')
    .select('reviewed_json')
    .eq('company_id', companyId)
    .eq('document_id', doc.id)
    .eq('is_current', true)
    .maybeSingle();
  return (ext?.reviewed_json as Record<string, unknown> | null) ?? null;
}

/**
 * True when a shipment with no linked LC still looks like an LC shipment: its invoice quotes one, or
 * an LC was uploaded to it. Such a shipment must not get the lighter open-account rules by default.
 */
export async function looksLikeLcShipment(supabase: SessionClient, companyId: string, shipmentId: string): Promise<boolean> {
  const invoice = await loadConfirmedInvoice(supabase, companyId, shipmentId);
  if (String(invoice?.lc_number ?? '').trim()) return true;
  const { data } = await supabase
    .from('documents')
    .select('id')
    .eq('company_id', companyId)
    .eq('shipment_id', shipmentId)
    .eq('doc_type', 'letter_of_credit')
    .limit(1)
    .maybeSingle();
  return Boolean(data);
}

export type BankGate = { state: 'clear' | 'blocked' | 'unreachable'; present_by: string | null };

/** Re-run the checks and say whether this shipment's papers may go to the bank without an override. */
export async function checkBankGate(
  supabase: SessionClient,
  auth: { activeCompany: { id: string }; isDemoMode?: boolean },
  shipment: { id: string; lc_id: string | null }
): Promise<BankGate> {
  const companyId = auth.activeCompany.id;
  if (!shipment.lc_id) {
    const blocked = await looksLikeLcShipment(supabase, companyId, shipment.id);
    return { state: blocked ? 'blocked' : 'clear', present_by: null };
  }
  if (!(await recheckShipment(supabase, auth, shipment.id))) return { state: 'unreachable', present_by: null };
  const { data: verdict } = await supabase
    .from('lc_verdicts')
    .select('result, present_by')
    .eq('company_id', companyId)
    .eq('shipment_id', shipment.id)
    .eq('stage', 'bank')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  return { state: verdict?.result === 'pass' ? 'clear' : 'blocked', present_by: verdict?.present_by ?? null };
}
