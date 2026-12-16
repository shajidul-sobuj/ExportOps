import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const AdminPlanSchema = z.object({
  plan: z.enum(['pilot', 'starter', 'growth', 'enterprise']),
  extend_days: z.number().int().min(1).max(365).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return apiError(401, 'unauthenticated', 'Please sign in.');
  }
  if (!ctx.isPlatformAdmin) {
    return apiError(403, 'forbidden', 'Admin access required.');
  }

  const { id: companyId } = await context.params;
  if (!UuidSchema.safeParse(companyId).success) {
    return apiError(400, 'invalid_id', 'Invalid company ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = AdminPlanSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid plan.');
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('companies')
    .select('id, plan, plan_expires_at')
    .eq('id', companyId)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Company not found.');
  }

  const patch: Record<string, unknown> = { plan: parsed.data.plan };
  if (parsed.data.extend_days) {
    const baseMs = Math.max(
      Date.now(),
      existing.plan_expires_at ? Date.parse(String(existing.plan_expires_at)) : Date.now()
    );
    patch.plan_expires_at = new Date(baseMs + parsed.data.extend_days * 86_400_000).toISOString();
  }

  const { data: updated, error } = await admin
    .from('companies')
    .update(patch)
    .eq('id', companyId)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'plan_update_failed', 'Could not update company plan.');
  }

  await admin.from('audit_log').insert({
    company_id: companyId,
    user_id: ctx.user.id,
    action: 'admin.plan_update',
    entity: 'company',
    entity_id: companyId,
    before: existing,
    after: updated,
  });

  await emitWorkspaceNotification({
    companyId,
    kind: 'plan_updated',
    severity: 'info',
    message: `Workspace subscription updated to ${parsed.data.plan.toUpperCase()}${parsed.data.extend_days ? ` (+${parsed.data.extend_days}d)` : ''}.`,
    client: admin,
  });

  return NextResponse.json({ company: updated });
}
