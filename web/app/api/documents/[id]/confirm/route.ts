import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { recheckShipment, revalidateShipmentsForLc } from '@/lib/shipments/revalidate';
import { MAX_PRESENTATION_DAYS } from '@/lib/alerts/compute';
import { createWriteClient } from '@/lib/supabase/write';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireCompanyAuth, writeAuditLog } from '@/lib/auth/tenancy';
import {
  diffChangedFields,
  getExtractionSchema,
  getMissingConfirmFields,
  type BillOfLadingExtraction,
  type InvoiceExtraction,
  type LetterOfCreditExtraction,
  type PackingListExtraction,
  type UtilizationDeclarationExtraction,
} from '@/lib/schemas/extraction';
import { refuseIfIssued } from '@/lib/orders/issued';
import { apiError } from '@/lib/api/response';
import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { readJsonBody } from '@/lib/api/read-json';
import { computeLcAmendmentDiff, mergeAmendedLcTerms, recordLcAmendment } from '@/lib/bonds/lc-amendments';
import { syncAutoUdUtilizationForShipment } from '@/lib/bonds/ud-utilization';

// Every linked shipment is re-checked when LC terms change.
export const maxDuration = 60;

const UuidSchema = z.string().uuid();
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toIsoDateOrNull(v: string | null | undefined): string | null {
  if (!v) return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  if (ISO_DATE_RE.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function clampTolerance(v: number | null | undefined): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.min(100, Math.max(0, Math.round(v * 100) / 100));
}

async function cancelActiveJobsForDocument(companyId: string, documentId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin
      .from('processing_jobs')
      .update({ status: 'failed', last_error: 'superseded_by_review' })
      .eq('company_id', companyId)
      .eq('document_id', documentId)
      .in('status', ['queued', 'running']);
  } catch {
    // Non-fatal if service role is unconfigured (e.g. demo mode / unit tests).
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireCompanyAuth();
  if (!auth.ok) return auth.response;

  const { id: documentId } = await context.params;
  if (!UuidSchema.safeParse(documentId).success) {
    return apiError(400, 'invalid_id', 'Invalid document ID.');
  }

  let body: { reviewed_json?: unknown };
  try {
    body = await readJsonBody<{ reviewed_json?: unknown }>(request, 4 * 1024 * 1024);
  } catch {
    return apiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }

  const { user, activeCompany } = auth.ctx;
  const supabase = await createClient();
  const db = await createWriteClient(supabase);

  const { data: doc } = await supabase
    .from('documents')
    .select('id, company_id, shipment_id, doc_type, status')
    .eq('company_id', activeCompany.id)
    .eq('id', documentId)
    .maybeSingle();

  if (!doc) {
    return apiError(404, 'not_found', 'Document not found.');
  }
  const issuedErr = await refuseIfIssued(supabase, activeCompany.id, documentId);
  if (issuedErr) return issuedErr;

  const docType = String(doc.doc_type);
  const schema = getExtractionSchema(docType);
  if (!schema) {
    return apiError(400, 'unsupported_doc_type', 'This document type cannot be confirmed via form.');
  }

  const parsed = schema.safeParse(body.reviewed_json);
  if (!parsed.success) {
    return apiError(
      400,
      'validation_error',
      parsed.error.issues[0]?.message ?? 'Invalid document fields.'
    );
  }

  const reviewedData = parsed.data as Record<string, unknown>;
  const period = reviewedData.presentation_period_days;
  if (docType === 'letter_of_credit' && typeof period === 'number' && (period < 0 || period > MAX_PRESENTATION_DAYS)) {
    return apiError(400, 'validation_error', `Presentation period must be between 0 and ${MAX_PRESENTATION_DAYS} days.`);
  }
  const missingFields = getMissingConfirmFields(docType, reviewedData);
  if (missingFields.length > 0) {
    return apiError(
      400,
      'missing_required_fields',
      `Please fill required fields before confirming: ${missingFields.join(', ')}.`
    );
  }

  const { data: currentExt } = await supabase
    .from('extractions')
    .select('id, raw_json')
    .eq('company_id', activeCompany.id)
    .eq('document_id', documentId)
    .eq('is_current', true)
    .maybeSingle();

  const nowIso = new Date().toISOString();
  const rawJson = (currentExt?.raw_json as Record<string, unknown> | null) ?? null;

  if (currentExt) {
    const { error: extUpdErr } = await db
      .from('extractions')
      .update({
        reviewed_json: reviewedData,
        confirmed_by: user.id,
        confirmed_at: nowIso,
      })
      .eq('id', currentExt.id)
      .eq('company_id', activeCompany.id);

    if (extUpdErr) {
      return apiError(500, 'confirm_failed', 'Could not save confirmed extraction.');
    }
  } else {
    const { error: extInsErr } = await db.from('extractions').insert({
      company_id: activeCompany.id,
      document_id: documentId,
      version: 1,
      is_current: true,
      pipeline: 'manual',
      model: 'manual',
      raw_json: null,
      reviewed_json: reviewedData,
      confirmed_by: user.id,
      confirmed_at: nowIso,
    });
    if (extInsErr) {
      return apiError(500, 'confirm_failed', 'Could not save manual confirmation.');
    }
  }

  const { data: updatedDoc, error: docUpdErr } = await db
    .from('documents')
    .update({ status: 'confirmed', error_message: null })
    .eq('id', documentId)
    .eq('company_id', activeCompany.id)
    .select('*')
    .single();

  if (docUpdErr || !updatedDoc) {
    return apiError(500, 'confirm_failed', 'Could not mark document confirmed.');
  }

  if (!auth.ctx.isDemoMode) {
    await cancelActiveJobsForDocument(activeCompany.id, documentId);
  }

  const changedFields = diffChangedFields(rawJson, reviewedData);
  await writeAuditLog({
    companyId: activeCompany.id,
    userId: user.id,
    action: 'document.confirm',
    entity: 'document',
    entityId: documentId,
    before: rawJson,
    after: { ...reviewedData, changed_fields: changedFields },
  });

  // Section 7.4: side effects by document type
  let suggestedLc: { id: string; lc_number: string } | null = null;
  let upsertedLcId: string | null = null;

  if (docType === 'letter_of_credit') {
    const lc = parsed.data as LetterOfCreditExtraction;
    const lcNumber = (lc.lc_number ?? '').trim();

    const { data: existingLc } = await supabase
      .from('lcs')
      .select('*')
      .eq('company_id', activeCompany.id)
      .eq('lc_number', lcNumber)
      .maybeSingle();

    const statedTerms = {
      company_id: activeCompany.id,
      document_id: documentId,
      lc_number: lcNumber,
      issue_date: toIsoDateOrNull(lc.issue_date),
      expiry_date: toIsoDateOrNull(lc.expiry_date),
      latest_shipment_date: toIsoDateOrNull(lc.latest_shipment_date),
      presentation_days: lc.presentation_period_days,
      applicant_name: lc.applicant_name,
      beneficiary_name: lc.beneficiary_name,
      issuing_bank: lc.issuing_bank,
      advising_bank: lc.advising_bank,
      currency: lc.currency,
      amount: lc.amount,
      tol_plus: lc.tolerance_plus_percent === null ? null : clampTolerance(lc.tolerance_plus_percent),
      tol_minus: lc.tolerance_minus_percent === null ? null : clampTolerance(lc.tolerance_minus_percent),
      partial_allowed: lc.partial_shipments_allowed,
      transhipment_allowed: lc.transhipment_allowed,
      incoterm: lc.incoterm,
      port_of_loading: lc.port_of_loading,
      port_of_discharge: lc.port_of_discharge,
      required_documents: lc.required_documents,
      additional_conditions: lc.additional_conditions,
    };
    // Another document for a known LC is an amendment: keep the terms it does not mention.
    // Re-confirming the same document is a correction and replaces everything.
    const isAmendment = Boolean(existingLc && existingLc.document_id && String(existingLc.document_id) !== documentId);
    const terms = isAmendment
      ? mergeAmendedLcTerms(existingLc as Record<string, unknown>, statedTerms)
      : statedTerms;
    const lcPayload = { ...terms, tol_plus: terms.tol_plus ?? 0, tol_minus: terms.tol_minus ?? 0 };

    const { data: upsertedLc, error: lcUpsertErr } = await db
      .from('lcs')
      .upsert(lcPayload, { onConflict: 'company_id,lc_number' })
      .select('*')
      .single();

    if (lcUpsertErr) {
      return apiError(400, 'lc_upsert_failed', 'Could not save LC terms. Check dates and numeric fields.');
    }

    upsertedLcId = upsertedLc ? String(upsertedLc.id) : null;

    if (existingLc && upsertedLcId) {
      await writeAuditLog({
        companyId: activeCompany.id,
        userId: user.id,
        action: 'lc.updated',
        entity: 'lc',
        entityId: upsertedLcId,
        before: existingLc,
        after: lcPayload,
      });

      const changedLcFields = computeLcAmendmentDiff(
        existingLc as Record<string, unknown>,
        (upsertedLc as Record<string, unknown>) ?? lcPayload
      );
      try {
        await recordLcAmendment({
          supabase,
          companyId: activeCompany.id,
          lcId: upsertedLcId,
          changedFields: changedLcFields,
          sourceDocumentId: documentId,
          userId: user.id,
          isDemoMode: Boolean(auth.ctx.isDemoMode),
        });
      } catch (amendErr) {
        console.error('[api/documents/[id]/confirm] recordLcAmendment failed', amendErr);
      }
    }

    // Verdicts reached on the old terms must not survive (this document's own shipment is checked below).
    if (existingLc && upsertedLcId && !auth.ctx.isDemoMode) {
      await revalidateShipmentsForLc(supabase, activeCompany.id, upsertedLcId, doc.shipment_id ? String(doc.shipment_id) : null);
    }

    // If LC was uploaded inside a shipment without an LC yet, link it automatically
    if (doc.shipment_id && upsertedLcId) {
      const { data: shipRow } = await supabase
        .from('shipments')
        .select('id, lc_id')
        .eq('company_id', activeCompany.id)
        .eq('id', doc.shipment_id)
        .maybeSingle();

      if (shipRow && !shipRow.lc_id) {
        await db
          .from('shipments')
          .update({ lc_id: upsertedLcId, open_account: false })
          .eq('company_id', activeCompany.id)
          .eq('id', doc.shipment_id);
      }
    }
  } else if (docType === 'invoice' && doc.shipment_id) {
    const inv = parsed.data as InvoiceExtraction;
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id, buyer_name, po_numbers, lc_id, port_of_loading, port_of_discharge')
      .eq('company_id', activeCompany.id)
      .eq('id', doc.shipment_id)
      .maybeSingle();

    if (shipRow) {
      const mergedPos = Array.from(
        new Set([...(Array.isArray(shipRow.po_numbers) ? shipRow.po_numbers : []), ...inv.po_numbers])
      );
      const patch: Record<string, unknown> = { po_numbers: mergedPos };
      if (!shipRow.buyer_name && inv.buyer_name) patch.buyer_name = inv.buyer_name;
      if (!shipRow.port_of_loading && inv.port_of_loading) patch.port_of_loading = inv.port_of_loading;
      if (!shipRow.port_of_discharge && inv.port_of_discharge) patch.port_of_discharge = inv.port_of_discharge;

      await db
        .from('shipments')
        .update(patch)
        .eq('company_id', activeCompany.id)
        .eq('id', doc.shipment_id);

      if (!shipRow.lc_id && inv.lc_number) {
        const { data: matchedLc } = await supabase
          .from('lcs')
          .select('id, lc_number')
          .eq('company_id', activeCompany.id)
          .eq('lc_number', inv.lc_number.trim())
          .maybeSingle();

        if (matchedLc) {
          suggestedLc = { id: String(matchedLc.id), lc_number: String(matchedLc.lc_number) };
        }
      }
    }
  } else if (docType === 'packing_list' && doc.shipment_id) {
    const pl = parsed.data as PackingListExtraction;
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id, po_numbers')
      .eq('company_id', activeCompany.id)
      .eq('id', doc.shipment_id)
      .maybeSingle();

    if (shipRow) {
      const mergedPos = Array.from(
        new Set([...(Array.isArray(shipRow.po_numbers) ? shipRow.po_numbers : []), ...pl.po_numbers])
      );
      await db
        .from('shipments')
        .update({ po_numbers: mergedPos })
        .eq('company_id', activeCompany.id)
        .eq('id', doc.shipment_id);
    }
  } else if (docType === 'bill_of_lading' && doc.shipment_id) {
    const bl = parsed.data as BillOfLadingExtraction;
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id, po_numbers, port_of_loading, port_of_discharge')
      .eq('company_id', activeCompany.id)
      .eq('id', doc.shipment_id)
      .maybeSingle();

    if (shipRow) {
      const mergedPos = Array.from(
        new Set([...(Array.isArray(shipRow.po_numbers) ? shipRow.po_numbers : []), ...bl.po_numbers])
      );
      const patch: Record<string, unknown> = { po_numbers: mergedPos };
      if (!shipRow.port_of_loading && bl.port_of_loading) patch.port_of_loading = bl.port_of_loading;
      if (!shipRow.port_of_discharge && bl.port_of_discharge) patch.port_of_discharge = bl.port_of_discharge;
      await db
        .from('shipments')
        .update(patch)
        .eq('company_id', activeCompany.id)
        .eq('id', doc.shipment_id);
    }
  } else if (docType === 'utilization_declaration') {
    const ud = parsed.data as UtilizationDeclarationExtraction;
    const udNumber = (ud.ud_number ?? '').trim();
    if (udNumber && typeof ud.allowed_qty === 'number') {
      let linkedLcId: string | null = null;
      if (ud.lc_number) {
        const { data: matchedLc } = await supabase
          .from('lcs')
          .select('id')
          .eq('company_id', activeCompany.id)
          .eq('lc_number', ud.lc_number.trim())
          .maybeSingle();
        linkedLcId = matchedLc ? String(matchedLc.id) : null;
      }

      const { error: udUpsertErr } = await db.from('bond_entries').upsert(
        {
          company_id: activeCompany.id,
          kind: 'ud',
          reference_no: udNumber,
          issuer: ud.issuer ?? 'BGMEA',
          material_description: ud.material_description,
          allowed_qty: ud.allowed_qty,
          unit: (ud.unit ?? 'KG').trim() || 'KG',
          issue_date: toIsoDateOrNull(ud.issue_date),
          expiry_date: toIsoDateOrNull(ud.expiry_date),
          lc_id: linkedLcId,
        },
        { onConflict: 'company_id,kind,reference_no' }
      );
      if (udUpsertErr) {
        return apiError(400, 'ud_upsert_failed', 'Could not save Utilization Declaration to BondIQ.');
      }
    }
  }

  let shipmentStatus: string | null = null;
  if (doc.shipment_id) {
    const validation = await recheckShipment(supabase, auth.ctx, String(doc.shipment_id));
    const { data: shipRow } = await supabase
      .from('shipments')
      .select('id, reference, lc_id, status')
      .eq('company_id', activeCompany.id)
      .eq('id', doc.shipment_id)
      .maybeSingle();

    if (validation?.shipment_status) {
      shipmentStatus = validation.shipment_status;
    } else {
      shipmentStatus = shipRow ? String(shipRow.status) : null;
    }

    if (shipRow && (shipmentStatus === 'ready_to_ship' || shipmentStatus === 'shipped')) {
      await syncAutoUdUtilizationForShipment({
        supabase,
        companyId: activeCompany.id,
        shipmentId: String(doc.shipment_id),
        shipmentReference: String(shipRow.reference ?? doc.shipment_id),
        lcId: shipRow.lc_id ? String(shipRow.lc_id) : null,
        userId: user.id,
      });
    }
  }

  const confirmedFilename =
    (updatedDoc as { original_filename?: string | null } | null)?.original_filename ?? 'document';

  await emitWorkspaceNotification({
    companyId: activeCompany.id,
    kind: 'document_confirmed',
    severity: 'info',
    shipmentId: doc.shipment_id ? String(doc.shipment_id) : null,
    lcId: upsertedLcId,
    message: `${docType.replaceAll('_', ' ')} confirmed (${confirmedFilename}).`,
    client: db,
  });

  return NextResponse.json({
    document: updatedDoc,
    shipment_status: shipmentStatus,
    changed_fields: changedFields,
    suggested_lc: suggestedLc,
    lc_id: upsertedLcId,
  });
}
