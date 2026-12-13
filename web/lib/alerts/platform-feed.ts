import { createAdminClient } from '@/lib/supabase/admin';
import { safeEpochMs } from '@/lib/format';

export interface PlatformAlertItem {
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
  href: string;
}

const HIGH_SIGNAL_AUDIT_ACTIONS = new Set([
  'company.created',
  'admin.company_created',
  'billing.invoice_created',
  'billing.invoice_paid',
  'admin.invoice_status_updated',
  'admin.plan_updated',
  'member.invite_accepted',
  'admin.user_suspended',
]);

/**
 * Loads per-user persisted read timestamps from `public.notification_reads`.
 * Fault-tolerant so unit tests or pre-migration environments never fail.
 */
export async function loadUserNotificationReads(
  userId: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!userId) return map;
  try {
    const admin = createAdminClient();
    const res = await admin
      .from('notification_reads')
      .select('alert_key, read_at')
      .eq('user_id', userId)
      .limit(500);
    const rows = (res as { data?: Array<{ alert_key?: string; read_at?: string }> | null })?.data;
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (row.alert_key && row.read_at) {
          map.set(String(row.alert_key), String(row.read_at));
        }
      }
    }
  } catch {
    // Non-fatal: fall back to empty read map
  }
  return map;
}

export function sortAlertsNewestFirst<T extends { id: string; created_at: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const diff = safeEpochMs(b.created_at) - safeEpochMs(a.created_at);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });
}

/**
 * Builds the live cross-tenant governance notification feed for Platform Admins
 * (pending billing invoices, new upgrade requests, failed OCR jobs, and high-signal
 * platform audit events). Respects persisted per-user read timestamps in `readMap`
 * so seen alerts never reappear as unread across reloads or tab switches.
 */
export async function fetchPlatformAdminNotifications(
  limit = 20,
  readMap?: Map<string, string>
): Promise<PlatformAlertItem[]> {
  try {
    const admin = createAdminClient();
    const [
      { data: companies },
      { data: pendingInvoices },
      { data: newRequests },
      { data: failedDocs },
      { data: recentAudits },
    ] = await Promise.all([
      admin.from('companies').select('id, name'),
      admin
        .from('billing_invoices')
        .select('id, company_id, invoice_number, plan, currency, amount, payment_method, issued_at')
        .eq('status', 'pending')
        .order('issued_at', { ascending: false })
        .limit(12),
      admin
        .from('plan_requests')
        .select('id, company_id, requested_plan, message, created_at')
        .eq('status', 'new')
        .order('created_at', { ascending: false })
        .limit(12),
      admin
        .from('documents')
        .select('id, company_id, original_filename, error_message, created_at')
        .eq('status', 'failed')
        .order('created_at', { ascending: false })
        .limit(10),
      admin
        .from('audit_log')
        .select('id, company_id, action, entity, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const companyMap = new Map(
      (companies ?? []).map((c) => [String(c.id), String(c.name)])
    );

    const feed: PlatformAlertItem[] = [];

    for (const inv of pendingInvoices ?? []) {
      const id = `platform-inv-${inv.id}`;
      const coName = companyMap.get(String(inv.company_id)) ?? 'Customer';
      feed.push({
        id,
        kind: 'billing_update',
        severity: 'warning',
        shipment_id: null,
        document_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Billing] ${coName} — Invoice ${inv.invoice_number} (${String(inv.plan).toUpperCase()} · ${inv.currency} ${inv.amount}) awaiting approval`,
        read_at: readMap?.get(id) ?? null,
        created_at: String(inv.issued_at),
        href: '/admin?tab=billing',
      });
    }

    for (const req of newRequests ?? []) {
      const id = `platform-req-${req.id}`;
      const coName = companyMap.get(String(req.company_id)) ?? 'Customer';
      feed.push({
        id,
        kind: 'plan_updated',
        severity: 'warning',
        shipment_id: null,
        document_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Upgrade Request] ${coName} requested ${String(req.requested_plan).toUpperCase()} plan`,
        read_at: readMap?.get(id) ?? null,
        created_at: String(req.created_at),
        href: '/admin?tab=billing',
      });
    }

    for (const doc of failedDocs ?? []) {
      const id = `platform-doc-${doc.id}`;
      const coName = companyMap.get(String(doc.company_id)) ?? 'Customer';
      feed.push({
        id,
        kind: 'document_failed',
        severity: 'error',
        shipment_id: null,
        document_id: String(doc.id),
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[OCR Failed] ${coName} — ${doc.original_filename}${doc.error_message ? ` (${String(doc.error_message).slice(0, 80)})` : ''}`,
        read_at: readMap?.get(id) ?? null,
        created_at: String(doc.created_at),
        href: '/admin?tab=operations',
      });
    }

    let auditCount = 0;
    for (const a of recentAudits ?? []) {
      const action = String(a.action ?? '');
      if (!HIGH_SIGNAL_AUDIT_ACTIONS.has(action)) continue;
      if (auditCount >= 6) break;
      auditCount += 1;
      const id = `platform-audit-${a.id}`;
      const coName = a.company_id ? companyMap.get(String(a.company_id)) ?? 'Platform' : 'Platform';
      feed.push({
        id,
        kind: 'platform_event',
        severity: 'info',
        shipment_id: null,
        document_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Platform] ${coName}: ${action.replaceAll('.', ' · ')} (${a.entity})`,
        read_at: readMap?.get(id) ?? String(a.created_at),
        created_at: String(a.created_at),
        href: '/admin?tab=audit',
      });
    }

    return sortAlertsNewestFirst(feed).slice(0, limit);
  } catch {
    return [];
  }
}
