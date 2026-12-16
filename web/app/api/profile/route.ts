import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { canManageMembers } from '@/lib/auth/roles';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const ProfilePatchSchema = z.object({
  full_name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  company_name: z.string().trim().min(2).max(120).optional(),
  legal_name: z.string().trim().max(200).nullable().optional(),
  preferred_locale: z.enum(['en', 'bn']).optional(),
  whatsapp_phone: z.string().trim().max(32).nullable().optional(),
  whatsapp_alerts_enabled: z.boolean().optional(),
  email_digest_enabled: z.boolean().optional(),
  billing_email: z.string().trim().email().max(160).nullable().or(z.literal('')).optional(),
  bin_vat_number: z.string().trim().max(64).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = ProfilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  const { user, activeCompany, role } = auth.ctx;
  const supabase = await createClient();

  if (parsed.data.full_name !== undefined || parsed.data.phone !== undefined) {
    const profilePatch: Record<string, unknown> = {};
    if (parsed.data.full_name !== undefined) profilePatch.full_name = parsed.data.full_name;
    if (parsed.data.phone !== undefined) profilePatch.phone = parsed.data.phone;
    const { error: profErr } = await supabase
      .from('profiles')
      .update(profilePatch)
      .eq('id', user.id);
    if (profErr) {
      return apiError(500, 'profile_update_failed', 'Could not save profile changes.');
    }
  }

  const hasCompanyChanges =
    parsed.data.company_name !== undefined ||
    parsed.data.legal_name !== undefined ||
    parsed.data.preferred_locale !== undefined ||
    parsed.data.whatsapp_phone !== undefined ||
    parsed.data.whatsapp_alerts_enabled !== undefined ||
    parsed.data.email_digest_enabled !== undefined ||
    parsed.data.billing_email !== undefined ||
    parsed.data.bin_vat_number !== undefined;

  if (hasCompanyChanges) {
    if (!canManageMembers(role)) {
      return apiError(403, 'forbidden', 'Only owners and admins can edit company details.');
    }
    const compPatch: Record<string, unknown> = {};
    if (parsed.data.company_name !== undefined) compPatch.name = parsed.data.company_name;
    if (parsed.data.legal_name !== undefined) compPatch.legal_name = parsed.data.legal_name;
    if (parsed.data.preferred_locale !== undefined) compPatch.preferred_locale = parsed.data.preferred_locale;
    if (parsed.data.whatsapp_phone !== undefined) {
      compPatch.whatsapp_phone = parsed.data.whatsapp_phone ? parsed.data.whatsapp_phone : null;
    }
    if (parsed.data.whatsapp_alerts_enabled !== undefined) {
      compPatch.whatsapp_alerts_enabled = parsed.data.whatsapp_alerts_enabled;
    }
    if (parsed.data.email_digest_enabled !== undefined) {
      compPatch.email_digest_enabled = parsed.data.email_digest_enabled;
    }
    if (parsed.data.billing_email !== undefined) {
      compPatch.billing_email = parsed.data.billing_email ? parsed.data.billing_email : null;
    }
    if (parsed.data.bin_vat_number !== undefined) {
      compPatch.bin_vat_number = parsed.data.bin_vat_number ? parsed.data.bin_vat_number : null;
    }

    const { error: compErr } = await supabase
      .from('companies')
      .update(compPatch)
      .eq('id', activeCompany.id);
    if (compErr) {
      return apiError(500, 'company_update_failed', 'Could not save company settings.');
    }
    await writeAuditLog({
      companyId: activeCompany.id,
      userId: user.id,
      action: 'company.update',
      entity: 'company',
      entityId: activeCompany.id,
      after: compPatch,
    });
  }

  return NextResponse.json({ updated: true });
}
