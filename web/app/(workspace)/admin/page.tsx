import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import { isAdminEmail } from '@/lib/auth/roles';
import { createAdminClient } from '@/lib/supabase/admin';
import { currentMonthStartIso } from '@/lib/usage';
import { formatAuditDetailsPreview } from '@/lib/audit/query';
import AdminConsoleClient, {
  type AdminAuditRow,
  type AdminCompanyRow,
  type AdminFailedDocRow,
  type AdminIntegrationItem,
  type AdminInvoiceRow,
  type AdminPlanRequestRow,
  type AdminShipmentRow,
  type AdminUserRow,
} from '@/components/workspace/AdminConsoleClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login?next=/admin');
  if (!ctx.isPlatformAdmin) redirect('/dashboard');
  const sp = await searchParams;

  const admin = createAdminClient();
  const monthStart = currentMonthStartIso();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const [
    { data: companies },
    { data: memberships },
    { data: profiles },
    { data: usageRows },
    { data: requests },
    { data: docs },
    { data: extractions },
    { data: recentAudits },
    { data: invoices },
    { data: shipments },
    usersResult,
  ] = await Promise.all([
    admin
      .from('companies')
      .select(
        'id, name, legal_name, country, plan, plan_expires_at, preferred_locale, billing_email, bin_vat_number, whatsapp_phone, whatsapp_alerts_enabled, email_digest_enabled, created_at'
      )
      .order('created_at', { ascending: false }),
    admin.from('memberships').select('company_id, user_id, role'),
    admin.from('profiles').select('id, full_name, phone'),
    admin
      .from('usage_counters')
      .select('company_id, docs_processed, shipments_created')
      .eq('month', monthStart),
    admin
      .from('plan_requests')
      .select('id, company_id, requested_plan, message, status, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    admin
      .from('documents')
      .select('id, company_id, doc_type, original_filename, status, error_message, created_at')
      .order('created_at', { ascending: false })
      .limit(300),
    admin.from('extractions').select('cost_usd, created_at').limit(1000),
    admin
      .from('audit_log')
      .select('id, company_id, user_id, action, entity, entity_id, after, created_at')
      .order('created_at', { ascending: false })
      .limit(120),
    admin
      .from('billing_invoices')
      .select(
        'id, company_id, invoice_number, plan, currency, amount, payment_method, payment_reference, status, issued_at, paid_at'
      )
      .order('issued_at', { ascending: false })
      .limit(80),
    admin
      .from('shipments')
      .select(
        'id, company_id, reference, buyer_name, port_of_loading, port_of_discharge, planned_ship_date, status, notes, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(60),
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }).catch(() => ({
      data: { users: [] },
      error: null,
    })),
  ]);

  const companyNameMap = new Map(
    (companies ?? []).map((c) => [String(c.id), String(c.name)])
  );

  const authUsers = usersResult.data?.users ?? [];
  const adminUserIds = new Set(
    authUsers.filter((u) => isAdminEmail(u.email)).map((u) => u.id)
  );
  const userEmailMap = new Map(authUsers.map((u) => [u.id, u.email ?? '(no email)']));

  const profileMap = new Map(
    (profiles ?? []).map((p) => [
      String(p.id),
      {
        fullName: (p.full_name as string | null) ?? null,
        phone: (p.phone as string | null) ?? null,
      },
    ])
  );

  const memberIdsByCompany = new Map<string, string[]>();
  const membersDetailByCompany = new Map<
    string,
    Array<{ userId: string; email: string; fullName: string | null; role: string }>
  >();
  const membershipsByUser = new Map<
    string,
    Array<{ companyId: string; companyName: string; role: string }>
  >();

  for (const m of memberships ?? []) {
    const cid = String(m.company_id);
    const uid = String(m.user_id);
    const role = String(m.role);

    const cidMembers = memberIdsByCompany.get(cid) ?? [];
    cidMembers.push(uid);
    memberIdsByCompany.set(cid, cidMembers);

    const detailList = membersDetailByCompany.get(cid) ?? [];
    detailList.push({
      userId: uid,
      email: userEmailMap.get(uid) ?? uid.slice(0, 8),
      fullName: profileMap.get(uid)?.fullName ?? null,
      role,
    });
    membersDetailByCompany.set(cid, detailList);

    const userList = membershipsByUser.get(uid) ?? [];
    userList.push({
      companyId: cid,
      companyName: companyNameMap.get(cid) ?? cid.slice(0, 8),
      role,
    });
    membershipsByUser.set(uid, userList);
  }

  const usageMap = new Map(
    (usageRows ?? []).map((u) => [
      String(u.company_id),
      { docs: Number(u.docs_processed ?? 0), ships: Number(u.shipments_created ?? 0) },
    ])
  );

  const allCompanyRows: (AdminCompanyRow & { isAdminSandbox: boolean })[] = (companies ?? []).map(
    (c) => {
      const cid = String(c.id);
      const u = usageMap.get(cid) ?? { docs: 0, ships: 0 };
      const cidMembers = memberIdsByCompany.get(cid) ?? [];
      const isAdminSandbox =
        cidMembers.length > 0 && cidMembers.every((uid) => adminUserIds.has(uid));
      return {
        id: cid,
        name: String(c.name),
        legal_name: (c.legal_name as string | null) ?? null,
        country: String(c.country ?? 'BD'),
        plan: String(c.plan),
        plan_expires_at: (c.plan_expires_at as string | null) ?? null,
        preferred_locale: (c.preferred_locale === 'bn' ? 'bn' : 'en') as 'en' | 'bn',
        billing_email: (c.billing_email as string | null) ?? null,
        bin_vat_number: (c.bin_vat_number as string | null) ?? null,
        whatsapp_phone: (c.whatsapp_phone as string | null) ?? null,
        whatsapp_alerts_enabled: Boolean(c.whatsapp_alerts_enabled),
        email_digest_enabled: c.email_digest_enabled !== false,
        created_at: String(c.created_at),
        members_count: cidMembers.length,
        members: membersDetailByCompany.get(cid) ?? [],
        docs_this_month: u.docs,
        shipments_this_month: u.ships,
        isAdminSandbox,
      };
    }
  );

  const customerCompanyIds = new Set(
    allCompanyRows.filter((c) => !c.isAdminSandbox).map((c) => c.id)
  );
  const companyRows: AdminCompanyRow[] = allCompanyRows
    .filter((c) => !c.isAdminSandbox)
    .map(({ isAdminSandbox: _skip, ...rest }) => rest);
  const sandboxCompanyRows: AdminCompanyRow[] = allCompanyRows
    .filter((c) => c.isAdminSandbox)
    .map(({ isAdminSandbox: _skip, ...rest }) => rest);

  const planRequestRows: AdminPlanRequestRow[] = (requests ?? []).map((r) => ({
    id: String(r.id),
    company_name: companyNameMap.get(String(r.company_id)) ?? String(r.company_id),
    requested_plan: String(r.requested_plan),
    message: (r.message as string | null) ?? null,
    status: String(r.status),
    created_at: String(r.created_at),
  }));

  const invoiceRows: AdminInvoiceRow[] = (invoices ?? []).map((inv) => ({
    id: String(inv.id),
    company_id: String(inv.company_id),
    company_name: companyNameMap.get(String(inv.company_id)) ?? String(inv.company_id),
    invoice_number: String(inv.invoice_number),
    plan: String(inv.plan),
    currency: String(inv.currency),
    amount: Number(inv.amount ?? 0),
    payment_method: String(inv.payment_method),
    payment_reference: (inv.payment_reference as string | null) ?? null,
    status: String(inv.status),
    issued_at: String(inv.issued_at),
    paid_at: (inv.paid_at as string | null) ?? null,
  }));

  const docRows = docs ?? [];
  const totalDocs = docRows.length;
  const failedDocsCount = docRows.filter((d) => d.status === 'failed').length;
  const docPipeline = {
    confirmed: docRows.filter((d) => d.status === 'confirmed').length,
    needs_review: docRows.filter((d) => d.status === 'needs_review').length,
    in_flight: docRows.filter((d) => d.status === 'queued' || d.status === 'processing' || d.status === 'uploaded').length,
    failed: failedDocsCount,
  };

  const problemDocs: AdminFailedDocRow[] = docRows
    .filter((d) => d.status === 'failed' || d.status === 'queued' || d.status === 'processing')
    .slice(0, 40)
    .map((d) => ({
      id: String(d.id),
      company_name: companyNameMap.get(String(d.company_id)) ?? String(d.company_id),
      doc_type: String(d.doc_type),
      original_filename: String(d.original_filename),
      status: String(d.status),
      error_message: (d.error_message as string | null) ?? null,
      created_at: String(d.created_at),
    }));

  const shipmentRows: AdminShipmentRow[] = (shipments ?? []).map((s) => ({
    id: String(s.id),
    company_name: companyNameMap.get(String(s.company_id)) ?? String(s.company_id),
    reference: String(s.reference),
    buyer_name: (s.buyer_name as string | null) ?? null,
    port_of_loading: (s.port_of_loading as string | null) ?? null,
    port_of_discharge: (s.port_of_discharge as string | null) ?? null,
    planned_ship_date: (s.planned_ship_date as string | null) ?? null,
    status: String(s.status),
    notes: (s.notes as string | null) ?? null,
    created_at: String(s.created_at),
  }));

  const nowMs = Date.now();
  const userRows: AdminUserRow[] = authUsers.map((u) => {
    const prof = profileMap.get(u.id);
    const bannedUntil = (u as unknown as { banned_until?: string | null }).banned_until ?? null;
    const isSuspended = Boolean(bannedUntil && Date.parse(bannedUntil) > nowMs);
    return {
      id: u.id,
      email: u.email ?? '(no email)',
      full_name: prof?.fullName || String(u.user_metadata?.full_name ?? '') || null,
      phone: prof?.phone ?? null,
      email_confirmed: Boolean(u.email_confirmed_at),
      suspended: isSuspended,
      is_platform_admin: isAdminEmail(u.email),
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      memberships: membershipsByUser.get(u.id) ?? [],
    };
  });

  const auditRows: AdminAuditRow[] = (recentAudits ?? []).map((a) => ({
    id: String(a.id),
    company_name: a.company_id
      ? companyNameMap.get(String(a.company_id)) ?? String(a.company_id)
      : 'Platform',
    action: String(a.action),
    entity: String(a.entity),
    entity_id: a.entity_id ? String(a.entity_id) : null,
    after_preview: formatAuditDetailsPreview(a.after),
    created_at: String(a.created_at),
  }));

  const extRows = extractions ?? [];
  const costs = extRows.map((e) => Number(e.cost_usd ?? 0)).filter((n) => Number.isFinite(n));
  const avgCostUsd = costs.length > 0 ? costs.reduce((a, b) => a + b, 0) / costs.length : 0;
  const monthCostUsd = extRows
    .filter((e) => String(e.created_at).slice(0, 10) >= monthStart)
    .reduce((sum, e) => sum + Number(e.cost_usd ?? 0), 0);

  const audits7d = (recentAudits ?? []).filter((a) => String(a.created_at) >= sevenDaysAgo);
  const confirmAudits = audits7d.filter((a) => a.action === 'document.confirm');
  const editedCounts = confirmAudits.map((a) => {
    const after = a.after as { changed_fields?: unknown } | null;
    return Array.isArray(after?.changed_fields) ? after.changed_fields.length : 0;
  });
  const avgHumanEditedFields =
    editedCounts.length > 0 ? editedCounts.reduce((a, b) => a + b, 0) / editedCounts.length : 0;

  // Only count active customer companies (exclude internal sandbox companies)
  const activeCompanies7d = new Set(
    audits7d
      .map((a) => String(a.company_id))
      .filter((cid) => customerCompanyIds.has(cid))
  ).size;

  const integrations: AdminIntegrationItem[] = [
    {
      name: 'Supabase Auth, Postgres & Storage',
      configured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() &&
          process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
      ),
      detail: 'URL + Anon + Service Role keys',
    },
    {
      name: 'FastAPI OCR & Rule Worker (EN + বাংলা)',
      configured: Boolean(process.env.WORKER_URL?.trim() && process.env.WORKER_SECRET?.trim()),
      detail:
        process.env.WORKER_URL?.trim() && process.env.WORKER_SECRET?.trim()
          ? 'WORKER_URL + WORKER_SECRET active'
          : !process.env.WORKER_URL?.trim() && !process.env.WORKER_SECRET?.trim()
            ? 'Missing WORKER_URL and WORKER_SECRET'
            : !process.env.WORKER_SECRET?.trim()
              ? 'Missing WORKER_SECRET in server env'
              : 'Missing WORKER_URL in server env',
    },
    {
      name: 'Google Web Search & Trade Research',
      configured: Boolean(
        (process.env.GOOGLE_SEARCH_API_KEY?.trim() && process.env.GOOGLE_SEARCH_CX?.trim()) ||
          process.env.GEMINI_API_KEY?.trim()
      ),
      detail: 'Google CSE or Gemini API key',
    },
    {
      name: 'Resend Email Digests & Invites',
      configured: Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()),
      detail: 'RESEND_API_KEY + EMAIL_FROM',
    },
    {
      name: 'WhatsApp Business Cloud Alerts',
      configured: Boolean(
        process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
      ),
      detail: 'Meta Graph Cloud API',
    },
    {
      name: 'SSLCommerz Self-Serve Billing',
      configured: Boolean(
        process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim()
      ),
      detail: 'Card / bKash / Nagad gateway',
    },
    {
      name: 'Daily Alerts & Expiry Cron',
      configured: Boolean(process.env.CRON_SECRET?.trim()),
      detail: '09:00 Asia/Dhaka schedule',
    },
    {
      name: 'Sentry Error Telemetry',
      configured: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()),
      detail: 'PII-redacted error tracking',
    },
  ];

  const showFreeTierWarning =
    process.env.NODE_ENV === 'production' && process.env.PAID_TIER !== 'true';

  return (
    <AdminConsoleClient
      initialTab={sp.tab}
      adminUserId={ctx.user.id}
      adminEmail={ctx.user.email ?? ''}
      companies={companyRows}
      sandboxCompanies={sandboxCompanyRows}
      users={userRows}
      invoices={invoiceRows}
      planRequests={planRequestRows}
      problemDocs={problemDocs}
      shipments={shipmentRows}
      audits={auditRows}
      integrations={integrations}
      docPipeline={docPipeline}
      metrics={{
        totalCompanies: companyRows.length,
        totalUsers: userRows.length,
        totalShipments: shipmentRows.length,
        totalDocsProcessed: totalDocs,
        failedDocs: failedDocsCount,
        failureRatePct: totalDocs > 0 ? (failedDocsCount / totalDocs) * 100 : 0,
        avgCostUsd,
        monthCostUsd,
        avgHumanEditedFields,
        activeCompanies7d,
        pendingInvoices: invoiceRows.filter((i) => i.status === 'pending').length,
      }}
      showFreeTierWarning={showFreeTierWarning}
    />
  );
}
