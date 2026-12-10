import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthContext } from '@/lib/auth/tenancy';
import NotificationsClient, {
  type NotificationRow,
} from '@/components/workspace/NotificationsClient';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');

  if (!ctx.activeCompany) {
    if (!ctx.isPlatformAdmin) redirect('/onboarding');

    const admin = createAdminClient();
    const [{ data: pendingInvoices }, { data: newRequests }, { data: failedDocs }] =
      await Promise.all([
        admin
          .from('billing_invoices')
          .select('id, invoice_number, plan, currency, amount, issued_at')
          .eq('status', 'pending')
          .order('issued_at', { ascending: false })
          .limit(20),
        admin
          .from('plan_requests')
          .select('id, requested_plan, created_at')
          .eq('status', 'new')
          .order('created_at', { ascending: false })
          .limit(20),
        admin
          .from('documents')
          .select('id, original_filename, error_message, created_at')
          .eq('status', 'failed')
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

    const feed: NotificationRow[] = [
      ...(pendingInvoices ?? []).map((inv) => ({
        id: `inv-${inv.id}`,
        kind: 'billing_update',
        severity: 'warning' as const,
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `Pending invoice ${inv.invoice_number} (${String(inv.plan).toUpperCase()} · ${inv.currency} ${inv.amount}) awaiting approval`,
        read_at: null,
        created_at: String(inv.issued_at),
      })),
      ...(newRequests ?? []).map((req) => ({
        id: `req-${req.id}`,
        kind: 'plan_updated',
        severity: 'warning' as const,
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `New plan upgrade request to ${String(req.requested_plan).toUpperCase()}`,
        read_at: null,
        created_at: String(req.created_at),
      })),
      ...(failedDocs ?? []).map((doc) => ({
        id: `doc-${doc.id}`,
        kind: 'document_failed',
        severity: 'error' as const,
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: `Failed OCR job: ${doc.original_filename}${doc.error_message ? ` — ${String(doc.error_message).slice(0, 80)}` : ''}`,
        read_at: null,
        created_at: String(doc.created_at),
      })),
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

    return <NotificationsClient initialAlerts={feed} />;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('alerts')
    .select('*')
    .eq('company_id', ctx.activeCompany.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return <NotificationsClient initialAlerts={(data ?? []) as NotificationRow[]} />;
}
