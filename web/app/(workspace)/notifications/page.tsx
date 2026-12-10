import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { fetchPlatformAdminNotifications } from '@/lib/alerts/platform-feed';
import NotificationsClient, {
  type NotificationRow,
} from '@/components/workspace/NotificationsClient';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');

  if (!ctx.activeCompany && !ctx.isPlatformAdmin) {
    redirect('/onboarding');
  }

  const platformAlerts: NotificationRow[] = ctx.isPlatformAdmin
    ? await fetchPlatformAdminNotifications(30)
    : [];

  if (!ctx.activeCompany) {
    return <NotificationsClient initialAlerts={platformAlerts} />;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('alerts')
    .select('*')
    .eq('company_id', ctx.activeCompany.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const combined = [...platformAlerts, ...((data ?? []) as NotificationRow[])].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );

  return <NotificationsClient initialAlerts={combined} />;
}
