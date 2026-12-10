import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { fetchPlatformAdminNotifications } from '@/lib/alerts/platform-feed';
import { apiError } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in to continue.');
  }

  if (!ctx.activeCompany && !ctx.isPlatformAdmin) {
    return apiError(403, 'no_company', 'Create or join a company first.');
  }

  // Always include live cross-tenant platform governance alerts for Platform Admins
  // (pending invoices, upgrade requests, failed OCR jobs), even when the admin also
  // has an active sandbox workspace.
  const platformAlerts = ctx.isPlatformAdmin ? await fetchPlatformAdminNotifications(20) : [];

  if (!ctx.activeCompany) {
    const unreadCount = platformAlerts.filter((item) => !item.read_at).length;
    return NextResponse.json({
      alerts: platformAlerts,
      unread_count: unreadCount,
      mode: 'platform_admin',
    });
  }

  const { activeCompany } = ctx;
  const supabase = await createClient();

  const [{ data: workspaceAlerts, error }, { count: workspaceUnread }] = await Promise.all([
    supabase
      .from('alerts')
      .select('*')
      .eq('company_id', activeCompany.id)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', activeCompany.id)
      .is('read_at', null),
  ]);

  if (error) {
    return apiError(500, 'notifications_fetch_failed', 'Could not load notifications.');
  }

  const combined = [...platformAlerts, ...(workspaceAlerts ?? [])]
    .sort((a, b) => Date.parse(String(b.created_at)) - Date.parse(String(a.created_at)))
    .slice(0, 35);

  const platformUnread = platformAlerts.filter((item) => !item.read_at).length;

  return NextResponse.json({
    alerts: combined,
    unread_count: (workspaceUnread ?? 0) + platformUnread,
    mode: ctx.isPlatformAdmin ? 'platform_admin' : 'workspace',
  });
}
