import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { resolveWorldPort } from '@/lib/ports';
import WorldPortsExplorer, {
  type ActivePortShipmentSummary,
} from '@/components/workspace/WorldPortsExplorer';

export default async function WorldPortsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (!ctx.activeCompany) redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');

  const supabase = await createClient();
  const { data: shipments } = await supabase
    .from('shipments')
    .select('port_of_loading, port_of_discharge, status')
    .eq('company_id', ctx.activeCompany.id)
    .limit(100);

  const countByLocode = new Map<string, number>();
  for (const s of shipments ?? []) {
    if (s.status === 'closed') continue;
    if (s.port_of_loading) {
      const p = resolveWorldPort(String(s.port_of_loading), true);
      countByLocode.set(p.locode, (countByLocode.get(p.locode) ?? 0) + 1);
    }
    if (s.port_of_discharge) {
      const p = resolveWorldPort(String(s.port_of_discharge), false);
      countByLocode.set(p.locode, (countByLocode.get(p.locode) ?? 0) + 1);
    }
  }

  const activeShipmentLocodes: ActivePortShipmentSummary[] = Array.from(
    countByLocode.entries()
  ).map(([locode, count]) => ({ locode, count }));

  return <WorldPortsExplorer activeShipmentLocodes={activeShipmentLocodes} />;
}
