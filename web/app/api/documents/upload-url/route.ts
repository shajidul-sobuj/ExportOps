import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_UPLOAD_PROCESS } from '@/lib/security/rate-limit';
import { getPlanExpiredError, getPlanLimits, isPlanExpired } from '@/lib/plans';
import { getMonthlyUsage } from '@/lib/usage';
import {
  ALLOWED_UPLOAD_MIMES,
  DOC_TYPES,
  MAX_UPLOAD_BYTES,
  buildOriginalStoragePath,
} from '@/lib/documents/constants';
import { apiError } from '@/lib/api/response';
import { exportDemoOverlay } from '@/lib/auth/demo-client';
import { attachDemoOverlayCookie } from '@/lib/auth/demo-state';
import { readJsonBody } from '@/lib/api/read-json';

const UploadUrlSchema = z.object({
  shipment_id: z.string().uuid().nullable().optional(),
  doc_type: z.enum(DOC_TYPES),
  filename: z.string().trim().min(1, 'Filename is required.').max(255),
  mime_type: z.enum(ALLOWED_UPLOAD_MIMES, {
    errorMap: () => ({
      message:
        "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again.",
    }),
  }),
  size_bytes: z
    .number()
    .int()
    .positive('File cannot be empty.')
    .max(
      MAX_UPLOAD_BYTES,
      "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
    ),
});

export async function POST(request: NextRequest) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'upload_url', RATE_LIMIT_UPLOAD_PROCESS);
  if (limited) return limited;

  if (isPlanExpired(activeCompany)) {
    const expiredErr = getPlanExpiredError(activeCompany.plan);
    return apiError(403, expiredErr.code, expiredErr.message);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const parsed = UploadUrlSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid file.');
  }

  const usage = await getMonthlyUsage(activeCompany.id);
  const docsLimit = getPlanLimits(activeCompany.plan).docsPerMonth;
  if (usage.docs_processed >= docsLimit) {
    return apiError(
      403,
      'plan_limit',
      `You've reached this month's limit on your ${activeCompany.plan} plan. Request an upgrade to continue.`
    );
  }

  const supabase = await createClient();

  const db = await createWriteClient(supabase);

  if (parsed.data.shipment_id) {
    const { data: shipment } = await supabase
      .from('shipments')
      .select('id')
      .eq('company_id', activeCompany.id)
      .eq('id', parsed.data.shipment_id)
      .maybeSingle();

    if (!shipment) {
      return apiError(404, 'shipment_not_found', 'Shipment not found in your company.');
    }
  }

  const documentId = crypto.randomUUID();
  const storagePath = buildOriginalStoragePath(
    activeCompany.id,
    documentId,
    parsed.data.mime_type
  );

  const { error: insertErr } = await db.from('documents').insert({
    id: documentId,
    company_id: activeCompany.id,
    shipment_id: parsed.data.shipment_id ?? null,
    doc_type: parsed.data.doc_type,
    status: 'uploaded',
    storage_path: storagePath,
    original_filename: parsed.data.filename,
    mime_type: parsed.data.mime_type,
    size_bytes: parsed.data.size_bytes,
    uploaded_by: user.id,
  });

  if (insertErr) {
    return apiError(500, 'document_create_failed', 'Could not register document upload.');
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from('documents')
    .createSignedUploadUrl(storagePath);

  if (signErr || !signed) {
    // Clean up orphaned metadata row if signing fails
    await db
      .from('documents')
      .update({ status: 'failed', error_message: 'upload_url_failed' })
      .eq('id', documentId)
      .eq('company_id', activeCompany.id);
    return apiError(500, 'signed_url_failed', 'Could not create signed upload URL.');
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.upload_init',
    entity: 'document',
    entityId: documentId,
    after: {
      doc_type: parsed.data.doc_type,
      shipment_id: parsed.data.shipment_id ?? null,
      size_bytes: parsed.data.size_bytes,
    },
  });

  const response = NextResponse.json(
    {
      document_id: documentId,
      upload_url: signed.signedUrl,
      token: signed.token,
      storage_path: storagePath,
    },
    { status: 201 }
  );
  return attachDemoOverlayCookie(response, exportDemoOverlay(supabase));
}
