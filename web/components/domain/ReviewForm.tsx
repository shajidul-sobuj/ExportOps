'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownCircle,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  Landmark,
  Languages,
  ListOrdered,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ScanSearch,
  Trash2,
  Unlock,
} from 'lucide-react';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import PageViewer from '@/components/domain/PageViewer';
import { DocStatusChip } from '@/components/domain/StatusChip';
import {
  containsBengali,
  emptyExtractionFor,
  getMissingConfirmFields,
  type FieldBox,
} from '@/lib/schemas/extraction';
import { DOC_TYPE_LABELS, type DocStatus, type DocType } from '@/lib/documents/constants';

interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'integer' | 'date' | 'boolean' | 'textarea' | 'csv_list';
  requiredForConfirm?: boolean;
}

const FIELD_SPECS: Record<string, FieldSpec[]> = {
  invoice: [
    { key: 'invoice_number', label: 'Invoice Number', kind: 'text', requiredForConfirm: true },
    { key: 'invoice_date', label: 'Invoice Date', kind: 'date' },
    { key: 'currency', label: 'Currency (ISO)', kind: 'text', requiredForConfirm: true },
    { key: 'total_amount', label: 'Total Amount', kind: 'number', requiredForConfirm: true },
    { key: 'lc_number', label: 'LC Number', kind: 'text' },
    { key: 'lc_date', label: 'LC Date', kind: 'date' },
    { key: 'seller_name', label: 'Seller / Exporter', kind: 'text' },
    { key: 'seller_address', label: 'Seller Address', kind: 'textarea' },
    { key: 'buyer_name', label: 'Buyer / Applicant', kind: 'text' },
    { key: 'buyer_address', label: 'Buyer Address', kind: 'textarea' },
    { key: 'consignee_name', label: 'Consignee', kind: 'text' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'total_quantity', label: 'Total Quantity', kind: 'number' },
    { key: 'quantity_unit', label: 'Quantity Unit', kind: 'text' },
    { key: 'incoterm', label: 'Incoterm', kind: 'text' },
    { key: 'payment_terms', label: 'Payment Terms', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'country_of_origin', label: 'Country of Origin', kind: 'text' },
  ],
  packing_list: [
    { key: 'packing_list_number', label: 'Packing List Number', kind: 'text' },
    { key: 'packing_list_date', label: 'Packing List Date', kind: 'date' },
    { key: 'invoice_number', label: 'Invoice Number', kind: 'text' },
    { key: 'exporter_name', label: 'Exporter Name', kind: 'text' },
    { key: 'consignee_name', label: 'Consignee Name', kind: 'text' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'total_cartons', label: 'Total Cartons', kind: 'integer' },
    { key: 'total_quantity', label: 'Total Quantity', kind: 'number', requiredForConfirm: true },
    { key: 'quantity_unit', label: 'Quantity Unit', kind: 'text' },
    { key: 'gross_weight_kg', label: 'Gross Weight (kg)', kind: 'number' },
    { key: 'net_weight_kg', label: 'Net Weight (kg)', kind: 'number' },
    { key: 'total_cbm', label: 'Total CBM', kind: 'number' },
    { key: 'shipping_marks', label: 'Shipping Marks', kind: 'textarea' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
  ],
  letter_of_credit: [
    { key: 'lc_number', label: 'LC Number', kind: 'text', requiredForConfirm: true },
    { key: 'form_of_credit', label: 'Form of Credit', kind: 'text' },
    { key: 'currency', label: 'Currency (ISO)', kind: 'text', requiredForConfirm: true },
    { key: 'amount', label: 'LC Amount', kind: 'number', requiredForConfirm: true },
    { key: 'tolerance_plus_percent', label: 'Tolerance + (%)', kind: 'number' },
    { key: 'tolerance_minus_percent', label: 'Tolerance - (%)', kind: 'number' },
    { key: 'issue_date', label: 'Issue Date', kind: 'date' },
    { key: 'expiry_date', label: 'Expiry Date', kind: 'date', requiredForConfirm: true },
    { key: 'expiry_place', label: 'Expiry Place', kind: 'text' },
    { key: 'latest_shipment_date', label: 'Latest Shipment Date', kind: 'date' },
    { key: 'presentation_period_days', label: 'Presentation Period (days)', kind: 'integer' },
    { key: 'applicant_name', label: 'Applicant (Buyer)', kind: 'text' },
    { key: 'beneficiary_name', label: 'Beneficiary (Exporter)', kind: 'text' },
    { key: 'issuing_bank', label: 'Issuing Bank', kind: 'text' },
    { key: 'advising_bank', label: 'Advising Bank', kind: 'text' },
    { key: 'partial_shipments_allowed', label: 'Partial Shipments Allowed', kind: 'boolean' },
    { key: 'transhipment_allowed', label: 'Transhipment Allowed', kind: 'boolean' },
    { key: 'incoterm', label: 'Incoterm', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'goods_description', label: 'Goods Description', kind: 'textarea' },
  ],
  bill_of_lading: [
    { key: 'bl_number', label: 'B/L or AWB Number', kind: 'text', requiredForConfirm: true },
    { key: 'bl_date', label: 'B/L Issue Date', kind: 'date' },
    { key: 'on_board_date', label: 'Shipped On-Board Date', kind: 'date' },
    { key: 'lc_number', label: 'LC Number', kind: 'text' },
    { key: 'shipper_name', label: 'Shipper / Exporter', kind: 'text' },
    { key: 'consignee_name', label: 'Consignee', kind: 'text' },
    { key: 'notify_party', label: 'Notify Party', kind: 'text' },
    { key: 'vessel_name', label: 'Vessel / Carrier', kind: 'text' },
    { key: 'voyage_number', label: 'Voyage / Flight No.', kind: 'text' },
    { key: 'port_of_loading', label: 'Port of Loading', kind: 'text' },
    { key: 'port_of_discharge', label: 'Port of Discharge', kind: 'text' },
    { key: 'total_cartons', label: 'Total Cartons / Packages', kind: 'integer' },
    { key: 'gross_weight_kg', label: 'Gross Weight (kg)', kind: 'number' },
    { key: 'po_numbers', label: 'PO Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'container_numbers', label: 'Container Numbers (comma-separated)', kind: 'csv_list' },
    { key: 'freight_terms', label: 'Freight Terms (Collect / Prepaid)', kind: 'text' },
    { key: 'is_clean_on_board', label: 'Clean On Board (No Clauses)', kind: 'boolean' },
  ],
  utilization_declaration: [
    { key: 'ud_number', label: 'UD Reference Number', kind: 'text', requiredForConfirm: true },
    { key: 'issuer', label: 'Issuer (BGMEA / BKMEA)', kind: 'text' },
    { key: 'issue_date', label: 'UD Issue Date', kind: 'date' },
    { key: 'expiry_date', label: 'UD Expiry Date', kind: 'date' },
    { key: 'lc_number', label: 'Linked Master LC Number', kind: 'text' },
    { key: 'exporter_name', label: 'Exporter / Factory Name', kind: 'text' },
    { key: 'material_description', label: 'Raw Material Description', kind: 'textarea' },
    { key: 'allowed_qty', label: 'Allowed Raw Material Qty', kind: 'number', requiredForConfirm: true },
    { key: 'unit', label: 'Unit (KG / YDS / MTR)', kind: 'text' },
    { key: 'garment_qty', label: 'Export Garment Quantity', kind: 'number' },
  ],
};

export interface ReviewFormProps {
  documentId: string;
  shipmentId: string | null;
  shipmentReference?: string | null;
  docType: DocType;
  status: DocStatus;
  originalFilename: string;
  pageCount: number;
  errorMessage: string | null;
  initialData: Record<string, unknown> | null;
  fieldBoxes: Record<string, FieldBox>;
  warnings: string[];
}

export default function ReviewForm({
  documentId,
  shipmentId,
  shipmentReference,
  docType,
  status: initialStatus,
  originalFilename,
  pageCount,
  errorMessage,
  initialData,
  fieldBoxes,
  warnings,
}: ReviewFormProps) {
  const router = useRouter();
  const baseData = useMemo(
    () => ({ ...emptyExtractionFor(docType), ...(initialData ?? {}) }),
    [docType, initialData]
  );

  const [status, setStatus] = useState<DocStatus>(initialStatus);
  const [manualMode, setManualMode] = useState<boolean>(
    initialStatus !== 'failed' || Boolean(initialData)
  );
  const [formData, setFormData] = useState<Record<string, unknown>>(baseData);
  const [dirty, setDirty] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [suggestedLc, setSuggestedLc] = useState<{ id: string; lc_number: string } | null>(null);

  // Sync server-refreshed status and extracted fields when background OCR/AI finishes
  useEffect(() => {
    setStatus(initialStatus);
    if (initialStatus !== 'failed' || Boolean(initialData)) {
      setManualMode(true);
    }
  }, [initialStatus, initialData]);

  useEffect(() => {
    if (!dirty && initialData) {
      setFormData(baseData);
    }
  }, [baseData, dirty, initialData]);

  // Auto-poll while document is queued/processing so Review Studio updates live without manual reload
  const isInFlight = status === 'uploaded' || status === 'queued' || status === 'processing';
  useEffect(() => {
    if (!isInFlight) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      router.refresh();
      if (ticks >= 60) {
        window.clearInterval(timer);
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [isInFlight, router]);

  const specs = FIELD_SPECS[docType] ?? [];
  const activeBox = activeField ? (fieldBoxes[activeField] ?? null) : null;
  const activeFieldSpec = activeField ? specs.find((s) => s.key === activeField) : null;

  // Compute field review progress + ordered list of fields needing human attention
  const reviewMetrics = useMemo(() => {
    let filled = 0;
    const flaggedKeys: string[] = [];
    for (const spec of specs) {
      const val = formData[spec.key];
      const isFilled =
        Array.isArray(val)
          ? val.length > 0
          : val !== null && val !== undefined && String(val).trim() !== '';
      if (isFilled) filled += 1;

      const missingRequired = Boolean(spec.requiredForConfirm && !isFilled);
      const hasWarn = warnings.some((w) => w.includes(spec.key));
      const isBangla = containsBengali(val);
      if (missingRequired || hasWarn || isBangla) {
        flaggedKeys.push(spec.key);
      }
    }
    return {
      filled,
      total: specs.length,
      pct: specs.length > 0 ? Math.round((filled / specs.length) * 100) : 100,
      flaggedKeys,
    };
  }, [specs, formData, warnings]);

  function jumpToNextFlagged() {
    if (reviewMetrics.flaggedKeys.length === 0) return;
    const currentIndex = activeField ? reviewMetrics.flaggedKeys.indexOf(activeField) : -1;
    const nextKey =
      reviewMetrics.flaggedKeys[(currentIndex + 1) % reviewMetrics.flaggedKeys.length];
    setActiveField(nextKey);
    const el = document.getElementById(`field-${nextKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  }

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const updateField = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSaveDraft = useCallback(async () => {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed_json: formData }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not save draft.');
        return;
      }
      setDirty(false);
      setNotice('Draft saved.');
    } catch {
      setError('Network error while saving draft.');
    } finally {
      setSaving(false);
    }
  }, [documentId, formData]);

  const handleConfirm = useCallback(async () => {
    setError(null);
    setNotice(null);

    const missing = getMissingConfirmFields(docType, formData);
    if (missing.length > 0) {
      setError(`Please fill required fields before confirming: ${missing.join(', ')}.`);
      return;
    }

    setConfirming(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed_json: formData }),
      });
      const json = (await res.json()) as {
        suggested_lc?: { id: string; lc_number: string } | null;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not confirm document.');
        return;
      }

      setDirty(false);
      setStatus('confirmed');
      setNotice('Document confirmed and saved.');
      if (json.suggested_lc) {
        setSuggestedLc(json.suggested_lc);
      }
      router.refresh();
    } catch {
      setError('Network error while confirming document.');
    } finally {
      setConfirming(false);
    }
  }, [docType, documentId, formData, router]);

  // Keyboard shortcuts: Ctrl+Enter confirm, Ctrl+S save draft (Section 12.8)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (manualMode) void handleSaveDraft();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (manualMode && status !== 'confirmed') void handleConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleConfirm, handleSaveDraft, manualMode, status]);

  async function handleRetry() {
    setError(null);
    setNotice(null);
    setRetrying(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/process`, {
        method: 'POST',
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(
          json.error?.message ??
            "We couldn't read this document. You can retry, or enter the details manually."
        );
        return;
      }
      setStatus('queued');
      setNotice('Extraction re-queued. Refresh in a moment to review the new output.');
      router.refresh();
    } finally {
      setRetrying(false);
    }
  }

  async function handleReopen() {
    setError(null);
    const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/reopen`, {
      method: 'POST',
    });
    if (res.ok) {
      setStatus('needs_review');
      setNotice('Document reopened for editing.');
      router.refresh();
    }
  }

  async function handleLinkSuggestedLc() {
    if (!shipmentId || !suggestedLc) return;
    const res = await fetch(`/api/shipments/${encodeURIComponent(shipmentId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lc_id: suggestedLc.id }),
    });
    if (res.ok) {
      setNotice(`Shipment linked to LC ${suggestedLc.lc_number}.`);
      setSuggestedLc(null);
      router.refresh();
    }
  }

  const lineItems = (Array.isArray(formData.line_items) ? formData.line_items : []) as Record<
    string,
    unknown
  >[];
  const cartonLines = (
    Array.isArray(formData.carton_lines) ? formData.carton_lines : []
  ) as Record<string, unknown>[];
  const requiredDocs = (
    Array.isArray(formData.required_documents) ? formData.required_documents : []
  ) as Record<string, unknown>[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2 min-w-0">
          <Breadcrumbs
            items={
              shipmentId
                ? [
                    { label: 'Shipments', href: '/shipments' },
                    {
                      label: shipmentReference || 'Shipment',
                      href: `/shipments/${shipmentId}`,
                      mono: Boolean(shipmentReference),
                    },
                    { label: originalFilename },
                  ]
                : [
                    { label: 'BondIQ', href: '/bonds' },
                    { label: originalFilename },
                  ]
            }
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/12 border border-[#165144]/25 dark:border-[#41B784]/30 flex items-center justify-center text-[#165144] dark:text-[#41B784] shrink-0">
              <ScanSearch className="w-4 h-4" />
            </span>
            <h1 className="text-lg sm:text-xl font-bold font-display text-ink-1 truncate max-w-md">
              {originalFilename}
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-medium">
              {DOC_TYPE_LABELS[docType]}
            </span>
            <DocStatusChip status={status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status === 'confirmed' && (
            <button
              type="button"
              onClick={() => void handleReopen()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06] transition-colors"
            >
              <Unlock className="w-3.5 h-3.5 text-amber-400" />
              <span>Re-open for editing</span>
            </button>
          )}
          <button
            type="button"
            disabled={retrying}
            onClick={() => void handleRetry()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-2 hover:text-ink-1 hover:bg-white/[0.06] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>Retry extraction</span>
          </button>
        </div>
      </div>

      {isInFlight && (
        <div
          role="status"
          className="rounded-xl border border-sky-600/25 dark:border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-900 dark:text-sky-200 flex flex-wrap items-center justify-between gap-2.5"
        >
          <span className="inline-flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 shrink-0 text-sky-700 dark:text-sky-400 animate-spin" />
            <span>
              Extracting fields with Tesseract OCR + AI… This page refreshes automatically as soon
              as extraction finishes (typically 5–15 seconds).
            </span>
          </span>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="rounded-lg border border-sky-600/30 dark:border-sky-400/35 px-2.5 py-1 text-xs font-medium hover:bg-sky-500/15 transition-colors"
          >
            Check now
          </button>
        </div>
      )}

      {status === 'needs_review' && (
        <div className="rounded-xl border border-amber-600/25 dark:border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <ScanSearch className="w-4 h-4 shrink-0 text-amber-700 dark:text-[#EFC352]" />
          <span>
            Check the highlighted fields against the page, then confirm. Nothing is final until you
            confirm.
          </span>
        </div>
      )}

      {suggestedLc && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200">
          <span className="inline-flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Link this shipment to LC {suggestedLc.lc_number}?</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleLinkSuggestedLc()}
              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3 py-1.5 transition-colors"
            >
              Link LC
            </button>
            <button
              type="button"
              onClick={() => setSuggestedLc(null)}
              className="rounded-lg border border-emerald-500/40 px-3 py-1.5 hover:bg-emerald-500/10"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <PageViewer
          documentId={documentId}
          pageCount={pageCount}
          activeBox={activeBox}
          activeFieldLabel={activeFieldSpec?.label ?? activeField ?? undefined}
        />

        <div className="rounded-2xl border border-line-strong bg-surface-1 flex flex-col max-h-[76vh] overflow-hidden">
          {!manualMode && status === 'failed' ? (
            <div className="p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-ink-1">
                  We couldn&apos;t read this document. You can retry, or enter the details manually.
                </h2>
                {errorMessage && <p className="text-xs text-rose-300">{errorMessage}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleRetry()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry extraction</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManualMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 text-xs transition-colors"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Enter manually</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="px-5 py-3 border-b border-line bg-surface-2/60 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink-1">Extracted Fields</span>
                    <span className="font-mono text-[11px] text-ink-3">
                      {reviewMetrics.filled}/{reviewMetrics.total} filled
                    </span>
                    {reviewMetrics.flaggedKeys.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                        {reviewMetrics.flaggedKeys.length} need check
                      </span>
                    )}
                  </div>
                  {reviewMetrics.flaggedKeys.length > 0 ? (
                    <button
                      type="button"
                      onClick={jumpToNextFlagged}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors"
                    >
                      <ArrowDownCircle className="w-3.5 h-3.5" />
                      <span>Next flagged field</span>
                    </button>
                  ) : (
                    <span className="text-ink-3 inline-flex items-center gap-1.5">
                      <Crosshair className="w-3 h-3 text-amber-400" />
                      <span>Hover or focus a field to locate</span>
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-1 overflow-hidden border border-line">
                  <div
                    className="h-full bg-[#165144] dark:bg-[#41B784] rounded-full transition-all duration-300"
                    style={{ width: `${reviewMetrics.pct}%` }}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {warnings.length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Extraction notes ({warnings.length})</span>
                    </div>
                    <ul className="list-disc list-inside text-xs text-amber-200/90 space-y-0.5">
                      {warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {specs.map((spec) => {
                    const rawVal = formData[spec.key];
                    const hasWarn = warnings.some((w) => w.includes(spec.key));
                    const isBangla = containsBengali(rawVal);
                    const hasBox = Boolean(fieldBoxes[spec.key]);
                    const isActive = activeField === spec.key;

                    return (
                      <div
                        key={spec.key}
                        className={spec.kind === 'textarea' ? 'sm:col-span-2' : ''}
                        onMouseEnter={() => setActiveField(spec.key)}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor={`field-${spec.key}`}
                            className="text-xs font-medium text-ink-2 flex items-center gap-1.5"
                          >
                            <span>{spec.label}</span>
                            {spec.requiredForConfirm && <span className="text-rose-400">*</span>}
                            {hasBox && (
                              <span
                                title="Highlight box available on page"
                                className={`inline-flex items-center ${
                                  isActive ? 'text-amber-400' : 'text-amber-400/60'
                                }`}
                              >
                                <Crosshair className="w-3 h-3" />
                              </span>
                            )}
                          </label>
                          <div className="flex items-center gap-1">
                            {isBangla && (
                              <span
                                title="This value contains Bengali text. Please check it against the page."
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-[10px] text-indigo-200 font-bengali"
                              >
                                <Languages className="w-2.5 h-2.5" />
                                <span>বাংলা</span>
                              </span>
                            )}
                            {hasWarn && (
                              <span
                                title="Flagged during extraction"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] text-amber-300"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                <span>Check</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {spec.kind === 'boolean' ? (
                          <select
                            id={`field-${spec.key}`}
                            value={rawVal === null || rawVal === undefined ? '' : String(rawVal)}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateField(spec.key, v === '' ? null : v === 'true');
                            }}
                            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                          >
                            <option value="">Not stated</option>
                            <option value="true">Allowed</option>
                            <option value="false">Prohibited</option>
                          </select>
                        ) : spec.kind === 'textarea' ? (
                          <textarea
                            id={`field-${spec.key}`}
                            rows={2}
                            value={typeof rawVal === 'string' ? rawVal : ''}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) => updateField(spec.key, e.target.value || null)}
                            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                          />
                        ) : spec.kind === 'csv_list' ? (
                          <input
                            id={`field-${spec.key}`}
                            type="text"
                            value={Array.isArray(rawVal) ? rawVal.join(', ') : ''}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) =>
                              updateField(
                                spec.key,
                                e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              )
                            }
                            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                          />
                        ) : spec.kind === 'number' || spec.kind === 'integer' ? (
                          <input
                            id={`field-${spec.key}`}
                            type="number"
                            step={spec.kind === 'integer' ? '1' : 'any'}
                            value={typeof rawVal === 'number' ? String(rawVal) : ''}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                updateField(spec.key, null);
                              } else {
                                const parsed =
                                  spec.kind === 'integer'
                                    ? Number.parseInt(raw, 10)
                                    : Number.parseFloat(raw);
                                updateField(spec.key, Number.isFinite(parsed) ? parsed : null);
                              }
                            }}
                            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                          />
                        ) : (
                          <input
                            id={`field-${spec.key}`}
                            type={spec.kind === 'date' ? 'date' : 'text'}
                            value={typeof rawVal === 'string' ? rawVal : ''}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) => updateField(spec.key, e.target.value || null)}
                            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Invoice line items editable table */}
                {docType === 'invoice' && (
                  <div className="space-y-2.5 pt-4 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
                        <ListOrdered className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Line items ({lineItems.length})</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateField('line_items', [
                            ...lineItems,
                            {
                              description: null,
                              style_number: null,
                              hs_code: null,
                              quantity: null,
                              unit: 'PCS',
                              unit_price: null,
                              amount: null,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add line</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {lineItems.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-surface-2/60 border border-line p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                        >
                          <input
                            placeholder="Description"
                            value={String(row.description ?? '')}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...row, description: e.target.value || null };
                              updateField('line_items', next);
                            }}
                            className="col-span-2 rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1"
                          />
                          <input
                            placeholder="Style"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...row, style_number: e.target.value || null };
                              updateField('line_items', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Qty"
                            value={
                              row.quantity === null || row.quantity === undefined
                                ? ''
                                : String(row.quantity)
                            }
                            onChange={(e) => {
                              const next = [...lineItems];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, quantity: Number.isFinite(n) ? n : null };
                              updateField('line_items', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Amount"
                            value={
                              row.amount === null || row.amount === undefined
                                ? ''
                                : String(row.amount)
                            }
                            onChange={(e) => {
                              const next = [...lineItems];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, amount: Number.isFinite(n) ? n : null };
                              updateField('line_items', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <button
                            type="button"
                            aria-label={`Delete line ${idx + 1}`}
                            onClick={() =>
                              updateField(
                                'line_items',
                                lineItems.filter((_, i) => i !== idx)
                              )
                            }
                            className="justify-self-end p-1.5 rounded-md text-ink-3 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Packing list carton lines editable table */}
                {docType === 'packing_list' && (
                  <div className="space-y-2.5 pt-4 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Carton lines ({cartonLines.length})</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateField('carton_lines', [
                            ...cartonLines,
                            {
                              carton_from: null,
                              carton_to: null,
                              style_number: null,
                              color: null,
                              quantity_pcs: null,
                              gross_weight_kg: null,
                              net_weight_kg: null,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add carton row</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {cartonLines.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-surface-2/60 border border-line p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                        >
                          <input
                            placeholder="Style"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => {
                              const next = [...cartonLines];
                              next[idx] = { ...row, style_number: e.target.value || null };
                              updateField('carton_lines', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Qty PCS"
                            value={
                              row.quantity_pcs === null || row.quantity_pcs === undefined
                                ? ''
                                : String(row.quantity_pcs)
                            }
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = {
                                ...row,
                                quantity_pcs: Number.isFinite(n) ? n : null,
                              };
                              updateField('carton_lines', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Gross kg"
                            value={
                              row.gross_weight_kg === null || row.gross_weight_kg === undefined
                                ? ''
                                : String(row.gross_weight_kg)
                            }
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = {
                                ...row,
                                gross_weight_kg: Number.isFinite(n) ? n : null,
                              };
                              updateField('carton_lines', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Net kg"
                            value={
                              row.net_weight_kg === null || row.net_weight_kg === undefined
                                ? ''
                                : String(row.net_weight_kg)
                            }
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = {
                                ...row,
                                net_weight_kg: Number.isFinite(n) ? n : null,
                              };
                              updateField('carton_lines', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <button
                            type="button"
                            aria-label={`Delete carton row ${idx + 1}`}
                            onClick={() =>
                              updateField(
                                'carton_lines',
                                cartonLines.filter((_, i) => i !== idx)
                              )
                            }
                            className="col-span-2 sm:col-span-2 justify-self-end p-1.5 rounded-md text-ink-3 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* LC required documents editable list */}
                {docType === 'letter_of_credit' && (
                  <div className="space-y-2.5 pt-4 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
                        <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Required documents ({requiredDocs.length})</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateField('required_documents', [
                            ...requiredDocs,
                            { document: '', originals: 3, copies: 3 },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add required doc</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {requiredDocs.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-surface-2/60 border border-line p-2.5 grid grid-cols-5 gap-2 items-center"
                        >
                          <input
                            placeholder="Document name"
                            value={String(row.document ?? '')}
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              next[idx] = { ...row, document: e.target.value || null };
                              updateField('required_documents', next);
                            }}
                            className="col-span-2 rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1"
                          />
                          <input
                            type="number"
                            placeholder="Orig"
                            value={
                              row.originals === null || row.originals === undefined
                                ? ''
                                : String(row.originals)
                            }
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              const n = Number.parseInt(e.target.value, 10);
                              next[idx] = { ...row, originals: Number.isFinite(n) ? n : null };
                              updateField('required_documents', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Copies"
                            value={
                              row.copies === null || row.copies === undefined
                                ? ''
                                : String(row.copies)
                            }
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              const n = Number.parseInt(e.target.value, 10);
                              next[idx] = { ...row, copies: Number.isFinite(n) ? n : null };
                              updateField('required_documents', next);
                            }}
                            className="rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 text-xs text-ink-1 font-mono"
                          />
                          <button
                            type="button"
                            aria-label={`Remove required document ${idx + 1}`}
                            onClick={() =>
                              updateField(
                                'required_documents',
                                requiredDocs.filter((_, i) => i !== idx)
                              )
                            }
                            className="justify-self-end p-1.5 rounded-md text-ink-3 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-line bg-surface-2/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveDraft()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 px-3.5 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06] transition-colors"
                  >
                    <Save className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{saving ? 'Saving...' : 'Save draft'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!dirty}
                    onClick={() => {
                      setFormData(baseData);
                      setDirty(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs text-ink-3 hover:text-ink-1 disabled:opacity-40 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Discard</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void handleConfirm()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] disabled:opacity-50 text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2.5 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{confirming ? 'Confirming...' : 'Confirm (Ctrl+Enter)'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
