'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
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
};

export interface ReviewFormProps {
  documentId: string;
  shipmentId: string | null;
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
  const [manualMode, setManualMode] = useState<boolean>(initialStatus !== 'failed' || Boolean(initialData));
  const [formData, setFormData] = useState<Record<string, unknown>>(baseData);
  const [dirty, setDirty] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [suggestedLc, setSuggestedLc] = useState<{ id: string; lc_number: string } | null>(null);

  const specs = FIELD_SPECS[docType] ?? [];
  const activeBox = activeField ? (fieldBoxes[activeField] ?? null) : null;

  // Unsaved-changes browser prompt (Section 12.8)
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
  const cartonLines = (Array.isArray(formData.carton_lines) ? formData.carton_lines : []) as Record<
    string,
    unknown
  >[];
  const requiredDocs = (
    Array.isArray(formData.required_documents) ? formData.required_documents : []
  ) as Record<string, unknown>[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={shipmentId ? `/shipments/${shipmentId}` : '/bonds'}
            className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{shipmentId ? 'Back to shipment' : 'Back to LCs & Bonds'}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-ink-1">{originalFilename}</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-surface-2 border border-line text-ink-2">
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
              className="rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-xs text-ink-1 hover:bg-white/[0.06]"
            >
              Re-open for editing
            </button>
          )}
          <button
            type="button"
            disabled={retrying}
            onClick={() => void handleRetry()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-3 py-1.5 text-xs text-ink-2 hover:text-ink-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            <span>Retry extraction</span>
          </button>
        </div>
      </div>

      {status === 'needs_review' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Check the highlighted fields against the page, then confirm. Nothing is final until you
          confirm.
        </div>
      )}

      {suggestedLc && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200">
          <span>Link this shipment to LC {suggestedLc.lc_number}?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleLinkSuggestedLc()}
              className="rounded-md bg-emerald-500 text-slate-950 font-semibold px-3 py-1"
            >
              Link LC
            </button>
            <button
              type="button"
              onClick={() => setSuggestedLc(null)}
              className="rounded-md border border-emerald-500/40 px-3 py-1"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <PageViewer
          documentId={documentId}
          pageCount={pageCount}
          activeBox={activeBox}
          activeFieldLabel={activeField ?? undefined}
        />

        <div className="rounded-2xl border border-line-strong bg-surface-1 flex flex-col max-h-[75vh]">
          {!manualMode && status === 'failed' ? (
            <div className="p-8 text-center space-y-4">
              <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-ink-1">
                  We couldn&apos;t read this document. You can retry, or enter the details manually.
                </h2>
                {errorMessage && <p className="text-xs text-rose-300">{errorMessage}</p>}
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleRetry()}
                  className="rounded-lg bg-amber-500/20 border border-amber-500/40 px-4 py-2 text-xs font-semibold text-amber-200"
                >
                  Retry extraction
                </button>
                <button
                  type="button"
                  onClick={() => setManualMode(true)}
                  className="rounded-lg bg-emerald-500 text-slate-950 font-semibold px-4 py-2 text-xs"
                >
                  Enter manually
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {warnings.length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-1">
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

                    return (
                      <div
                        key={spec.key}
                        className={spec.kind === 'textarea' ? 'sm:col-span-2' : ''}
                        onMouseEnter={() => setActiveField(spec.key)}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label
                            htmlFor={`field-${spec.key}`}
                            className="text-xs font-medium text-ink-2 flex items-center gap-1.5"
                          >
                            <span>{spec.label}</span>
                            {spec.requiredForConfirm && <span className="text-rose-400">*</span>}
                            {hasBox && (
                              <span
                                title="Highlight box available"
                                className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block"
                              />
                            )}
                          </label>
                          <div className="flex items-center gap-1">
                            {isBangla && (
                              <span
                                title="This value contains Bengali text. Please check it against the page."
                                className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-[10px] text-indigo-200 font-bengali"
                              >
                                বাংলা
                              </span>
                            )}
                            {hasWarn && (
                              <span
                                title="Flagged during extraction"
                                className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] text-amber-300"
                              >
                                Check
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
                            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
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
                            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-bengali"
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
                            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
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
                            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                          />
                        ) : (
                          <input
                            id={`field-${spec.key}`}
                            type={spec.kind === 'date' ? 'date' : 'text'}
                            value={typeof rawVal === 'string' ? rawVal : ''}
                            onFocus={() => setActiveField(spec.key)}
                            onChange={(e) => updateField(spec.key, e.target.value || null)}
                            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-bengali"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Invoice line items editable table */}
                {docType === 'invoice' && (
                  <div className="space-y-2 pt-2 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                        Line items ({lineItems.length})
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
                        className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add line</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {lineItems.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-surface-2/60 border border-line p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                        >
                          <input
                            placeholder="Description"
                            value={String(row.description ?? '')}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...row, description: e.target.value || null };
                              updateField('line_items', next);
                            }}
                            className="col-span-2 rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1"
                          />
                          <input
                            placeholder="Style"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => {
                              const next = [...lineItems];
                              next[idx] = { ...row, style_number: e.target.value || null };
                              updateField('line_items', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Qty"
                            value={row.quantity === null || row.quantity === undefined ? '' : String(row.quantity)}
                            onChange={(e) => {
                              const next = [...lineItems];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, quantity: Number.isFinite(n) ? n : null };
                              updateField('line_items', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Amount"
                            value={row.amount === null || row.amount === undefined ? '' : String(row.amount)}
                            onChange={(e) => {
                              const next = [...lineItems];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, amount: Number.isFinite(n) ? n : null };
                              updateField('line_items', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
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
                            className="justify-self-end p-1 text-ink-3 hover:text-rose-400"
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
                  <div className="space-y-2 pt-2 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                        Carton lines ({cartonLines.length})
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
                        className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add carton row</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {cartonLines.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-surface-2/60 border border-line p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                        >
                          <input
                            placeholder="Style"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => {
                              const next = [...cartonLines];
                              next[idx] = { ...row, style_number: e.target.value || null };
                              updateField('carton_lines', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Qty PCS"
                            value={row.quantity_pcs === null || row.quantity_pcs === undefined ? '' : String(row.quantity_pcs)}
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, quantity_pcs: Number.isFinite(n) ? n : null };
                              updateField('carton_lines', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Gross kg"
                            value={row.gross_weight_kg === null || row.gross_weight_kg === undefined ? '' : String(row.gross_weight_kg)}
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, gross_weight_kg: Number.isFinite(n) ? n : null };
                              updateField('carton_lines', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder="Net kg"
                            value={row.net_weight_kg === null || row.net_weight_kg === undefined ? '' : String(row.net_weight_kg)}
                            onChange={(e) => {
                              const next = [...cartonLines];
                              const n = Number.parseFloat(e.target.value);
                              next[idx] = { ...row, net_weight_kg: Number.isFinite(n) ? n : null };
                              updateField('carton_lines', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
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
                            className="col-span-2 sm:col-span-2 justify-self-end p-1 text-ink-3 hover:text-rose-400"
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
                  <div className="space-y-2 pt-2 border-t border-line">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                        Required documents ({requiredDocs.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          updateField('required_documents', [
                            ...requiredDocs,
                            { document: '', originals: 3, copies: 3 },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add required doc</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      {requiredDocs.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-surface-2/60 border border-line p-2.5 grid grid-cols-5 gap-2 items-center"
                        >
                          <input
                            placeholder="Document name"
                            value={String(row.document ?? '')}
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              next[idx] = { ...row, document: e.target.value || null };
                              updateField('required_documents', next);
                            }}
                            className="col-span-2 rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1"
                          />
                          <input
                            type="number"
                            placeholder="Orig"
                            value={row.originals === null || row.originals === undefined ? '' : String(row.originals)}
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              const n = Number.parseInt(e.target.value, 10);
                              next[idx] = { ...row, originals: Number.isFinite(n) ? n : null };
                              updateField('required_documents', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
                          />
                          <input
                            type="number"
                            placeholder="Copies"
                            value={row.copies === null || row.copies === undefined ? '' : String(row.copies)}
                            onChange={(e) => {
                              const next = [...requiredDocs];
                              const n = Number.parseInt(e.target.value, 10);
                              next[idx] = { ...row, copies: Number.isFinite(n) ? n : null };
                              updateField('required_documents', next);
                            }}
                            className="rounded bg-surface-1 border border-line px-2 py-1 text-xs text-ink-1 font-mono"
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
                            className="justify-self-end p-1 text-ink-3 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-line bg-surface-2/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveDraft()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving...' : 'Save draft'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!dirty}
                    onClick={() => {
                      setFormData(baseData);
                      setDirty(false);
                    }}
                    className="rounded-lg px-3 py-2 text-xs text-ink-3 hover:text-ink-1 disabled:opacity-40"
                  >
                    Discard changes
                  </button>
                </div>

                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void handleConfirm()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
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
