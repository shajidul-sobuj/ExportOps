import { createAdminClient } from '@/lib/supabase/admin';

export interface PlatformAlertItem {
  id: string;
  kind: string;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
  due_date: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
  href: string;
}

/**
 * Builds the live cross-tenant governance notification feed for Platform Admins
 * (pending billing invoices, new upgrade requests, failed OCR jobs, and recent
 * platform audit events). Works whether or not the admin also belongs to a
 * sandbox workspace.
 */
export async function fetchPlatformAdminNotifications(limit = 20): Promise<PlatformAlertItem[]> {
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
        .limit(8),
    ]);

    const companyMap = new Map(
      (companies ?? []).map((c) => [String(c.id), String(c.name)])
    );

    const feed: PlatformAlertItem[] = [];

    for (const inv of pendingInvoices ?? []) {
      const coName = companyMap.get(String(inv.company_id)) ?? 'Customer';
      feed.push({
        id: `platform-inv-${inv.id}`,
        kind: 'billing_update',
        severity: 'warning',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Billing] ${coName} — Invoice ${inv.invoice_number} (${String(inv.plan).toUpperCase()} · ${inv.currency} ${inv.amount}) awaiting approval`,
        read_at: null,
        created_at: String(inv.issued_at),
        href: '/admin?tab=billing',
      });
    }

    for (const req of newRequests ?? []) {
      const coName = companyMap.get(String(req.company_id)) ?? 'Customer';
      feed.push({
        id: `platform-req-${req.id}`,
        kind: 'plan_updated',
        severity: 'warning',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Upgrade Request] ${coName} requested ${String(req.requested_plan).toUpperCase()} plan`,
        read_at: null,
        created_at: String(req.created_at),
        href: '/admin?tab=billing',
      });
    }

    for (const doc of failedDocs ?? []) {
      const coName = companyMap.get(String(doc.company_id)) ?? 'Customer';
      feed.push({
        id: `platform-doc-${doc.id}`,
        kind: 'document_failed',
        severity: 'error',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[OCR Failed] ${coName} — ${doc.original_filename}${doc.error_message ? ` (${String(doc.error_message).slice(0, 70)})` : ''}`,
        read_at: null,
        created_at: String(doc.created_at),
        href: '/admin?tab=operations',
      });
    }

    for (const a of recentAudits ?? []) {
      const coName = a.company_id ? companyMap.get(String(a.company_id)) ?? 'Platform' : 'Platform';
      feed.push({
        id: `platform-audit-${a.id}`,
        kind: 'platform_event',
        severity: 'info',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `[Platform] ${coName}: ${a.action} (${a.entity})`,
        read_at: String(a.created_at),
        created_at: String(a.created_at),
        href: '/admin?tab=audit',
      });
    }

    feed.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return feed.slice(0, limit);
  } catch {
    return [];
  }
}
