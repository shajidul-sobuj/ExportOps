import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import {
  fetchPlatformAdminNotifications,
  loadUserNotificationReads,
  sortAlertsNewestFirst,
} from '@/lib/alerts/platform-feed';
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

  const readMap = await loadUserNotificationReads(ctx.user.id);

  const platformAlerts: NotificationRow[] = ctx.isPlatformAdmin
    ? await fetchPlatformAdminNotifications(35, readMap)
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
    .limit(60);

  const byId = new Map<string, NotificationRow>();
  for (const row of (data ?? []) as NotificationRow[]) {
    byId.set(row.id, {
      ...row,
      read_at: row.read_at ?? readMap.get(row.id) ?? null,
    });
  }
  for (const pRow of platformAlerts) {
    byId.set(pRow.id, pRow);
  }

  const combined = sortAlertsNewestFirst(Array.from(byId.values()));

  return <NotificationsClient initialAlerts={combined} />;
}
