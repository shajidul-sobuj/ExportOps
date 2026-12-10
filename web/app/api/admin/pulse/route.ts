import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

/**
 * Lightweight live sync pulse for Platform Admins across the entire app.
 * Detects new pending billing invoices, plan upgrade requests, failed OCR jobs,
 * new companies, shipments, and audit events across all tenants while keeping
 * strict tenant RLS intact.
 */
export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const admin = createAdminClient();

  const [
    { data: latestAudit },
    { data: latestPendingInvoice },
    { data: latestPlanRequest },
    { count: companiesCount },
    { count: pendingInvoices },
    { count: newRequests },
    { count: failedDocs },
    { count: shipmentsCount },
  ] = await Promise.all([
    admin
      .from('audit_log')
      .select('id, action, entity, created_at')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from('billing_invoices')
      .select('id, company_id, invoice_number, plan, currency, amount, issued_at')
      .eq('status', 'pending')
      .order('issued_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from('plan_requests')
      .select('id, company_id, requested_plan, created_at')
      .eq('status', 'new')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from('companies').select('id', { count: 'exact', head: true }),
    admin
      .from('billing_invoices')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    admin
      .from('plan_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new'),
    admin
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'failed'),
    admin.from('shipments').select('id', { count: 'exact', head: true }),
  ]);

  const latestAuditId = latestAudit ? String(latestAudit.id) : '0';
  const latestInvId = latestPendingInvoice ? String(latestPendingInvoice.id) : '0';
  const latestReqId = latestPlanRequest ? String(latestPlanRequest.id) : '0';

  const fingerprint = [
    latestAuditId,
    latestInvId,
    latestReqId,
    companiesCount ?? 0,
    pendingInvoices ?? 0,
    newRequests ?? 0,
    failedDocs ?? 0,
    shipmentsCount ?? 0,
  ].join(':');

  let headline: string | null = null;
  if (latestPendingInvoice) {
    headline = `Pending invoice ${latestPendingInvoice.invoice_number} (${String(latestPendingInvoice.plan).toUpperCase()} · ${latestPendingInvoice.currency} ${latestPendingInvoice.amount})`;
  } else if (latestPlanRequest) {
    headline = `New upgrade request to ${String(latestPlanRequest.requested_plan).toUpperCase()}`;
  } else if (latestAudit) {
    headline = `Live update: ${latestAudit.action} (${latestAudit.entity})`;
  }

  return NextResponse.json({
    fingerprint,
    headline,
    latest_invoice_id: latestInvId,
    latest_request_id: latestReqId,
    latest_audit: latestAudit
      ? {
          id: latestAuditId,
          action: String(latestAudit.action),
          entity: String(latestAudit.entity),
          created_at: String(latestAudit.created_at),
        }
      : null,
    counts: {
      companies: companiesCount ?? 0,
      pending_invoices: pendingInvoices ?? 0,
      new_requests: newRequests ?? 0,
      failed_docs: failedDocs ?? 0,
      shipments: shipmentsCount ?? 0,
    },
    checked_at: new Date().toISOString(),
  });
}
