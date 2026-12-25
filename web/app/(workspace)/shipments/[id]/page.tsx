import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { runDemoChecks } from '@/lib/shipments/demo-checks';
import type { RequirementRow } from '@/lib/shipments/required-docs';
import type { GateVerdict } from '@/components/workspace/LcGatesCard';
import { createWriteClient } from '@/lib/supabase/write';
import { getAuthContext } from '@/lib/auth/tenancy';
import { canDeleteData } from '@/lib/auth/roles';
import { reapStuckDocuments } from '@/lib/alerts/reaper';
import ShipmentTabsClient, {
  type TimelineEntry,
} from '@/components/workspace/ShipmentTabsClient';
import type { ShipmentDocumentItem } from '@/components/workspace/ShipmentDocumentsPanel';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import type { ShipmentStatus } from '@/lib/documents/constants';
import {
  buildComplianceSheetRows,
  type ComplianceSheetRow,
  type ParsedExportDocFields,
} from '@/lib/ocr/parse-export-doc';

function extractionToParsedDoc(
  docType: ParsedExportDocFields['docType'],
  data: Record<string, unknown> | null | undefined
): Partial<ParsedExportDocFields> | null {
  if (!data) return null;
  const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
  const pos = Array.isArray(data.po_numbers) ? data.po_numbers.map((p) => String(p)) : [];
  const lineItems = Array.isArray(data.line_items)
    ? (data.line_items as Array<Record<string, unknown>>)
    : [];
  const hsCodes = Array.from(
    new Set(lineItems.map((li) => str(li.hs_code)).filter(Boolean))
  );

  return {
    docType,
    docNumber:
      str(data.invoice_number) ||
      str(data.packing_list_number) ||
      str(data.bl_number) ||
      str(data.ud_number) ||
      str(data.lc_number),
    lcNumber: str(data.lc_number),
    exporterName: str(data.seller_name) || str(data.exporter_name) || str(data.beneficiary_name),
    buyerName: str(data.buyer_name) || str(data.consignee_name) || str(data.applicant_name),
    poNumbers: pos,
    portOfLoading: str(data.port_of_loading),
    portOfDischarge: str(data.port_of_discharge),
    shipDate: str(data.on_board_date) || str(data.latest_shipment_date) || str(data.invoice_date),
    totalQuantityPcs: str(data.total_quantity),
    totalCartons: str(data.total_cartons),
    grossWeightKg: str(data.gross_weight_kg),
    netWeightKg: str(data.net_weight_kg),
    totalAmountUsd: str(data.total_amount) || str(data.amount),
    hsCodes,
  };
}

export default async function ShipmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ focus?: string; tab?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) redirect('/login');

  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  // Section 15.3: reap stuck jobs (>10 min in queued/processing) whenever a shipment loads
  await reapStuckDocuments(await createWriteClient(supabase), companyId);
  // Demo mode has no worker to keep the verdicts current.
  if (ctx.isDemoMode) await runDemoChecks(supabase, companyId, id);

  const [{ data: shipment }, { data: docs }, { data: discrepancies }, { data: openLcs }, { data: audits }] =
    await Promise.all([
      supabase
        .from('shipments')
        .select('*, lcs ( id, lc_number, currency, required_documents )')
        .eq('company_id', companyId)
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('documents')
        .select(
          'id, doc_type, status, original_filename, mime_type, size_bytes, page_count, error_message, created_at'
        )
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('discrepancies')
        .select('*')
        .eq('company_id', companyId)
        .eq('shipment_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('lcs')
        .select('id, lc_number')
        .eq('company_id', companyId)
        .eq('status', 'open')
        .order('created_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select('id, action, entity, created_at')
        .eq('company_id', companyId)
        .eq('entity_id', id)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  if (!shipment) notFound();

  const [{ data: requirementRows }, { data: verdictRows }, { data: submission }] = await Promise.all([
    supabase
      .from('shipment_requirements')
      .select('id, kind, label, stage, source, doc_type, originals, copies, document_id, done_at, waived_reason')
      .eq('company_id', companyId)
      .eq('shipment_id', id)
      .order('created_at', { ascending: true }),
    supabase
      .from('lc_verdicts')
      .select('stage, result, reasons, present_by')
      .eq('company_id', companyId)
      .eq('shipment_id', id)
      .order('id', { ascending: false })
      .limit(20),
    supabase.from('submissions').select('id').eq('company_id', companyId).eq('shipment_id', id).maybeSingle(),
  ]);
  const latestVerdicts = (['ship', 'bank'] as const).flatMap((stage) => {
    const row = (verdictRows ?? []).find((v) => v.stage === stage);
    return row ? [row as GateVerdict] : [];
  });

  const lcObj = Array.isArray(shipment.lcs) ? shipment.lcs[0] : shipment.lcs;
  let lcRemaining: number | null = null;
  let lcRecord: Record<string, unknown> | null = null;
  if (shipment.lc_id) {
    const [{ data: bal }, { data: fullLc }] = await Promise.all([
      supabase
        .from('lc_balances')
        .select('remaining')
        .eq('company_id', companyId)
        .eq('lc_id', shipment.lc_id)
        .maybeSingle(),
      supabase
        .from('lcs')
        .select('*')
        .eq('company_id', companyId)
        .eq('id', shipment.lc_id)
        .maybeSingle(),
    ]);
    if (bal) lcRemaining = Number(bal.remaining ?? 0);
    if (fullLc) lcRecord = fullLc as Record<string, unknown>;
  }

  // Hydrate OCR-extracted fields for the Excel Compliance Sheet tab
  const docList = (docs ?? []) as ShipmentDocumentItem[];
  const docIds = docList.map((d) => d.id);
  const extractionByDocId = new Map<string, Record<string, unknown>>();
  if (docIds.length > 0) {
    const { data: exRows } = await supabase
      .from('extractions')
      .select('document_id, reviewed_json, raw_json')
      .eq('company_id', companyId)
      .eq('is_current', true)
      .in('document_id', docIds);
    for (const ex of exRows ?? []) {
      const payload = (ex.reviewed_json ?? ex.raw_json) as Record<string, unknown> | null;
      if (payload) extractionByDocId.set(String(ex.document_id), payload);
    }
  }

  const findDocData = (type: string) => {
    const found = docList.find((d) => d.doc_type === type);
    return found ? extractionByDocId.get(found.id) ?? null : null;
  };

  const initialSheetRows: ComplianceSheetRow[] = buildComplianceSheetRows({
    shipment: {
      reference: String(shipment.reference),
      buyer_name: (shipment.buyer_name as string | null) ?? null,
      po_numbers: Array.isArray(shipment.po_numbers) ? (shipment.po_numbers as string[]) : [],
      lc_number: lcObj ? String((lcObj as { lc_number?: string }).lc_number ?? '') || null : null,
      port_of_loading: (shipment.port_of_loading as string | null) ?? null,
      port_of_discharge: (shipment.port_of_discharge as string | null) ?? null,
      planned_ship_date: (shipment.planned_ship_date as string | null) ?? null,
    },
    invoice: extractionToParsedDoc('invoice', findDocData('invoice')),
    packingList: extractionToParsedDoc('packing_list', findDocData('packing_list')),
    lc: extractionToParsedDoc('letter_of_credit', lcRecord),
    blOrUd: extractionToParsedDoc(
      'bill_of_lading',
      findDocData('bill_of_lading') ?? findDocData('utilization_declaration')
    ),
  });

  return (
    <div>
      <ShipmentTabsClient
        companyId={companyId}
        shipment={{
          id: String(shipment.id),
          reference: String(shipment.reference),
          buyer_name: (shipment.buyer_name as string | null) ?? null,
          po_numbers: Array.isArray(shipment.po_numbers) ? (shipment.po_numbers as string[]) : [],
          lc_id: (shipment.lc_id as string | null) ?? null,
          lc_number: lcObj ? String((lcObj as { lc_number?: string }).lc_number ?? '') || null : null,
          lc_remaining: lcRemaining,
          lc_currency: lcObj ? String((lcObj as { currency?: string }).currency ?? '') || null : null,
          status: shipment.status as ShipmentStatus,
          port_of_loading: (shipment.port_of_loading as string | null) ?? null,
          port_of_discharge: (shipment.port_of_discharge as string | null) ?? null,
          planned_ship_date: (shipment.planned_ship_date as string | null) ?? null,
          notes: (shipment.notes as string | null) ?? null,
          open_account: shipment.open_account === true,
          manual_checklist: (shipment.manual_checklist as Record<string, boolean> | null) ?? {},
        }}
        openLcs={(openLcs ?? []).map((l) => ({ id: String(l.id), lc_number: String(l.lc_number) }))}
        documents={(docs ?? []) as ShipmentDocumentItem[]}
        discrepancies={(discrepancies ?? []) as DiscrepancyItem[]}
        timeline={(audits ?? []) as TimelineEntry[]}
        requirements={(requirementRows ?? []) as RequirementRow[]}
        verdicts={latestVerdicts}
        isTracked={Boolean(submission)}
        autoFocusUpload={sp.focus === 'upload'}
        initialTab={(['overview', 'documents', 'discrepancies', 'sheet', 'activity'] as const).find((t) => t === sp.tab)}
        initialSheetRows={initialSheetRows}
        canDeleteDocs={ctx.role ? canDeleteData(ctx.role) : false}
      />
    </div>
  );
}
