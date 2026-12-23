'use client';

import { useLanguage } from '@/components/domain/LanguageContext';
import { docTypeLabel } from '@/lib/i18n/labels';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ClipboardList,
  Download,
  FileText,
  Files,
  Landmark,
  Loader2,
  Receipt,
  ScanSearch,
  Search,
  ShieldCheck,
  Ship,
  Trash2,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import { DocStatusChip } from '@/components/domain/StatusChip';
import { failureGuidance } from '@/lib/documents/processing';
import { Banner, Button, Card, EmptyState, Field, Input, PageHeader, Select, Table, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';
import { FilterChips } from '@/components/ui/filter-chips';
import { cn } from '@/lib/utils';
import { matchesDocStatusFilter, type StatusFilter } from '@/lib/documents/hub-filter';
import {
  DOC_TYPES,
  MAX_UPLOAD_BYTES,
  isAllowedMime,
  type DocStatus,
  type DocType,
} from '@/lib/documents/constants';
import { formatDhakaDate } from '@/lib/format';
import { hasBengali } from '@/lib/discrepancies/labels';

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
  initialStatus = 'all',
}: {
  initialDocuments: DocumentHubRow[];
  shipments: { id: string; reference: string }[];
  canDelete?: boolean;
  initialStatus?: StatusFilter;
}) {
  const { t, tn, locale } = useLanguage();
  const router = useRouter();
  const [docs, setDocs] = useState<DocumentHubRow[]>(initialDocuments);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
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
    let reading = 0;
    for (const d of docs) {
      if (d.status === 'needs_review') needsReview += 1;
      else if (d.status === 'confirmed') confirmed += 1;
      else if (d.status === 'failed') failed += 1;
      else reading += 1;
    }
    return { total: docs.length, needsReview, confirmed, failed, reading };
  }, [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (!matchesDocStatusFilter(d.status, statusFilter)) return false;
      if (typeFilter !== 'all' && d.doc_type !== typeFilter) return false;
      if (!q) return true;
      return (
        d.original_filename.toLowerCase().includes(q) ||
        (d.shipment_reference ?? '').toLowerCase().includes(q) ||
        docTypeLabel(locale, d.doc_type).toLowerCase().includes(q)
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
        setUploadError(initJson.error?.message ?? t('upload.init_failed'));
        return;
      }

      if (!initJson.upload_url.startsWith('demo://')) {
        const putRes = await fetch(initJson.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          setUploadError(t('upload.storage_failed'));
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
      setUploadError(t('upload.network_error'));
    } finally {
      setUploading(false);
    }
  }

  const confirmDoc = docs.find((d) => d.id === confirmDeleteId) ?? null;
  const hasFilters = query.trim() !== '' || statusFilter !== 'all' || typeFilter !== 'all';

  function changeStatus(next: StatusFilter) {
    setStatusFilter(next);
    const url = new URL(window.location.href);
    if (next === 'all') url.searchParams.delete('status');
    else url.searchParams.set('status', next);
    window.history.replaceState(null, '', url.toString());
  }

  function openUpload() {
    setUploadError(null);
    setUploadOpen(true);
  }

  function renderActions(doc: DocumentHubRow) {
    const needsWork = doc.status === 'needs_review' || doc.status === 'failed';
    return (
      <div className="flex items-center justify-end gap-1">
        <Button size="sm" variant={needsWork ? 'primary' : 'ghost'} asChild>
          <Link href={`/documents/${doc.id}/review`}>{needsWork ? t('action.review') : t('action.open')}</Link>
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={t('docs.download_named', { name: doc.original_filename })}
          disabled={downloadingId === doc.id}
          onClick={() => void handleDownload(doc.id)}
        >
          {downloadingId === doc.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
        </Button>
        {canDelete && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('docs.delete_named', { name: doc.original_filename })}
            className="hover:text-err"
            onClick={() => setConfirmDeleteId(doc.id)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('hub.title')}
        description={t('hub.desc')}
        actions={
          <Button variant="primary" onClick={openUpload}>
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            {t('action.upload_document')}
          </Button>
        }
      />

      {stats.needsReview > 0 && statusFilter !== 'needs_review' && (
        <Banner
          tone="warn"
          icon={ScanSearch}
          action={
            <Button size="sm" onClick={() => changeStatus('needs_review')}>
              {t('hub.show_them')}
            </Button>
          }
        >
          {tn('hub.waiting', stats.needsReview)}
        </Banner>
      )}

      <Card className="overflow-hidden">
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('hub.search_placeholder')}
                aria-label={t('hub.search_label')}
                className="pl-9"
              />
            </div>
            <div className="sm:w-52">
              <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label={t('filter.label_type')}>
                <option value="all">{t('filter.all_types')}</option>
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {docTypeLabel(locale, t)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FilterChips
              label={t('filter.label_status')}
              value={statusFilter}
              onChange={changeStatus}
              options={[
                { value: 'all', label: t('filter.all'), count: stats.total },
                { value: 'needs_review', label: t('status.doc.needs_review'), count: stats.needsReview },
                { value: 'reading', label: t('hub.status_reading'), count: stats.reading },
                { value: 'confirmed', label: t('status.doc.confirmed'), count: stats.confirmed },
                { value: 'failed', label: t('status.doc.failed'), count: stats.failed },
              ]}
            />
            {hasFilters && (
              <Button
                size="sm"
                variant="link"
                className="shrink-0"
                onClick={() => {
                  setQuery('');
                  setTypeFilter('all');
                  changeStatus('all');
                }}
              >
                {t('action.clear')}
              </Button>
            )}
          </div>
        </div>

        {docs.length === 0 ? (
          <EmptyState
            icon={Files}
            title={t('hub.empty_title')}
            description={t('hub.empty_desc')}
            action={
              <Button variant="primary" onClick={openUpload}>
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                {t('action.upload_document')}
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title={t('hub.no_match')}
            action={
              hasFilters ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setTypeFilter('all');
                    changeStatus('all');
                  }}
                >
                  {t('action.clear')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead className="border-t-0">
                  <tr>
                    <Th>{t('hub.col_file')}</Th>
                    <Th>{t('hub.col_type')}</Th>
                    <Th>{t('hub.col_shipment')}</Th>
                    <Th>{t('dash.col_status')}</Th>
                    <Th numeric>{t('hub.col_uploaded')}</Th>
                    <Th>
                      <span className="sr-only">{t('hub.col_actions')}</span>
                    </Th>
                  </tr>
                </THead>
                <TBody>
                  {filtered.map((doc) => {
                    const Icon = docTypeIcon(doc.doc_type);
                    return (
                      <Tr key={doc.id}>
                        <Td className="max-w-[340px]">
                          <div className="flex items-center gap-3">
                            <Icon className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                            <div className="min-w-0">
                              <Link
                                href={`/documents/${doc.id}/review`}
                                className={cn(
                                  'block truncate font-medium text-ink-1 hover:text-brand hover:underline',
                                  hasBengali(doc.original_filename) && 'font-bengali leading-relaxed'
                                )}
                                title={doc.original_filename}
                              >
                                {doc.original_filename}
                              </Link>
                              <p className="truncate text-xs tabular-nums text-ink-3">
                                {fileMeta(doc, tn)}
                                {doc.status === 'failed' ? ` · ${t(failureGuidance(doc.error_message).messageKey)}` : ''}
                              </p>
                            </div>
                          </div>
                        </Td>
                        <Td className="whitespace-nowrap">{docTypeLabel(locale, doc.doc_type)}</Td>
                        <Td className="whitespace-nowrap">
                          {doc.shipment_id && doc.shipment_reference ? (
                            <Link href={`/shipments/${doc.shipment_id}`} className="font-mono text-brand hover:underline">
                              {doc.shipment_reference}
                            </Link>
                          ) : (
                            <span className="text-ink-3">{doc.doc_type === 'letter_of_credit' ? t('hub.company_lc') : t('ships.not_linked')}</span>
                          )}
                        </Td>
                        <Td>
                          <DocStatusChip status={doc.status} />
                        </Td>
                        <Td numeric className="whitespace-nowrap tabular-nums">{formatDhakaDate(doc.created_at)}</Td>
                        <Td>{renderActions(doc)}</Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {filtered.map((doc) => {
                const Icon = docTypeIcon(doc.doc_type);
                return (
                  <li key={doc.id} className="space-y-2 p-4">
                    <div className="flex items-start gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/documents/${doc.id}/review`}
                          className={cn(
                            'block truncate font-medium text-ink-1 hover:text-brand hover:underline',
                            hasBengali(doc.original_filename) && 'font-bengali leading-relaxed'
                          )}
                        >
                          {doc.original_filename}
                        </Link>
                        <p className="truncate text-xs tabular-nums text-ink-3">
                          {docTypeLabel(locale, doc.doc_type)}
                          {doc.shipment_reference ? ` · ${doc.shipment_reference}` : ''} · {formatDhakaDate(doc.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-7">
                      <DocStatusChip status={doc.status} />
                      {renderActions(doc)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <Dialog open={uploadOpen} onOpenChange={(open) => !uploading && setUploadOpen(open)}>
        <DialogContent title={t('action.upload_document')} description={t('hub.upload_desc')}>
          <div className="space-y-4">
            <Field label={t('hub.f_doc_type')} htmlFor="upload-type">
              <Select id="upload-type" value={uploadType} onChange={(e) => setUploadType(e.target.value as DocType)}>
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {docTypeLabel(locale, t)}
                  </option>
                ))}
              </Select>
            </Field>
            {uploadType === 'letter_of_credit' ? (
              <p className="text-sm text-ink-3">{t('hub.lc_company_note')}</p>
            ) : (
              <Field label={t('hub.col_shipment')} htmlFor="upload-shipment">
                <Select id="upload-shipment" value={uploadShipmentId} onChange={(e) => setUploadShipmentId(e.target.value)}>
                  <option value="">{t('hub.not_linked_yet')}</option>
                  {shipments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.reference}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <label
              className={cn(
                'block cursor-pointer space-y-1.5 rounded-xl border-2 border-dashed border-line-strong bg-surface-2/50 p-6 text-center transition-colors hover:border-brand/50 focus-within:ring-2 focus-within:ring-focus/40',
                uploading && 'pointer-events-none opacity-70'
              )}
            >
              {uploading ? (
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand" aria-hidden="true" />
              ) : (
                <UploadCloud className="mx-auto h-6 w-6 text-brand" aria-hidden="true" />
              )}
              <span className="block text-sm font-medium text-ink-1">{uploading ? t('upload.uploading') : t('hub.choose_pdf_photo')}</span>
              <span className="block text-xs text-ink-3">
                {t('hub.file_limits')}
              </span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleQuickUpload(f);
                  e.currentTarget.value = '';
                }}
                className="sr-only"
              />
            </label>
            {uploadError && <Banner tone="err">{uploadError}</Banner>}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDoc !== null} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
        <DialogContent
          size="sm"
          title={t('hub.delete_title')}
          description={confirmDoc ? t('hub.delete_desc', { name: confirmDoc.original_filename }) : undefined}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="ghost">{t('action.cancel')}</Button>
              </DialogClose>
              <Button variant="danger" loading={deletingId !== null} onClick={() => confirmDoc && void handleDelete(confirmDoc.id)}>
                {t('action.delete')}
              </Button>
            </>
          }
        />
      </Dialog>
    </div>
  );
}

function fileMeta(doc: DocumentHubRow, tn: (key: string, count: number) => string): string {
  const parts: string[] = [];
  if (doc.page_count) parts.push(tn('docs.page_count', doc.page_count));
  if (doc.size_bytes > 0) {
    parts.push(doc.size_bytes >= 1024 * 1024 ? `${(doc.size_bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(doc.size_bytes / 1024))} KB`);
  }
  return parts.join(' · ') || '—';
}
