import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { currentMonthStartIso } from '@/lib/usage';
import AdminConsoleClient, {
  type AdminCompanyRow,
  type AdminPlanRequestRow,
} from '@/components/workspace/AdminConsoleClient';

export default async function AdminPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (!ctx.isPlatformAdmin) redirect('/dashboard');

  const admin = createAdminClient();
  const monthStart = currentMonthStartIso();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const [
    { data: companies },
    { data: memberships },
    { data: usageRows },
    { data: requests },
    { data: docs },
    { data: extractions },
    { data: recentAudits },
  ] = await Promise.all([
    admin.from('companies').select('id, name, plan, plan_expires_at, created_at').order('created_at', { ascending: false }),
    admin.from('memberships').select('company_id'),
    admin.from('usage_counters').select('company_id, docs_processed, shipments_created').eq('month', monthStart),
    admin.from('plan_requests').select('id, company_id, requested_plan, message, status, created_at').order('created_at', { ascending: false }).limit(50),
    admin.from('documents').select('id, status'),
    admin.from('extractions').select('cost_usd, created_at'),
    admin.from('audit_log').select('company_id, action, after, created_at').gte('created_at', sevenDaysAgo),
  ]);

  const memCount = new Map<string, number>();
  for (const m of memberships ?? []) {
    const cid = String(m.company_id);
    memCount.set(cid, (memCount.get(cid) ?? 0) + 1);
  }
  const usageMap = new Map(
    (usageRows ?? []).map((u) => [
      String(u.company_id),
      { docs: Number(u.docs_processed ?? 0), ships: Number(u.shipments_created ?? 0) },
    ])
  );
  const companyNameMap = new Map((companies ?? []).map((c) => [String(c.id), String(c.name)]));

  const companyRows: AdminCompanyRow[] = (companies ?? []).map((c) => {
    const u = usageMap.get(String(c.id)) ?? { docs: 0, ships: 0 };
    return {
      id: String(c.id),
      name: String(c.name),
      plan: String(c.plan),
      plan_expires_at: (c.plan_expires_at as string | null) ?? null,
      created_at: String(c.created_at),
      members_count: memCount.get(String(c.id)) ?? 0,
      docs_this_month: u.docs,
      shipments_this_month: u.ships,
    };
  });

  const planRequestRows: AdminPlanRequestRow[] = (requests ?? []).map((r) => ({
    id: String(r.id),
    company_name: companyNameMap.get(String(r.company_id)) ?? String(r.company_id),
    requested_plan: String(r.requested_plan),
    message: (r.message as string | null) ?? null,
    status: String(r.status),
    created_at: String(r.created_at),
  }));

  const docRows = docs ?? [];
  const totalDocs = docRows.length;
  const failedDocs = docRows.filter((d) => d.status === 'failed').length;
  const extRows = extractions ?? [];
  const costs = extRows.map((e) => Number(e.cost_usd ?? 0)).filter((n) => Number.isFinite(n));
  const avgCostUsd = costs.length > 0 ? costs.reduce((a, b) => a + b, 0) / costs.length : 0;
  const monthCostUsd = extRows
    .filter((e) => String(e.created_at).slice(0, 10) >= monthStart)
    .reduce((sum, e) => sum + Number(e.cost_usd ?? 0), 0);

  const confirmAudits = (recentAudits ?? []).filter((a) => a.action === 'document.confirm');
  const editedCounts = confirmAudits.map((a) => {
    const after = a.after as { changed_fields?: unknown } | null;
    return Array.isArray(after?.changed_fields) ? after.changed_fields.length : 0;
  });
  const avgHumanEditedFields =
    editedCounts.length > 0 ? editedCounts.reduce((a, b) => a + b, 0) / editedCounts.length : 0;

  const activeCompanies7d = new Set(
    (recentAudits ?? []).map((a) => String(a.company_id)).filter(Boolean)
  ).size;

  const showFreeTierWarning =
    process.env.NODE_ENV === 'production' && process.env.PAID_TIER !== 'true';

  return (
    <AdminConsoleClient
      companies={companyRows}
      planRequests={planRequestRows}
      metrics={{
        totalDocsProcessed: totalDocs,
        failedDocs,
        failureRatePct: totalDocs > 0 ? (failedDocs / totalDocs) * 100 : 0,
        avgCostUsd,
        monthCostUsd,
        avgHumanEditedFields,
        activeCompanies7d,
      }}
      showFreeTierWarning={showFreeTierWarning}
    />
  );
}
