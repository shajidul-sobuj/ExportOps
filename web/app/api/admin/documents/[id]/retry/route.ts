import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { createAdminClient } from '@/lib/supabase/admin';
import { triggerWorkerExtract } from '@/lib/worker/client';
import { apiError } from '@/lib/api/response';

const UuidSchema = z.string().uuid();

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return apiError(401, 'unauthenticated', 'Please sign in.');
  if (!ctx.isPlatformAdmin) return apiError(403, 'forbidden', 'Admin access required.');

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  const admin = createAdminClient();
  const { data: doc } = await admin
    .from('documents')
    .select('id, company_id, original_filename, status, error_message')
    .eq('id', id)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updErr } = await admin
    .from('documents')
    .update({ status: 'queued', error_message: null, queued_at: nowIso })
    .eq('id', id)
    .select('id, company_id, original_filename, status')
    .single();

  if (updErr || !updated) {
    return apiError(500, 'retry_failed', 'Could not re-queue document.');
  }

  const workerResult = await triggerWorkerExtract(String(doc.id), String(doc.company_id));

  if (!workerResult.ok) {
    const errMsg = workerResult.status
      ? `OCR worker returned HTTP ${workerResult.status}.`
      : 'OCR worker is unreachable or not configured.';
    await admin
      .from('documents')
      .update({ status: 'failed', error_message: errMsg })
      .eq('id', id);

    await admin.from('audit_log').insert({
      company_id: doc.company_id,
      user_id: ctx.user.id,
      action: 'admin.document_retry_failed',
      entity: 'document',
      entity_id: id,
      before: { status: doc.status, error_message: doc.error_message },
      after: { status: 'failed', error_message: errMsg },
    });

    return apiError(502, 'worker_unavailable', errMsg);
  }

  await admin.from('audit_log').insert({
    company_id: doc.company_id,
    user_id: ctx.user.id,
    action: 'admin.document_retry',
    entity: 'document',
    entity_id: id,
    before: { status: doc.status, error_message: doc.error_message },
    after: { status: 'queued', worker_triggered: true },
  });

  return NextResponse.json({
    document: updated,
    worker: workerResult,
  });
}
