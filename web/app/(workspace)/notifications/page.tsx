import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import NotificationsClient, {
  type NotificationRow,
} from '@/components/workspace/NotificationsClient';

export default async function NotificationsPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const supabase = await createClient();
  const { data } = await supabase
    .from('alerts')
    .select('*')
    .eq('company_id', ctx.activeCompany.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return <NotificationsClient initialAlerts={(data ?? []) as NotificationRow[]} />;
}
