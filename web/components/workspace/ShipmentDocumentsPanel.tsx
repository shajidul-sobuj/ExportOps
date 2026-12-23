'use client';

import { useLanguage } from '@/components/domain/LanguageContext';
import { docTypeLabel } from '@/lib/i18n/labels';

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
import DocProcessingStages from '@/components/domain/DocProcessingStages';
import { failureGuidance } from '@/lib/documents/processing';
import {
  DOC_TYPES,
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
  const { t, locale } = useLanguage();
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
        t('upload.failed')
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
            t('upload.failed')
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
            t('upload.failed')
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
            t('upload.read_failed')
        );
      } else {
        setNotice(t('upload.queued', { name: file.name }));
      }

      await refreshDocuments();
    } catch {
      setError(
        t('upload.failed')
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
            t('upload.read_failed')
        );
      } else {
        setNotice(t('upload.requeued'));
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
        setError(json.error?.message ?? t('upload.delete_failed'));
        return;
      }
      setConfirmDeleteId(null);
      setNotice(t('upload.deleted'));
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
        className={`rounded-2xl border-2 border-dashed p-6 space-y-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
          dragging
            ? 'border-brand bg-brand/5'
            : 'border-line-strong bg-surface-1 hover:border-brand/30'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0">
              <UploadCloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-1">
                {dragging ? t('upload.drop_here') : t('upload.title')}
              </h2>
              <p className="text-xs text-ink-3 mt-0.5">
                {t('upload.hint')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="docType" className="text-xs font-medium text-ink-3">
              {t('upload.type')}
            </label>
            <select
              id="docType"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocType)}
              className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-xs text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {docTypeLabel(locale, t)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs px-4 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-focus/40">
            <UploadCloud className="w-4 h-4" aria-hidden="true" />
            <span>{uploading ? t('upload.uploading') : t('upload.choose_file')}</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadSingleFile(file);
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />
          </label>

          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 font-medium text-xs px-4 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-focus/40">
            <Camera className="w-4 h-4 text-brand" aria-hidden="true" />
            <span>{t('upload.take_photo')}</span>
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
              className="sr-only"
            />
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-xs text-ink-1 flex items-center gap-2"
          >
            <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-3.5 py-2.5 text-xs text-ink-1 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-brand" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line bg-surface-2/40 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span className="tabular-nums">{t('docs.heading_count', { count: documents.length })}</span>
          </h3>
          <button
            type="button"
            onClick={() => void refreshDocuments()}
            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-ink-3 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('action.refresh')}</span>
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-7 h-7 text-ink-3/60 mx-auto" aria-hidden="true" />
            <p className="text-sm text-ink-3">
              {t('docs.none_for_shipment')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {documents.map((doc) => {
              const TypeIcon = docTypeIcon(doc.doc_type);
              return (
                <div
                  key={doc.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-2/50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-brand shrink-0 mt-0.5">
                      <TypeIcon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-1 truncate" title={doc.original_filename}>
                        {doc.original_filename}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-3 flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink-2">
                          {docTypeLabel(locale, doc.doc_type)}
                        </span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="font-mono tabular-nums">{Math.max(1, Math.round(doc.size_bytes / 1024))} KB</span>
                        {doc.page_count ? (
                          <>
                            <span aria-hidden="true">&middot;</span>
                            <span className="tabular-nums">{t('docs.pages', { count: doc.page_count })}</span>
                          </>
                        ) : null}
                      </div>
                      <DocProcessingStages status={doc.status} errorMessage={doc.error_message} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <DocStatusChip status={doc.status} />

                    <button
                      type="button"
                      disabled={downloadingId === doc.id}
                      onClick={() => void handleDownloadOriginal(doc.id)}
                      title={t('docs.download_original')}
                      aria-label={t('docs.download_named', { name: doc.original_filename })}
                      className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-surface-1 text-ink-3 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    {canDelete &&
                      (confirmDeleteId === doc.id ? (
                        <button
                          type="button"
                          disabled={deletingId === doc.id}
                          onClick={() => void handleDeleteDocument(doc.id)}
                          className="rounded-lg bg-err-solid hover:bg-err-solid/90 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          {deletingId === doc.id ? t('docs.deleting') : t('docs.confirm_delete')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          title={t('docs.delete_document')}
                          aria-label={t('docs.delete_named', { name: doc.original_filename })}
                          className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-err-solid/10 text-ink-3 hover:text-err transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ))}

                    {(doc.status === 'needs_review' || doc.status === 'confirmed') && (
                      <Link
                        href={`/documents/${doc.id}/review`}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                          doc.status === 'needs_review'
                            ? 'bg-brand hover:bg-brand-hover text-brand-fg font-semibold'
                            : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
                        }`}
                      >
                        {doc.status === 'confirmed' ? (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('action.view')}</span>
                          </>
                        ) : (
                          <>
                            <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('action.review')}</span>
                          </>
                        )}
                      </Link>
                    )}

                    {doc.status === 'failed' && (
                      <>
                        <Link
                          href={`/documents/${doc.id}/review`}
                          className="rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          {t('docs.enter_manually')}
                        </Link>
                        {failureGuidance(doc.error_message).retryable && (
                          <button
                            type="button"
                            disabled={retryingId === doc.id}
                            onClick={() => void handleRetry(doc.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-warn-solid/15 hover:bg-warn-solid/25 border border-warn-solid/40 px-3 py-1.5 text-xs font-medium text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                          >
                            <RefreshCw
                              aria-hidden="true"
                              className={`w-3.5 h-3.5 ${retryingId === doc.id ? 'animate-spin motion-reduce:animate-none' : ''}`}
                            />
                            <span>{retryingId === doc.id ? t('docs.retrying') : t('action.retry')}</span>
                          </button>
                        )}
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
