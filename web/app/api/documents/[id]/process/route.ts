import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import { enforceRateLimit, RATE_LIMIT_UPLOAD_PROCESS } from '@/lib/security/rate-limit';
import { detectMimeFromMagicBytes } from '@/lib/documents/constants';
import { getPlanExpiredError, isPlanExpired } from '@/lib/plans';
import { apiError } from '@/lib/api/response';
import { normalizeWorkerUrl } from '@/lib/worker/client';
import { exportDemoOverlay } from '@/lib/auth/demo-client';
import { attachDemoOverlayCookie } from '@/lib/auth/demo-state';

const UuidSchema = z.string().uuid();

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  const { user, activeCompany } = auth.ctx;
  const limited = await enforceRateLimit(user.id, 'doc_process', RATE_LIMIT_UPLOAD_PROCESS);
  if (limited) return limited;

  if (isPlanExpired(activeCompany)) {
    const expiredErr = getPlanExpiredError(activeCompany.plan);
    return apiError(403, expiredErr.code, expiredErr.message);
  }
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: doc, error: fetchErr } = await supabase
    .from('documents')
    .select('id, company_id, status, storage_path, doc_type')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (fetchErr) {
    return apiError(500, 'document_fetch_failed', 'Could not load document.');
  }
  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  // Idempotency: if already processing, return 202 without re-dispatching
  if (doc.status === 'processing') {
    return NextResponse.json({ accepted: true, status: 'processing' }, { status: 202 });
  }

  // Interactive demo testing mode: immediately populate a reviewable extraction without external worker
  if (auth.ctx.isDemoMode) {
    await db
      .from('documents')
      .update({ status: 'needs_review', error_message: null, page_count: 1 })
      .eq('id', documentId)
      .eq('company_id', activeCompany.id);

    await db.from('extractions').upsert({
      company_id: activeCompany.id,
      document_id: documentId,
      is_current: true,
      raw_json:
        doc.doc_type === 'letter_of_credit'
          ? {
              lc_number: 'LC-2026-DEMO',
              currency: 'USD',
              amount: 95000,
              tolerance_plus_percent: 5,
              tolerance_minus_percent: 5,
              applicant_name: 'Northwind Retail GmbH',
              beneficiary_name: 'Sample Garments Ltd',
              expiry_date: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
            }
          : doc.doc_type === 'packing_list'
            ? {
                packing_list_number: 'PL-2026/DEMO',
                invoice_number: 'INV-2026/045',
                exporter_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
                total_quantity: 6000,
                quantity_unit: 'PCS',
                gross_weight_kg: 1850,
                net_weight_kg: 1700,
              }
            : {
                invoice_number: 'INV-2026/DEMO',
                currency: 'USD',
                total_amount: 45000,
                seller_name: 'স্যাম্পল গার্মেন্টস লিমিটেড',
                buyer_name: 'Northwind Retail GmbH',
                total_quantity: 6000,
                quantity_unit: 'PCS',
              },
      reviewed_json: null,
      field_boxes: {},
      warnings: ['Demo mode synthetic extraction — review and confirm fields.'],
    });

    const response = NextResponse.json({ accepted: true, status: 'needs_review' }, { status: 202 });
    return attachDemoOverlayCookie(response, exportDemoOverlay(supabase));
  }

  // Verify magic bytes server-side before queueing worker extraction (Section 7.2 & 15.1)
  const { data: blob, error: downloadErr } = await supabase.storage
    .from('documents')
    .download(String(doc.storage_path));

  if (downloadErr || !blob) {
    return apiError(
      400,
      'file_not_uploaded',
      'Uploaded file was not found in storage. Please re-upload and try again.'
    );
  }

  const headerBytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const detectedMime = detectMimeFromMagicBytes(headerBytes);
  if (!detectedMime) {
    await db
      .from('documents')
      .update({
        status: 'failed',
        error_message: 'Invalid file format detected (failed magic-byte validation).',
      })
      .eq('id', documentId)
      .eq('company_id', activeCompany.id);

    return apiError(
      400,
      'invalid_file_type',
      "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    await db
      .from('documents')
      .update({
        status: 'failed',
        error_message: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the web server.',
      })
      .eq('id', documentId)
      .eq('company_id', activeCompany.id);
    return apiError(
      503,
      'queue_not_configured',
      "We couldn't read this document. You can retry, or enter the details manually."
    );
  }

  // Mark queued before enqueuing so a fast-polling worker claiming the job won't race back to 'queued'.
  await db
    .from('documents')
    .update({ status: 'queued', error_message: null, queued_at: new Date().toISOString() })
    .eq('id', documentId)
    .eq('company_id', activeCompany.id);

  // Enqueue durably in processing_jobs via service role; ignore 23505 (already active job) for idempotency.
  const { error: enqueueErr } = await admin.from('processing_jobs').insert({
    company_id: activeCompany.id,
    document_id: documentId,
    status: 'queued',
  });

  if (enqueueErr && enqueueErr.code !== '23505') {
    await db
      .from('documents')
      .update({
        status: 'failed',
        error_message: 'Could not enqueue document processing job.',
      })
      .eq('id', documentId)
      .eq('company_id', activeCompany.id);
    return apiError(
      500,
      'enqueue_failed',
      "We couldn't read this document. You can retry, or enter the details manually."
    );
  }

  // Fire-and-forget kick so the worker wakes immediately without failing the enqueue if restarting.
  const workerUrl = normalizeWorkerUrl(process.env.WORKER_URL);
  const workerSecret = process.env.WORKER_SECRET?.trim();
  if (workerUrl && workerSecret) {
    void fetch(`${workerUrl}/v1/process`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': workerSecret,
      },
      body: JSON.stringify({
        document_id: documentId,
        company_id: activeCompany.id,
      }),
      signal: AbortSignal.timeout(5_000),
    }).catch(() => undefined);
  }

  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.queued',
    entity: 'document',
    entityId: documentId,
    after: { doc_type: doc.doc_type, detected_mime: detectedMime },
  });

  return NextResponse.json({ accepted: true, status: 'queued' }, { status: 202 });
}
