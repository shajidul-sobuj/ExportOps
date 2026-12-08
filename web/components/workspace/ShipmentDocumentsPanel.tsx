'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Landmark,
  Receipt,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Ship,
  Trash2,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { DocStatusChip } from '@/components/domain/StatusChip';
import {
  DOC_TYPES,
  DOC_TYPE_LABELS,
  MAX_UPLOAD_BYTES,
  isAllowedMime,
  type DocStatus,
  type DocType,
} from '@/lib/documents/constants';

export interface ShipmentDocumentItem {
  id: string;
  doc_type: DocType;
  status: DocStatus;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  page_count: number | null;
  error_message: string | null;
  created_at: string;
}

function docTypeIcon(type: DocType): LucideIcon {
  switch (type) {
    case 'invoice':
      return Receipt;
    case 'packing_list':
      return ClipboardList;
    case 'letter_of_credit':
      return Landmark;
    case 'bill_of_lading':
      return Ship;
    case 'utilization_declaration':
      return ShieldCheck;
    default:
      return FileText;
  }
}

export default function ShipmentDocumentsPanel({
  companyId,
  shipmentId,
  initialDocuments,
  autoFocusUpload = false,
  canDelete = false,
}: {
  companyId: string;
  shipmentId: string;
  initialDocuments: ShipmentDocumentItem[];
  autoFocusUpload?: boolean;
  canDelete?: boolean;
}) {
  const [documents, setDocuments] = useState<ShipmentDocumentItem[]>(initialDocuments);
  const [docType, setDocType] = useState<DocType>('invoice');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dropzoneRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoFocusUpload) {
      dropzoneRef.current?.focus();
    }
  }, [autoFocusUpload]);

  const refreshDocuments = useCallback(async () => {
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(shipmentId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = (await res.json()) as { documents?: ShipmentDocumentItem[] };
      if (Array.isArray(json.documents)) {
        setDocuments(json.documents);
      }
    } catch {
      // Non-fatal background refresh failure
    }
  }, [shipmentId]);

  // Supabase Realtime subscription on documents filtered by company_id + 5s polling fallback (Section 7.2)
  useEffect(() => {
    const interval = setInterval(() => {
      void refreshDocuments();
    }, 5000);

    if (!isSupabaseBrowserConfigured()) {
      return () => clearInterval(interval);
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`documents:${companyId}:${shipmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'documents',
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          const updated = payload.new as Partial<ShipmentDocumentItem & { shipment_id?: string }>;
          if (updated?.shipment_id === shipmentId) {
            void refreshDocuments();
          }
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [companyId, shipmentId, refreshDocuments]);

  async function uploadSingleFile(file: File) {
    setError(null);
    setNotice(null);

    if (!isAllowedMime(file.type) || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setError(
        "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
      );
      return;
    }

    setUploading(true);
    try {
      const initRes = await fetch('/api/documents/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipment_id: shipmentId,
          doc_type: docType,
          filename: file.name,
          mime_type: file.type,
          size_bytes: file.size,
        }),
      });
      const initJson = (await initRes.json()) as {
        document_id?: string;
        upload_url?: string;
        error?: { message?: string };
      };

      if (!initRes.ok || !initJson.document_id || !initJson.upload_url) {
        setError(
          initJson.error?.message ??
            "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
        );
        return;
      }

      // 2. Upload file directly to private Storage signed URL (skip raw PUT in demo sandbox)
      if (!initJson.upload_url.startsWith('demo://')) {
        const putRes = await fetch(initJson.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          setError(
            "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
          );
          return;
        }
      }

      const procRes = await fetch(
        `/api/documents/${encodeURIComponent(initJson.document_id)}/process`,
        { method: 'POST' }
      );
      if (!procRes.ok) {
        const procJson = (await procRes.json()) as { error?: { message?: string } };
        setError(
          procJson.error?.message ??
            "We couldn't read this document. You can retry, or enter the details manually."
        );
      } else {
        setNotice(`Uploaded ${file.name} and queued extraction.`);
      }

      await refreshDocuments();
    } catch {
      setError(
        "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleRetry(documentId: string) {
    setError(null);
    setNotice(null);
    setRetryingId(documentId);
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
      } else {
        setNotice('Document re-queued for extraction.');
      }
      await refreshDocuments();
    } finally {
      setRetryingId(null);
    }
  }

  async function handleDownloadOriginal(documentId: string) {
    setDownloadingId(documentId);
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(documentId)}/signed-url?kind=original`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const json = (await res.json()) as { url?: string };
      if (json.url) {
        window.open(json.url, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDeleteDocument(documentId: string) {
    setError(null);
    setNotice(null);
    setDeletingId(documentId);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Could not delete document.');
        return;
      }
      setConfirmDeleteId(null);
      setNotice('Document deleted.');
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
      await refreshDocuments();
    } finally {
      setDeletingId(null);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadSingleFile(file);
  }

  return (
    <section className="space-y-5">
      <div
        ref={dropzoneRef}
        tabIndex={-1}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 space-y-4 transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
          dragging
            ? 'border-emerald-400 bg-emerald-500/[0.08]'
            : 'border-line-strong bg-surface-1 hover:border-emerald-500/40'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-1">
                {dragging ? 'Drop document here to upload' : 'Upload shipping document'}
              </h2>
              <p className="text-xs text-ink-3 mt-0.5">
                Drag &amp; drop or select PDF, JPEG, PNG, or WebP up to 10 MB (English &amp; বাংলা supported).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="docType" className="text-xs font-medium text-ink-3">
              Type:
            </label>
            <select
              id="docType"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocType)}
              className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-xs text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors">
            <UploadCloud className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Choose file'}</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadSingleFile(file);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>

          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-xs px-4 py-2.5 transition-colors">
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>Take photo</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              capture="environment"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadSingleFile(file);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line bg-surface-2/40 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span>Documents ({documents.length})</span>
          </h3>
          <button
            type="button"
            onClick={() => void refreshDocuments()}
            className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-7 h-7 text-ink-3/60 mx-auto" />
            <p className="text-sm text-ink-3">
              No documents uploaded for this shipment yet. Upload an invoice or packing list above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {documents.map((doc) => {
              const TypeIcon = docTypeIcon(doc.doc_type);
              return (
                <div
                  key={doc.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                      <TypeIcon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-1 truncate">
                        {doc.original_filename}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-3 flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink-2">
                          {DOC_TYPE_LABELS[doc.doc_type]}
                        </span>
                        <span>&middot;</span>
                        <span className="font-mono">{(doc.size_bytes / 1024).toFixed(0)} KB</span>
                        {doc.page_count ? (
                          <>
                            <span>&middot;</span>
                            <span>{doc.page_count} page(s)</span>
                          </>
                        ) : null}
                      </div>
                      {doc.status === 'failed' && doc.error_message && (
                        <div className="mt-1 text-xs text-rose-300 flex items-center gap-1.5">
                          <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                          <span>{doc.error_message}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <DocStatusChip status={doc.status} />

                    <button
                      type="button"
                      disabled={downloadingId === doc.id}
                      onClick={() => void handleDownloadOriginal(doc.id)}
                      title="Download original"
                      aria-label={`Download ${doc.original_filename}`}
                      className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-white/[0.06] text-ink-3 hover:text-ink-1 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    {canDelete &&
                      (confirmDeleteId === doc.id ? (
                        <button
                          type="button"
                          disabled={deletingId === doc.id}
                          onClick={() => void handleDeleteDocument(doc.id)}
                          className="rounded-lg bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors"
                        >
                          {deletingId === doc.id ? 'Deleting...' : 'Confirm delete'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          title="Delete document"
                          aria-label={`Delete ${doc.original_filename}`}
                          className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-rose-500/10 text-ink-3 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}

                    {(doc.status === 'needs_review' || doc.status === 'confirmed') && (
                      <Link
                        href={`/documents/${doc.id}/review`}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          doc.status === 'needs_review'
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold'
                            : 'border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1'
                        }`}
                      >
                        {doc.status === 'confirmed' ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </>
                        ) : (
                          <>
                            <ScanSearch className="w-3.5 h-3.5" />
                            <span>Review</span>
                          </>
                        )}
                      </Link>
                    )}

                    {doc.status === 'failed' && (
                      <>
                        <Link
                          href={`/documents/${doc.id}/review`}
                          className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink-1"
                        >
                          Enter manually
                        </Link>
                        <button
                          type="button"
                          disabled={retryingId === doc.id}
                          onClick={() => void handleRetry(doc.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-200"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${retryingId === doc.id ? 'animate-spin' : ''}`}
                          />
                          <span>{retryingId === doc.id ? 'Retrying...' : 'Retry'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
