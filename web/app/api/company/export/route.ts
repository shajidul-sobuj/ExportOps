import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_MUTATION } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/api/response';

export async function GET() {
  const auth = await requireCompanyAuth({ roles: ['owner', 'admin'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'company_export', RATE_LIMIT_MUTATION);
  if (limited) return limited;

  const supabase = await createClient();
  const companyId = activeCompany.id;

  const [
    shipRes,
    lcRes,
    bondRes,
    utilRes,
    docRes,
    discRes,
    alertRes,
    auditRes,
  ] = await Promise.all([
    supabase
      .from('shipments')
      .select('id, reference, buyer_name, po_numbers, lc_id, status, port_of_loading, port_of_discharge, planned_ship_date, notes, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('lcs')
      .select('id, lc_number, currency, amount, tol_plus, tol_minus, issue_date, expiry_date, latest_shipment_date, applicant_name, beneficiary_name, incoterm, status, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('bond_entries')
      .select('id, kind, reference_no, issuer, material_description, allowed_qty, unit, issue_date, expiry_date, status, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('bond_utilizations')
      .select('id, bond_entry_id, shipment_id, qty_used, used_on, note')
      .eq('company_id', companyId),
    supabase
      .from('documents')
      .select('id, shipment_id, doc_type, status, original_filename, mime_type, size_bytes, page_count, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('discrepancies')
      .select('id, shipment_id, rule_id, severity, title, detail, field_a, value_a, field_b, value_b, status, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('alerts')
      .select('id, kind, severity, due_date, message, read_at, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('audit_log')
      .select('id, action, entity, entity_id, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (shipRes.error || lcRes.error || bondRes.error || docRes.error) {
    return apiError(500, 'export_failed', 'Could not export company data.');
  }

  await writeAuditLog({
    companyId,
    userId: user.id,
    action: 'company.export',
    entity: 'company',
    entityId: companyId,
  });

  const payload = {
    exported_at: new Date().toISOString(),
    company: {
      id: activeCompany.id,
      name: activeCompany.name,
      legal_name: activeCompany.legal_name,
      country: activeCompany.country,
      plan: activeCompany.plan,
    },
    counts: {
      shipments: (shipRes.data ?? []).length,
      lcs: (lcRes.data ?? []).length,
      bond_entries: (bondRes.data ?? []).length,
      documents: (docRes.data ?? []).length,
      discrepancies: (discRes.data ?? []).length,
    },
    shipments: shipRes.data ?? [],
    lcs: lcRes.data ?? [],
    bond_entries: bondRes.data ?? [],
    bond_utilizations: utilRes.data ?? [],
    documents: docRes.data ?? [],
    discrepancies: discRes.data ?? [],
    alerts: alertRes.data ?? [],
    audit_log: auditRes.data ?? [],
  };

  const slug = activeCompany.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'company';
  const dateStr = new Date().toISOString().slice(0, 10);

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="exportops-${slug}-${dateStr}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
