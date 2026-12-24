import type { createClient } from '@/lib/supabase/server';
import { triggerWorkerValidateShipment } from '@/lib/worker/client';

type SessionClient = Awaited<ReturnType<typeof createClient>>;

const BATCH_SIZE = 5;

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
    return { checked: 0, failed: 1 };
  }

  const ids = (data ?? []).map((s) => String(s.id)).filter((id) => id !== exceptShipmentId);
  let failed = 0;
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const results = await Promise.all(
      ids.slice(i, i + BATCH_SIZE).map((id) => triggerWorkerValidateShipment(id, companyId))
    );
    failed += results.filter((r) => r === null).length;
  }
  if (failed > 0) console.error('[revalidate] some shipments were not re-checked', { companyId, lcId, failed });
  return { checked: ids.length - failed, failed };
}
