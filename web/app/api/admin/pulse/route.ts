import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

/**
 * Lightweight live sync pulse for the Super Admin Control Portal.
 * Returns a compact cross-tenant state fingerprint so `/admin` can auto-refresh
 * whenever any new company, invoice, upgrade request, failed OCR job, or audit
 * event occurs across tenants while keeping RLS intact.
 */
export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const admin = createAdminClient();

  const [
    { data: latestAudit },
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
  const fingerprint = [
    latestAuditId,
    companiesCount ?? 0,
    pendingInvoices ?? 0,
    newRequests ?? 0,
    failedDocs ?? 0,
    shipmentsCount ?? 0,
  ].join(':');

  return NextResponse.json({
    fingerprint,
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
