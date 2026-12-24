import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { sendUpgradeRequestEmails } from '@/lib/email/resend';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';
import { getLocale } from '@/lib/i18n/server';

const PlanRequestSchema = z.object({
  requested_plan: z.enum(['starter', 'growth', 'enterprise']),
  message: z.string().trim().max(1000).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = PlanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid plan request.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: reqRow, error } = await db
    .from('plan_requests')
    .insert({
      company_id: activeCompany.id,
      requested_plan: parsed.data.requested_plan,
      requested_by: user.id,
      message: parsed.data.message ?? null,
    })
    .select('*')
    .single();

  if (error || !reqRow) {
    return apiError(500, 'plan_request_failed', 'Could not submit upgrade request.');
  }

  if (user.email) {
    await sendUpgradeRequestEmails({
      companyName: activeCompany.name,
      requesterEmail: user.email,
      requestedPlan: parsed.data.requested_plan,
      message: parsed.data.message,
      locale: await getLocale(),
    });
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'plan.request',
    entity: 'plan_request',
    entityId: String(reqRow.id),
    after: { requested_plan: parsed.data.requested_plan },
  });

  await emitWorkspaceNotification({
    companyId: activeCompany.id,
    kind: 'plan_updated',
    severity: 'info',
    message: `Upgrade request submitted for ${parsed.data.requested_plan.toUpperCase()} plan.`,
    client: db,
  });

  return NextResponse.json({ request: reqRow }, { status: 201 });
}
