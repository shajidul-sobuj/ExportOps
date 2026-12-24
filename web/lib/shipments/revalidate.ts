import type { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { triggerWorkerValidateShipment, type ValidateShipmentResult } from '@/lib/worker/client';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

const BATCH_SIZE = 5;

/**
 * Re-run the rules on one shipment. If the worker cannot be reached, a "ready" verdict is no longer
 * proven, so the shipment goes back to in_progress (fail closed). Not for demo mode, which has no worker.
 */
export async function revalidateOrHold(
  supabase: SessionClient,
  companyId: string,
  shipmentId: string
): Promise<ValidateShipmentResult | null> {
  const result = await triggerWorkerValidateShipment(shipmentId, companyId);
  if (!result) {
    const db = await createWriteClient(supabase);
    const { error } = await db
      .from('shipments')
      .update({ status: 'in_progress' })
      .eq('company_id', companyId)
      .eq('id', shipmentId)
      .eq('status', 'ready_to_ship');
    if (error) console.error('[revalidate] could not hold shipment', { companyId, shipmentId, error });
  }
  return result;
}

/**
 * Re-run the rules on every shipment that is not closed and uses this LC, so verdicts reached on
 * the old terms do not survive an amendment. Returns how many could not be re-checked.
 */
export async function revalidateShipmentsForLc(
  supabase: SessionClient,
  companyId: string,
  lcId: string,
  exceptShipmentId?: string | null
): Promise<{ checked: number; failed: number }> {
  const { data, error } = await supabase
    .from('shipments')
    .select('id')
    .eq('company_id', companyId)
    .eq('lc_id', lcId)
    .neq('status', 'closed');
  if (error) {
    console.error('[revalidate] could not list shipments for LC', { companyId, lcId, error });
    const db = await createWriteClient(supabase);
    await db
      .from('shipments')
      .update({ status: 'in_progress' })
      .eq('company_id', companyId)
      .eq('lc_id', lcId)
      .eq('status', 'ready_to_ship');
    return { checked: 0, failed: 1 };
  }

  const ids = (data ?? []).map((s) => String(s.id)).filter((id) => id !== exceptShipmentId);
  let failed = 0;
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const results = await Promise.all(
      ids.slice(i, i + BATCH_SIZE).map((id) => revalidateOrHold(supabase, companyId, id))
    );
    failed += results.filter((r) => r === null).length;
  }
  if (failed > 0) console.error('[revalidate] some shipments were not re-checked', { companyId, lcId, failed });
  return { checked: ids.length - failed, failed };
}
