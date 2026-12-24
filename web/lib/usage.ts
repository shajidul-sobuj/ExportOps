import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasDemoSessionCookie } from '@/lib/auth/demo';

export function currentMonthStartIso(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

export interface MonthlyUsage {
  docs_processed: number;
  shipments_created: number;
}

export async function getMonthlyUsage(companyId: string): Promise<MonthlyUsage> {
  const supabase = await createClient();
  const month = currentMonthStartIso();
  const { data } = await supabase
    .from('usage_counters')
    .select('docs_processed, shipments_created')
    .eq('company_id', companyId)
    .eq('month', month)
    .maybeSingle();

  return {
    docs_processed: Number(data?.docs_processed ?? 0),
    shipments_created: Number(data?.shipments_created ?? 0),
  };
}

export async function incrementShipmentsCreated(companyId: string): Promise<void> {
  const supabase = await createClient();
  if (!(await hasDemoSessionCookie())) {
    // Atomic, service_role-only increment (0019); tenants cannot write usage_counters.
    await createAdminClient().rpc('increment_usage', {
      p_company_id: companyId,
      p_field: 'shipments_created',
      p_by: 1,
    });
    return;
  }
  const month = currentMonthStartIso();
  const current = await getMonthlyUsage(companyId);

  await supabase.from('usage_counters').upsert(
    {
      company_id: companyId,
      month,
      shipments_created: current.shipments_created + 1,
      docs_processed: current.docs_processed,
    },
    { onConflict: 'company_id,month' }
  );
}
