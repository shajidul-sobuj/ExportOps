import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();
const StatusSchema = z.object({
  status: z.enum(['new', 'contacted', 'done', 'declined']),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid request ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON.');
  }

  const parsed = StatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', 'Invalid status.');
  }

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from('plan_requests')
    .update({ status: parsed.data.status })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'update_failed', 'Could not update plan request.');
  }

  await admin.from('audit_log').insert({
    company_id: updated.company_id,
    user_id: ctx.user.id,
    action: 'admin.plan_request_status',
    entity: 'plan_request',
    entity_id: id,
    after: { status: parsed.data.status },
  });

  return NextResponse.json({ request: updated });
}
