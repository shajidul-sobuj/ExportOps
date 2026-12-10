'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Files,
  Filter,
  Landmark,
  Receipt,
  ScanSearch,
  Search,
  ShieldCheck,
  Ship,
  Trash2,
  UploadCloud,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { DocStatusChip } from '@/components/domain/StatusChip';
import {
  DOC_TYPES,
  DOC_TYPE_LABELS,
  MAX_UPLOAD_BYTES,
  isAllowedMime,
  type DocStatus,
  type DocType,
} from '@/lib/documents/constants';
import { formatDhakaDate } from '@/lib/format';

export interface DocumentHubRow {
  id: string;
  shipment_id: string | null;
  shipment_reference: string | null;
  doc_type: DocType;
  status: DocStatus;
  original_filename: string;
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

export default function DocumentsHubClient({
  initialDocuments,
  shipments,
  canDelete = false,
}: {
  initialDocuments: DocumentHubRow[];
  shipments: { id: string; reference: string }[];
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocumentHubRow[]>(initialDocuments);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Quick Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState<DocType>('invoice');
  const [uploadShipmentId, setUploadShipmentId] = useState(shipments[0]?.id ?? '');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const stats = useMemo(() => {
    let needsReview = 0;
    let confirmed = 0;
    let failed = 0;
    for (const d of docs) {
      if (d.status === 'needs_review') needsReview += 1;
      else if (d.status === 'confirmed') confirmed += 1;
      else if (d.status === 'failed') failed += 1;
    }
    return { total: docs.length, needsReview, confirmed, failed };
  }, [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (typeFilter !== 'all' && d.doc_type !== typeFilter) return false;
      if (!q) return true;
      return (
        d.original_filename.toLowerCase().includes(q) ||
        (d.shipment_reference ?? '').toLowerCase().includes(q) ||
        DOC_TYPE_LABELS[d.doc_type].toLowerCase().includes(q)
      );
    });
  }, [docs, query, statusFilter, typeFilter]);

  async function handleDelete(documentId: string) {
    setDeletingId(documentId);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDocs((prev) => prev.filter((d) => d.id !== documentId));
        setConfirmDeleteId(null);
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDownload(documentId: string) {
    setDownloadingId(documentId);
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(documentId)}/signed-url?kind=original`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const json = (await res.json()) as { url?: string };
      if (json.url) window.open(json.url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleQuickUpload(file: File) {
    setUploadError(null);
    if (!isAllowedMime(file.type) || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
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
          shipment_id: uploadType === 'letter_of_credit' ? null : uploadShipmentId || null,
          doc_type: uploadType,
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
        setUploadError(initJson.error?.message ?? 'Could not initiate document upload.');
        return;
      }

      if (!initJson.upload_url.startsWith('demo://')) {
        const putRes = await fetch(initJson.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          setUploadError('Could not upload file to private storage.');
          return;
        }
      }

      await fetch(`/api/documents/${encodeURIComponent(initJson.document_id)}/process`, {
        method: 'POST',
      });
      setUploadOpen(false);
      router.push(`/documents/${initJson.document_id}/review`);
      router.refresh();
    } catch {
      setUploadError('Network error during upload.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
            <Files className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">Document Hub</h1>
            <p className="mt-0.5 text-sm text-ink-3">
              Central repository of all commercial invoices, packing lists, and letters of credit.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setUploadOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm px-4 py-2.5 transition-colors"
        >
          <UploadCloud className="w-4 h-4" />
          <span>Upload document</span>
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total documents',
            val: stats.total,
            icon: Files,
            tone: 'bg-surface-2 border-line text-ink-2',
            filter: 'all',
          },
          {
            label: 'Needs human review',
            val: stats.needsReview,
            icon: ScanSearch,
            tone:
              stats.needsReview > 0
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                : 'bg-surface-2 border-line text-ink-3',
            filter: 'needs_review',
          },
          {
            label: 'Confirmed',
            val: stats.confirmed,
            icon: CheckCircle2,
            tone: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400',
            filter: 'confirmed',
          },
          {
            label: 'Failed extraction',
            val: stats.failed,
            icon: XCircle,
            tone:
              stats.failed > 0
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                : 'bg-surface-2 border-line text-ink-3',
            filter: 'failed',
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.filter;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => setStatusFilter(card.filter)}
              className={`rounded-xl bg-surface-1 border p-3.5 flex items-center gap-3 text-left transition-colors ${
                active
                  ? 'border-[#165144]/50 dark:border-[#41B784]/50 ring-1 ring-[#165144]/20 dark:ring-[#41B784]/30'
                  : 'border-line hover:border-line-strong'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${card.tone}`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-lg font-bold font-mono tabular-nums text-ink-1 leading-tight">
                  {card.val}
                </div>
                <div className="text-[11px] text-ink-3 truncate">{card.label}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search filename, shipment reference, or document type..."
            aria-label="Search documents"
            className="w-full rounded-xl bg-surface-1 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-ink-3 absolute left-3 pointer-events-none" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by document type"
              className="rounded-xl bg-surface-1 border border-line-strong pl-9 pr-3 py-2.5 text-sm text-ink-1"
            >
              <option value="all">All types</option>
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by document status"
            className="rounded-xl bg-surface-1 border border-line-strong px-3 py-2.5 text-sm text-ink-1"
          >
            <option value="all">All statuses</option>
            <option value="needs_review">Needs review</option>
            <option value="confirmed">Confirmed</option>
            <option value="processing">Processing</option>
            <option value="queued">Queued</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Table / Empty state */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-line-strong p-12 text-center space-y-3">
          <Files className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-base font-semibold text-ink-1">No matching documents found.</p>
          <p className="text-sm text-ink-3">
            Upload a commercial invoice, packing list, or letter of credit to start automated extraction.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface-1 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-2/80 text-[11px] uppercase tracking-wider text-ink-3 border-b border-line">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Document</th>
                <th className="px-4 py-3.5 font-semibold">Type</th>
                <th className="px-4 py-3.5 font-semibold">Shipment / Scope</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold">Uploaded</th>
                <th className="px-4 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((doc) => {
                const TypeIcon = docTypeIcon(doc.doc_type);
                return (
                  <tr key={doc.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-surface-2 border border-line flex items-center justify-center text-emerald-500 shrink-0">
                          <TypeIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-ink-1 truncate max-w-[260px]">
                            {doc.original_filename}
                          </div>
                          <div className="text-[11px] text-ink-3 font-mono">
                            {(doc.size_bytes / 1024).toFixed(0)} KB
                            {doc.page_count ? ` · ${doc.page_count}p` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-2 font-medium">
                      {DOC_TYPE_LABELS[doc.doc_type]}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {doc.shipment_id && doc.shipment_reference ? (
                        <Link
                          href={`/shipments/${doc.shipment_id}`}
                          className="inline-flex items-center gap-1.5 font-mono text-emerald-400 hover:underline"
                        >
                          <Ship className="w-3.5 h-3.5" />
                          <span>{doc.shipment_reference}</span>
                        </Link>
                      ) : (
                        <span className="text-ink-3">Company LC / General</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <DocStatusChip status={doc.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-3 font-mono">
                      {formatDhakaDate(doc.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={downloadingId === doc.id}
                          onClick={() => void handleDownload(doc.id)}
                          aria-label={`Download ${doc.original_filename}`}
                          className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-white/[0.06] text-ink-3 hover:text-ink-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {canDelete &&
                          (confirmDeleteId === doc.id ? (
                            <button
                              type="button"
                              disabled={deletingId === doc.id}
                              onClick={() => void handleDelete(doc.id)}
                              className="rounded-lg bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1.5 text-xs font-semibold"
                            >
                              {deletingId === doc.id ? 'Deleting...' : 'Confirm'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(doc.id)}
                              aria-label={`Delete ${doc.original_filename}`}
                              className="p-1.5 rounded-lg border border-line bg-surface-2 hover:bg-rose-500/10 text-ink-3 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                        <Link
                          href={`/documents/${doc.id}/review`}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            doc.status === 'needs_review'
                              ? 'bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold'
                              : 'border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1'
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
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick Upload Modal */}
      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upload shipping document"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setUploadOpen(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-1 flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-emerald-500" />
                <span>Quick Upload Document</span>
              </h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Close modal"
                className="p-1 text-ink-3 hover:text-ink-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200 flex items-center gap-2"
              >
                <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">Document type</label>
                <select
                  value={uploadType}
                  onChange={(e) => setUploadType(e.target.value as DocType)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2.5 text-sm text-ink-1"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {DOC_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              {uploadType !== 'letter_of_credit' && (
                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">
                    Attach to shipment
                  </label>
                  <select
                    value={uploadShipmentId}
                    onChange={(e) => setUploadShipmentId(e.target.value)}
                    className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2.5 text-sm text-ink-1"
                  >
                    <option value="">Unassigned</option>
                    {shipments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.reference}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="block cursor-pointer rounded-xl border-2 border-dashed border-line-strong hover:border-emerald-500/50 bg-surface-2/60 p-6 text-center space-y-2 transition-colors">
                <UploadCloud className="w-6 h-6 text-emerald-500 mx-auto" />
                <div className="text-xs font-semibold text-ink-1">
                  {uploading ? 'Uploading & queueing extraction...' : 'Click to choose PDF or photo'}
                </div>
                <div className="text-[11px] text-ink-3">
                  PDF, JPEG, PNG, WebP · up to 10 MB · English &amp; বাংলা
                </div>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleQuickUpload(f);
                    e.currentTarget.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
