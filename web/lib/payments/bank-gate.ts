import type { createClient } from '@/lib/supabase/server';
import { recheckShipment } from '@/lib/shipments/revalidate';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

/** The latest confirmed invoice's values, or null when there is none. Throws when it cannot be read. */
export async function loadConfirmedInvoice(
  supabase: SessionClient,
  companyId: string,
  shipmentId: string
): Promise<Record<string, unknown> | null> {
  const { data: doc, error: docError } = await supabase
    .from('documents')
    .select('id')
    .eq('company_id', companyId)
    .eq('shipment_id', shipmentId)
    .eq('doc_type', 'invoice')
    .eq('status', 'confirmed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (docError) throw new Error('Could not read the invoice', { cause: docError });
  if (!doc) return null;
  const { data: ext, error: extError } = await supabase
    .from('extractions')
    .select('reviewed_json')
    .eq('company_id', companyId)
    .eq('document_id', doc.id)
    .eq('is_current', true)
    .maybeSingle();
  if (extError) throw new Error('Could not read the invoice', { cause: extError });
  return (ext?.reviewed_json as Record<string, unknown> | null) ?? null;
}

export interface BankGate {
  state: 'clear' | 'blocked' | 'unreachable';
  present_by: string | null;
  /** What was judged. An override only counts for the exact result it was given for. */
  basis: string | null;
}

/**
 * Re-run the checks and say whether this shipment's papers may go to the bank without an override.
 * With an LC the bank gate must pass. Without one, an owner or admin must have marked the shipment
 * as open account, and nothing may be open. Anything we cannot read counts as unreachable.
 */
export async function checkBankGate(
  supabase: SessionClient,
  auth: { activeCompany: { id: string }; isDemoMode?: boolean },
  shipment: { id: string; lc_id: string | null; open_account?: boolean | null }
): Promise<BankGate> {
  const unreachable: BankGate = { state: 'unreachable', present_by: null, basis: null };
  const check = await recheckShipment(supabase, auth, shipment.id);
  if (!check) return unreachable;
  const { data: verdict, error } = await supabase
    .from('lc_verdicts')
    .select('result, reasons, present_by, inputs_hash')
    .eq('company_id', auth.activeCompany.id)
    .eq('shipment_id', shipment.id)
    .eq('stage', 'bank')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !verdict) return unreachable;
  const clear = shipment.lc_id
    ? verdict.result === 'pass'
    : shipment.open_account === true && check.errors === 0 && check.warnings === 0;
  return {
    state: clear ? 'clear' : 'blocked',
    present_by: shipment.lc_id ? (verdict.present_by ?? null) : null,
    basis: `${verdict.inputs_hash}|${JSON.stringify(verdict.reasons)}`,
  };
}
