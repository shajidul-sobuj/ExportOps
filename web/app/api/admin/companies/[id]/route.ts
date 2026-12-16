import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const UuidSchema = z.string().uuid();

const PatchAdminCompanySchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  legal_name: z.string().trim().max(200).nullable().optional(),
  country: z.string().trim().min(2).max(10).optional(),
  plan: z.enum(['pilot', 'starter', 'growth', 'enterprise']).optional(),
  plan_expires_at: z.string().nullable().optional(),
  preferred_locale: z.enum(['en', 'bn']).optional(),
  billing_email: z.string().trim().email().nullable().optional().or(z.literal('')),
  bin_vat_number: z.string().trim().max(80).nullable().optional(),
  whatsapp_phone: z.string().trim().max(30).nullable().optional(),
  whatsapp_alerts_enabled: z.boolean().optional(),
  email_digest_enabled: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id: companyId } = await context.params;
  if (!UuidSchema.safeParse(companyId).success) {
    return apiError(400, 'invalid_id', 'Invalid company ID.');
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Invalid JSON body.');
  }

  const parsed = PatchAdminCompanySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('companies')
    .select('*')
    .eq('id', companyId)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Company not found.');
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.legal_name !== undefined) patch.legal_name = parsed.data.legal_name || null;
  if (parsed.data.country !== undefined) patch.country = parsed.data.country.toUpperCase();
  if (parsed.data.plan !== undefined) patch.plan = parsed.data.plan;
  if (parsed.data.plan_expires_at !== undefined) {
    if (parsed.data.plan_expires_at) {
      const ms = Date.parse(parsed.data.plan_expires_at);
      if (Number.isNaN(ms)) {
        return apiError(400, 'validation_error', 'plan_expires_at must be a valid date.');
      }
      patch.plan_expires_at = new Date(ms).toISOString();
    } else {
      patch.plan_expires_at = null;
    }
  }
  if (parsed.data.preferred_locale !== undefined) {
    patch.preferred_locale = parsed.data.preferred_locale;
  }
  if (parsed.data.billing_email !== undefined) {
    patch.billing_email = parsed.data.billing_email || null;
  }
  if (parsed.data.bin_vat_number !== undefined) {
    patch.bin_vat_number = parsed.data.bin_vat_number || null;
  }
  if (parsed.data.whatsapp_phone !== undefined) {
    patch.whatsapp_phone = parsed.data.whatsapp_phone || null;
  }
  if (parsed.data.whatsapp_alerts_enabled !== undefined) {
    patch.whatsapp_alerts_enabled = parsed.data.whatsapp_alerts_enabled;
  }
  if (parsed.data.email_digest_enabled !== undefined) {
    patch.email_digest_enabled = parsed.data.email_digest_enabled;
  }

  if (Object.keys(patch).length === 0) {
    return apiError(400, 'validation_error', 'No editable fields provided.');
  }

  const { data: updated, error } = await admin
    .from('companies')
    .update(patch)
    .eq('id', companyId)
    .select('*')
    .single();

  if (error || !updated) {
    return apiError(500, 'update_failed', 'Could not update company details.');
  }

  await admin.from('audit_log').insert({
    company_id: companyId,
    user_id: ctx.user.id,
    action: 'admin.company_update',
    entity: 'company',
    entity_id: companyId,
    before: { name: existing.name, plan: existing.plan },
    after: patch,
  });

  return NextResponse.json({ company: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id: companyId } = await context.params;
  if (!UuidSchema.safeParse(companyId).success) {
    return apiError(400, 'invalid_id', 'Invalid company ID.');
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('companies')
    .select('id, name')
    .eq('id', companyId)
    .maybeSingle();

  if (!existing) {
    return apiError(404, 'not_found', 'Company not found.');
  }

  // Clean up any uploaded document objects in storage under {companyId}/
  try {
    const { data: docs } = await admin
      .from('documents')
      .select('storage_path')
      .eq('company_id', companyId);
    const paths = (docs ?? [])
      .map((d) => String(d.storage_path ?? '').trim())
      .filter(Boolean);
    if (paths.length > 0) {
      await admin.storage.from('documents').remove(paths);
    }
  } catch {
    // Best-effort storage cleanup before DB cascade delete
  }

  const { error: delErr } = await admin.from('companies').delete().eq('id', companyId);
  if (delErr) {
    return apiError(500, 'delete_failed', 'Could not delete company.');
  }

  return NextResponse.json({ deleted: true, id: companyId, name: existing.name });
}
