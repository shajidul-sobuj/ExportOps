import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import {
  fetchPlatformAdminNotifications,
  loadUserNotificationReads,
  sortAlertsNewestFirst,
} from '@/lib/alerts/platform-feed';
import { apiError } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

interface RawAlertRow {
  id: string;
  kind: string;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
  document_id?: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
  due_date: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
  href?: string;
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in to continue.');
  }

  if (!ctx.activeCompany && !ctx.isPlatformAdmin) {
    return apiError(403, 'no_company', 'Create or join a company first.');
  }

  const readMap = await loadUserNotificationReads(ctx.user.id);

  // Always include live cross-tenant platform governance alerts for Platform Admins
  // (pending invoices, upgrade requests, failed OCR jobs), respecting per-user read state.
  const platformAlerts = ctx.isPlatformAdmin
    ? await fetchPlatformAdminNotifications(25, readMap)
    : [];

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
      .limit(40),
    supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', activeCompany.id)
      .is('read_at', null),
  ]);

  if (error) {
    return apiError(500, 'notifications_fetch_failed', 'Could not load notifications.');
  }

  const byId = new Map<string, RawAlertRow>();
  for (const row of (workspaceAlerts ?? []) as RawAlertRow[]) {
    byId.set(row.id, {
      ...row,
      read_at: row.read_at ?? readMap.get(row.id) ?? null,
    });
  }
  for (const pRow of platformAlerts) {
    byId.set(pRow.id, pRow);
  }

  const combined = sortAlertsNewestFirst(Array.from(byId.values())).slice(0, 50);

  // Count unread accurately: platform unread from full platformAlerts + workspace unread from DB
  const platformUnread = platformAlerts.filter((item) => !item.read_at).length;
  const workspaceLoadedUnread = ((workspaceAlerts ?? []) as RawAlertRow[]).filter(
    (row) => !(row.read_at ?? readMap.get(row.id))
  ).length;
  const workspaceDbUnread = typeof workspaceUnread === 'number' ? workspaceUnread : workspaceLoadedUnread;
  const effectiveWorkspaceUnread = Math.max(
    workspaceLoadedUnread,
    workspaceDbUnread -
      ((workspaceAlerts ?? []) as RawAlertRow[]).filter(
        (row) => !row.read_at && readMap.has(row.id)
      ).length
  );

  return NextResponse.json({
    alerts: combined,
    unread_count: Math.max(0, effectiveWorkspaceUnread + platformUnread),
    mode: ctx.isPlatformAdmin ? 'platform_admin' : 'workspace',
  });
}
