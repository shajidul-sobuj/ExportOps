'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, FileText, RefreshCw, UploadCloud } from 'lucide-react';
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

export default function ShipmentDocumentsPanel({
  companyId,
  shipmentId,
  initialDocuments,
  autoFocusUpload = false,
}: {
  companyId: string;
  shipmentId: string;
  initialDocuments: ShipmentDocumentItem[];
  autoFocusUpload?: boolean;
}) {
  const [documents, setDocuments] = useState<ShipmentDocumentItem[]>(initialDocuments);
  const [docType, setDocType] = useState<DocType>('invoice');
  const [uploading, setUploading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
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
      // 1. Request signed upload URL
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

      // 2. Upload file directly to private Storage signed URL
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

      // 3. Trigger worker extraction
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

  return (
    <section className="space-y-5">
      <div
        ref={dropzoneRef}
        tabIndex={-1}
        className="rounded-2xl bg-surface-1 border border-dashed border-line-strong p-6 space-y-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-1">Upload shipping document</h2>
              <p className="text-xs text-ink-3">
                PDF, JPEG, PNG, or WebP up to 10 MB (English &amp; বাংলা supported).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="docType" className="text-xs text-ink-3">
              Type:
            </label>
            <select
              id="docType"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocType)}
              className="rounded-lg bg-surface-2 border border-line-strong px-3 py-1.5 text-xs text-ink-1"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors">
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

          <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-xs px-4 py-2 transition-colors">
            <Camera className="w-4 h-4" />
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
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            {notice}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
            Documents ({documents.length})
          </h3>
          <button
            type="button"
            onClick={() => void refreshDocuments()}
            className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-3">
            No documents uploaded for this shipment yet. Upload an invoice or packing list above.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-ink-3 mt-1 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink-1 truncate">
                      {doc.original_filename}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-3 flex flex-wrap items-center gap-2">
                      <span>{DOC_TYPE_LABELS[doc.doc_type]}</span>
                      <span>&middot;</span>
                      <span>{(doc.size_bytes / 1024).toFixed(0)} KB</span>
                      {doc.page_count ? (
                        <>
                          <span>&middot;</span>
                          <span>{doc.page_count} page(s)</span>
                        </>
                      ) : null}
                    </div>
                    {doc.status === 'failed' && doc.error_message && (
                      <div className="mt-1 text-xs text-rose-300">{doc.error_message}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <DocStatusChip status={doc.status} />

                  {(doc.status === 'needs_review' || doc.status === 'confirmed') && (
                    <Link
                      href={`/documents/${doc.id}/review`}
                      className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink-1"
                    >
                      {doc.status === 'confirmed' ? 'View' : 'Review'}
                    </Link>
                  )}

                  {doc.status === 'failed' && (
                    <button
                      type="button"
                      disabled={retryingId === doc.id}
                      onClick={() => void handleRetry(doc.id)}
                      className="rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-200"
                    >
                      {retryingId === doc.id ? 'Retrying...' : 'Retry'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
