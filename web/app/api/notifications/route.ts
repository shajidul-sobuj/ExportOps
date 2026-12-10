import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthContext } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in to continue.');
  }

  // Company-less Super Admin mode: serve live platform governance feed
  if (!ctx.activeCompany) {
    if (!ctx.isPlatformAdmin) {
      return apiError(403, 'no_company', 'Create or join a company first.');
    }

    try {
      const admin = createAdminClient();
      const [
        { data: pendingInvoices },
        { data: newRequests },
        { data: failedDocs },
        { data: recentAudits },
      ] = await Promise.all([
        admin
          .from('billing_invoices')
          .select('id, invoice_number, plan, currency, amount, issued_at')
          .eq('status', 'pending')
          .order('issued_at', { ascending: false })
          .limit(8),
        admin
          .from('plan_requests')
          .select('id, requested_plan, message, created_at')
          .eq('status', 'new')
          .order('created_at', { ascending: false })
          .limit(8),
        admin
          .from('documents')
          .select('id, original_filename, error_message, created_at')
          .eq('status', 'failed')
          .order('created_at', { ascending: false })
          .limit(8),
        admin
          .from('audit_log')
          .select('id, action, entity, created_at')
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      const feed: Array<{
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
        href?: string;
      }> = [];

      for (const inv of pendingInvoices ?? []) {
        feed.push({
          id: `inv-${inv.id}`,
          kind: 'billing_update',
          severity: 'warning',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: null,
          due_date: null,
          message: `Pending invoice ${inv.invoice_number} (${String(inv.plan).toUpperCase()} · ${inv.currency} ${inv.amount}) awaiting approval`,
          read_at: null,
          created_at: String(inv.issued_at),
          href: '/admin',
        });
      }

      for (const req of newRequests ?? []) {
        feed.push({
          id: `req-${req.id}`,
          kind: 'plan_updated',
          severity: 'warning',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: null,
          due_date: null,
          message: `New plan upgrade request to ${String(req.requested_plan).toUpperCase()}`,
          read_at: null,
          created_at: String(req.created_at),
          href: '/admin',
        });
      }

      for (const doc of failedDocs ?? []) {
        feed.push({
          id: `doc-${doc.id}`,
          kind: 'document_failed',
          severity: 'error',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: null,
          due_date: null,
          message: `Failed OCR job: ${doc.original_filename}${doc.error_message ? ` — ${String(doc.error_message).slice(0, 80)}` : ''}`,
          read_at: null,
          created_at: String(doc.created_at),
          href: '/admin',
        });
      }

      for (const a of recentAudits ?? []) {
        feed.push({
          id: `audit-${a.id}`,
          kind: 'platform_event',
          severity: 'info',
          shipment_id: null,
          lc_id: null,
          bond_entry_id: null,
          due_date: null,
          message: `Platform activity: ${a.action} (${a.entity})`,
          read_at: String(a.created_at),
          created_at: String(a.created_at),
          href: '/admin',
        });
      }

      feed.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      const top = feed.slice(0, 20);
      const unreadCount = top.filter((item) => !item.read_at).length;

      return NextResponse.json({
        alerts: top,
        unread_count: unreadCount,
        mode: 'platform_admin',
      });
    } catch {
      return NextResponse.json({ alerts: [], unread_count: 0, mode: 'platform_admin' });
    }
  }

  const { activeCompany } = ctx;
  const supabase = await createClient();

  const [{ data: alerts, error }, { count: unreadCount }] = await Promise.all([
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

  return NextResponse.json({
    alerts: alerts ?? [],
    unread_count: unreadCount ?? 0,
    mode: 'workspace',
  });
}
