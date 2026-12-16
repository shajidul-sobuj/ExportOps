import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ACTIVE_COMPANY_COOKIE } from '@/lib/auth/roles';
import { requireCompanyAuth } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { enforceRateLimit, RATE_LIMIT_MUTATION } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/api/response';
import { readJsonBody } from '@/lib/api/read-json';

const DeleteCompanySchema = z.object({
  confirm_name: z.string().trim().min(1, 'Type your company name to confirm deletion.'),
});

async function removeCompanyStoragePrefix(
  admin: ReturnType<typeof createAdminClient>,
  companyId: string
): Promise<void> {
  const bucket = admin.storage.from('documents');
  const { data: folders } = await bucket.list(companyId, { limit: 1000 });
  if (!folders || folders.length === 0) return;

  const toDelete: string[] = [];
  for (const item of folders) {
    const itemPath = `${companyId}/${item.name}`;
    if (item.id === null) {
      // Subfolder (e.g. {company_id}/{document_id}/...)
      const { data: nested } = await bucket.list(itemPath, { limit: 1000 });
      for (const child of nested ?? []) {
        toDelete.push(`${itemPath}/${child.name}`);
      }
    } else {
      toDelete.push(itemPath);
    }
  }

  if (toDelete.length > 0) {
    await bucket.remove(toDelete);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth({ roles: ['owner'] });
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'company_delete', RATE_LIMIT_MUTATION);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = DeleteCompanySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid input.');
  }

  if (parsed.data.confirm_name !== activeCompany.name) {
    return apiError(
      400,
      'name_mismatch',
      'Confirmation name does not match your company name exactly.'
    );
  }

  const admin = createAdminClient();
  await removeCompanyStoragePrefix(admin, activeCompany.id);

  const { error } = await admin.from('companies').delete().eq('id', activeCompany.id);
  if (error) {
    return apiError(500, 'company_delete_failed', 'Could not delete company data.');
  }

  const response = NextResponse.json({ deleted: true, company_id: activeCompany.id });
  response.cookies.delete(ACTIVE_COMPANY_COOKIE);
  return response;
}
