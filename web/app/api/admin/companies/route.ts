import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const CreateAdminCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(140),
  legal_name: z.string().trim().max(200).nullable().optional(),
  country: z.string().trim().min(2).max(10).optional().default('BD'),
  plan: z.enum(['pilot', 'starter', 'growth', 'enterprise']).optional().default('pilot'),
  billing_email: z.string().trim().email().nullable().optional().or(z.literal('')),
  bin_vat_number: z.string().trim().max(80).nullable().optional(),
  owner_email: z.string().trim().email().nullable().optional().or(z.literal('')),
});

export async function POST(request: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = CreateAdminCompanySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const admin = createAdminClient();
  const expiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();

  const { data: created, error } = await admin
    .from('companies')
    .insert({
      name: parsed.data.name,
      legal_name: parsed.data.legal_name || null,
      country: parsed.data.country.toUpperCase(),
      plan: parsed.data.plan,
      plan_expires_at: expiresAt,
      billing_email: parsed.data.billing_email || null,
      bin_vat_number: parsed.data.bin_vat_number || null,
    })
    .select('*')
    .single();

  if (error || !created) {
    return apiError(500, 'company_create_failed', 'Could not create company.');
  }

  // Optionally attach an existing registered user as owner
  let attachedOwner = false;
  if (parsed.data.owner_email) {
    const targetEmail = parsed.data.owner_email.toLowerCase();
    const { data: userList } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const matched = (userList?.users ?? []).find(
      (u) => (u.email ?? '').toLowerCase() === targetEmail
    );
    if (matched) {
      await admin.from('memberships').upsert({
        company_id: created.id,
        user_id: matched.id,
        role: 'owner',
      });
      attachedOwner = true;
    }
  }

  await admin.from('audit_log').insert({
    company_id: created.id,
    user_id: ctx.user.id,
    action: 'admin.company_create',
    entity: 'company',
    entity_id: String(created.id),
    after: { name: created.name, plan: created.plan, attached_owner: attachedOwner },
  });

  return NextResponse.json({ company: created, attached_owner: attachedOwner }, { status: 201 });
}
