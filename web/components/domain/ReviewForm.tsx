'use client';

import { useLanguage } from '@/components/domain/LanguageContext';
import { docTypeLabel, fieldLabel, sectionLabel } from '@/lib/i18n/labels';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Landmark,
  Languages,
  Loader2,
  Lock,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ScanSearch,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import PageViewer from '@/components/domain/PageViewer';
import { DocStatusChip } from '@/components/domain/StatusChip';
import { Badge, Banner, Button, EmptyState, Input, Kbd, PageHeader, ProgressBar, Select, Textarea } from '@/components/ui';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { formatDhakaDate } from '@/lib/format';
import { buildSections, FIELD_SPECS, type FieldSpec } from '@/lib/documents/review-fields';
import {
  containsBengali,
  emptyExtractionFor,
  getMissingConfirmFields,
  type FieldBox,
} from '@/lib/schemas/extraction';
import { type DocStatus, type DocType } from '@/lib/documents/constants';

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
  const { t, locale } = useLanguage();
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

  function jumpToFlagged(direction: 1 | -1) {
    const keys = reviewMetrics.flaggedKeys;
    if (keys.length === 0) return;
    const currentIndex = activeField ? keys.indexOf(activeField) : -1;
    const nextIndex =
      currentIndex === -1 ? (direction === 1 ? 0 : keys.length - 1) : (currentIndex + direction + keys.length) % keys.length;
    const nextKey = keys[nextIndex];
    setActiveField(nextKey);
    const el = document.getElementById(`field-${nextKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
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
        setError(json.error?.message ?? t('review.save_failed'));
        return;
      }
      setDirty(false);
      setNotice(t('review.draft_saved'));
    } catch {
      setError(t('review.save_network'));
    } finally {
      setSaving(false);
    }
  }, [documentId, formData, t]);

  const handleConfirm = useCallback(async () => {
    setError(null);
    setNotice(null);

    const missing = getMissingConfirmFields(docType, formData);
    if (missing.length > 0) {
      setError(t('review.fill_required', { fields: missing.map((k) => fieldLabel(locale, specs.find((s) => s.key === k)?.label ?? k)).join(', ') }));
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
        setError(json.error?.message ?? t('review.confirm_failed'));
        return;
      }

      setDirty(false);
      setStatus('confirmed');
      setNotice(t('review.confirmed_saved'));
      if (json.suggested_lc) {
        setSuggestedLc(json.suggested_lc);
      }
      router.refresh();
    } catch {
      setError(t('review.confirm_network'));
    } finally {
      setConfirming(false);
    }
  }, [docType, documentId, formData, locale, router, specs, t]);

  // Keyboard shortcuts: Ctrl+Enter confirm, Ctrl+S save draft (Section 12.8)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (manualMode && status !== 'confirmed') void handleSaveDraft();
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
            t('upload.read_failed')
        );
        return;
      }
      setStatus('queued');
      setNotice(t('review.requeued'));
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
      setNotice(t('review.reopened'));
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
      setNotice(t('review.lc_linked', { lc: suggestedLc.lc_number }));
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

  const sections = buildSections(docType, specs);
  const flaggedCount = reviewMetrics.flaggedKeys.length;
  const isConfirmed = status === 'confirmed';
  const readOnly = isConfirmed;

  function renderFieldInput(spec: FieldSpec, rawVal: unknown) {
    const common = {
      id: `field-${spec.key}`,
      onFocus: () => setActiveField(spec.key),
      'aria-invalid': undefined as boolean | undefined,
    };
    if (spec.kind === 'boolean') {
      return (
        <Select
          {...common}
          value={rawVal === null || rawVal === undefined ? '' : String(rawVal)}
          onChange={(e) => {
            const v = e.target.value;
            updateField(spec.key, v === '' ? null : v === 'true');
          }}
        >
          <option value="">{t('review.not_stated')}</option>
          <option value="true">{t('review.allowed')}</option>
          <option value="false">{t('review.prohibited')}</option>
        </Select>
      );
    }
    if (spec.kind === 'textarea') {
      return (
        <Textarea
          {...common}
          rows={2}
          className={cn('min-h-[64px]', containsBengali(rawVal) && 'font-bengali leading-relaxed')}
          value={typeof rawVal === 'string' ? rawVal : ''}
          onChange={(e) => updateField(spec.key, e.target.value || null)}
        />
      );
    }
    if (spec.kind === 'csv_list') {
      return (
        <Input
          {...common}
          type="text"
          className="tabular-nums"
          value={Array.isArray(rawVal) ? rawVal.join(', ') : ''}
          onChange={(e) =>
            updateField(
              spec.key,
              e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            )
          }
        />
      );
    }
    if (spec.kind === 'number' || spec.kind === 'integer') {
      return (
        <Input
          {...common}
          type="number"
          inputMode={spec.kind === 'integer' ? 'numeric' : 'decimal'}
          step={spec.kind === 'integer' ? '1' : 'any'}
          className="text-right tabular-nums"
          value={typeof rawVal === 'number' ? String(rawVal) : ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              updateField(spec.key, null);
            } else {
              const parsed = spec.kind === 'integer' ? Number.parseInt(raw, 10) : Number.parseFloat(raw);
              updateField(spec.key, Number.isFinite(parsed) ? parsed : null);
            }
          }}
        />
      );
    }
    return (
      <Input
        {...common}
        type={spec.kind === 'date' ? 'date' : 'text'}
        className={cn(spec.kind === 'date' && 'tabular-nums', containsBengali(rawVal) && 'font-bengali leading-relaxed')}
        value={typeof rawVal === 'string' ? rawVal : ''}
        onChange={(e) => updateField(spec.key, e.target.value || null)}
      />
    );
  }

  function renderField(spec: FieldSpec) {
    const rawVal = formData[spec.key];
    const hasWarn = warnings.some((w) => w.includes(spec.key));
    const isBangla = containsBengali(rawVal);
    const box = fieldBoxes[spec.key] ?? null;
    const isActive = activeField === spec.key;
    const labelText = fieldLabel(locale, spec.label);
    const dateHint = spec.kind === 'date' && typeof rawVal === 'string' && rawVal ? formatDhakaDate(rawVal) : null;
    const hasValue =
      Array.isArray(rawVal)
        ? rawVal.length > 0
        : rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '';
    const roundedScore = box && Number.isFinite(box.score) && box.score > 0 ? Math.round(box.score) : null;

    return (
      <div
        key={spec.key}
        className={cn(
          '-mx-2 rounded-lg px-2 py-1.5 transition-colors',
          spec.kind === 'textarea' && 'sm:col-span-2',
          isActive && 'bg-brand-soft/30 dark:bg-brand-soft/20'
        )}
        onMouseEnter={() => setActiveField(spec.key)}
      >
        <div className="mb-1.5 flex min-h-[20px] flex-wrap items-center justify-between gap-1.5">
          <label htmlFor={`field-${spec.key}`} className="flex items-center gap-1 text-sm font-medium text-ink-1">
            {labelText}
            {spec.requiredForConfirm && (
              <span className="text-err" aria-label={t('review.required')}>
                *
              </span>
            )}
          </label>
          <div className="flex flex-wrap items-center gap-1">
            {box ? (
              <button
                type="button"
                onClick={() => {
                  setActiveField(spec.key);
                  document.getElementById(`field-${spec.key}`)?.focus({ preventScroll: true });
                }}
                title={t('review.locate_field', {
                  field: labelText,
                  page: box.page,
                  score: roundedScore ?? 100,
                })}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
                  isActive
                    ? 'border-warn-solid/50 bg-warn-solid/15 text-warn'
                    : roundedScore !== null && roundedScore < 90
                      ? 'border-warn-solid/35 bg-warn-solid/10 text-warn'
                      : 'border-line bg-surface-2/80 text-ink-2 hover:border-line-strong hover:text-ink-1'
                )}
              >
                <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {roundedScore !== null
                    ? t('review.page_match', { page: box.page, score: roundedScore })
                    : t('review.page_short', { page: box.page })}
                </span>
                {/* Accessible name keeps the visible text first (WCAG 2.5.3). */}
                <span className="sr-only">, {labelText}</span>
              </button>
            ) : isActive && hasValue ? (
              <span className="text-[11px] text-ink-3">{t('review.not_located')}</span>
            ) : null}
            {isBangla && (
              <Tooltip content={t('review.bengali_tip')}>
                <span>
                  <Badge tone="info" size="sm" icon={Languages} className="font-bengali leading-relaxed">
                    বাংলা
                  </Badge>
                </span>
              </Tooltip>
            )}
            {hasWarn && (
              <Badge tone="warn" size="sm" icon={AlertTriangle}>
                {t('review.check')}
              </Badge>
            )}
          </div>
        </div>
        {renderFieldInput(spec, rawVal)}
        {dateHint && <p className="mt-1 text-xs tabular-nums text-ink-3">{dateHint}</p>}
      </div>
    );
  }

  function numberCell(value: unknown) {
    return value === null || value === undefined ? '' : String(value);
  }
  function parseNum(raw: string, integer = false): number | null {
    const n = integer ? Number.parseInt(raw, 10) : Number.parseFloat(raw);
    return Number.isFinite(n) ? n : null;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={
          <nav aria-label={t('ship.breadcrumb')} className="flex flex-wrap items-center gap-1">
            {shipmentId ? (
              <>
                <Link href="/shipments" className="hover:text-ink-1 hover:underline">
                  {t('ships.title')}
                </Link>
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                <Link href={`/shipments/${shipmentId}`} className="font-mono hover:text-ink-1 hover:underline">
                  {shipmentReference || t('review.shipment')}
                </Link>
              </>
            ) : (
              <Link href="/documents" className="hover:text-ink-1 hover:underline">
                {t('hub.title')}
              </Link>
            )}
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-ink-2" aria-current="page">
              {t('review.review')}
            </span>
          </nav>
        }
        title={<span className="break-all">{originalFilename}</span>}
        meta={
          <>
            <Badge tone="neutral">{docTypeLabel(locale, docType)}</Badge>
            <DocStatusChip status={status} />
            {pageCount > 1 && <span className="text-xs tabular-nums text-ink-3">{t('review.pages', { count: pageCount })}</span>}
          </>
        }
      />

      {/* 'AI reads, rules judge' 3-step verification flow */}
      <ol
        aria-label={t('review.flow_label')}
        className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border border-line bg-surface-1 px-4 py-2.5 text-xs"
      >
        <li className="inline-flex items-center gap-1.5 font-medium" aria-current={isInFlight ? 'step' : undefined}>
          {isInFlight ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-info motion-reduce:animate-none" aria-hidden="true" />
          ) : status === 'failed' ? (
            <AlertTriangle className="h-3.5 w-3.5 text-err" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
          )}
          <span className={cn(isInFlight ? 'text-ink-1 font-semibold' : status === 'failed' ? 'text-err' : 'text-ink-2')}>
            {t('review.flow_step_ai')}
          </span>
        </li>
        <ChevronRight className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
        <li className="inline-flex items-center gap-1.5 font-medium" aria-current={status === 'needs_review' ? 'step' : undefined}>
          {isConfirmed ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
          ) : (
            <ScanSearch className={cn('h-3.5 w-3.5', status === 'needs_review' ? 'text-warn' : 'text-ink-3')} aria-hidden="true" />
          )}
          <span className={cn(status === 'needs_review' ? 'font-semibold text-ink-1' : isConfirmed ? 'text-ink-2' : 'text-ink-3')}>
            {t('review.flow_step_human')}
          </span>
        </li>
        <ChevronRight className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
        <li className="inline-flex items-center gap-1.5 font-medium" aria-current={isConfirmed ? 'step' : undefined}>
          <ShieldCheck className={cn('h-3.5 w-3.5', isConfirmed ? 'text-brand' : 'text-ink-3')} aria-hidden="true" />
          <span className={cn(isConfirmed ? 'font-semibold text-ink-1' : 'text-ink-3')}>
            {t('review.flow_step_rules')}
          </span>
          {isConfirmed && shipmentId && (
            <Link
              href={`/shipments/${shipmentId}?tab=discrepancies`}
              className="ml-1 font-semibold text-brand hover:underline"
            >
              {t('review.view_findings')} →
            </Link>
          )}
        </li>
      </ol>

      {isInFlight && (
        <Banner
          tone="info"
          icon={Loader2}
          title={t('review.reading_title')}
          action={
            <Button size="sm" variant="ghost" onClick={() => router.refresh()}>
              {t('review.check_now')}
            </Button>
          }
        >
          {t('review.reading_body')}
        </Banner>
      )}

      {status === 'needs_review' && (
        <Banner tone="warn" icon={ScanSearch}>
          {t('review.check_banner')}
        </Banner>
      )}

      {suggestedLc && (
        <Banner
          tone="brand"
          icon={Landmark}
          action={
            <>
              <Button size="sm" variant="primary" onClick={() => void handleLinkSuggestedLc()}>
                {t('review.link_lc')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSuggestedLc(null)}>
                {t('review.dismiss')}
              </Button>
            </>
          }
        >
          {t('review.link_lc_question', { lc: suggestedLc.lc_number })}
        </Banner>
      )}

      {error && <Banner tone="err">{error}</Banner>}
      {notice && <Banner tone="ok">{notice}</Banner>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <PageViewer
          documentId={documentId}
          pageCount={pageCount}
          activeBox={activeBox}
          activeFieldLabel={activeFieldSpec ? fieldLabel(locale, activeFieldSpec.label) : (activeField ?? undefined)}
          className="h-[60vh] lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-6rem)]"
        />

        <div className="flex flex-col rounded-xl border border-line bg-surface-1">
          {!manualMode && status === 'failed' ? (
            <div className="m-auto max-w-md p-8">
              <EmptyState
                icon={AlertTriangle}
                title={t('upload.read_failed')}
                description={errorMessage ?? undefined}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => void handleRetry()} loading={retrying}>
                      {!retrying && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                      {t('review.retry_extraction')}
                    </Button>
                    <Button variant="primary" onClick={() => setManualMode(true)}>
                      <PenLine className="h-4 w-4" aria-hidden="true" />
                      {t('docs.enter_manually')}
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
            <>
              <div className="sticky top-14 z-10 space-y-2.5 rounded-t-xl border-b border-line bg-surface-1/95 px-4 py-3 backdrop-blur-sm sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-ink-1">{t('review.fields')}</span>
                    <span className="tabular-nums text-ink-3">
                      {t('review.filled', { filled: reviewMetrics.filled, total: reviewMetrics.total })}
                    </span>
                    {flaggedCount > 0 && (
                      <Badge tone="warn" size="sm">
                        {t('review.to_check', { count: flaggedCount })}
                      </Badge>
                    )}
                  </div>
                  {flaggedCount > 0 && (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => jumpToFlagged(-1)} aria-label={t('review.prev_flagged')}>
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">{t('review.previous')}</span>
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => jumpToFlagged(1)}>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        {t('review.next_to_check')}
                      </Button>
                    </div>
                  )}
                </div>
                <ProgressBar value={reviewMetrics.filled} max={Math.max(1, reviewMetrics.total)} size="sm" label={t('review.fields_filled')} />
              </div>

              <fieldset
                disabled={readOnly}
                className="min-w-0 space-y-6 px-4 py-4 sm:px-5 [&_input:disabled]:bg-surface-2/60 [&_input:disabled]:text-ink-1 [&_input:disabled]:opacity-100 [&_select:disabled]:text-ink-1 [&_select:disabled]:opacity-100 [&_textarea:disabled]:text-ink-1 [&_textarea:disabled]:opacity-100"
              >
                {isConfirmed && (
                  <Banner tone="ok" icon={Lock}>
                    {t('review.confirmed_locked')}
                  </Banner>
                )}

                {warnings.length > 0 && (
                  <Banner tone="warn" title={t('review.extraction_notes', { count: warnings.length })}>
                    <ul className="list-disc space-y-0.5 pl-4">
                      {warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </Banner>
                )}

                {sections.map((section) => (
                  <section key={section.title} aria-labelledby={`sec-${section.id}`}>
                    <h3 id={`sec-${section.id}`} className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-3">
                      {sectionLabel(locale, section.title)}
                    </h3>
                    <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">{section.specs.map(renderField)}</div>
                  </section>
                ))}

                {docType === 'invoice' && (
                  <TableSection
                    title={t('review.line_items')}
                    count={lineItems.length}
                    addLabel={t('review.add_line')}
                    onAdd={() =>
                      updateField('line_items', [
                        ...lineItems,
                        { description: null, style_number: null, hs_code: null, quantity: null, unit: 'PCS', unit_price: null, amount: null },
                      ])
                    }
                    columns={[t('review.col_description'), t('review.col_style'), t('review.col_quantity'), t('review.col_amount')]}
                    gridClass="sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                  >
                    {lineItems.map((row, idx) => {
                      const set = (patch: Record<string, unknown>) => {
                        const next = [...lineItems];
                        next[idx] = { ...row, ...patch };
                        updateField('line_items', next);
                      };
                      return (
                        <RowShell
                          key={idx}
                          gridClass="sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                          onDelete={() => updateField('line_items', lineItems.filter((_, i) => i !== idx))}
                          deleteLabel={t('review.delete_line', { index: idx + 1 })}
                        >
                          <Input
                            inputSize="sm"
                            aria-label={t('review.line_desc_label', { index: idx + 1 })}
                            placeholder={t('review.ph_description')}
                            className={cn('col-span-2 sm:col-span-1', containsBengali(row.description) && 'font-bengali leading-relaxed')}
                            value={String(row.description ?? '')}
                            onChange={(e) => set({ description: e.target.value || null })}
                          />
                          <Input
                            inputSize="sm"
                            aria-label={t('review.line_style_label', { index: idx + 1 })}
                            placeholder={t('review.ph_style')}
                            className="font-mono"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => set({ style_number: e.target.value || null })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="decimal"
                            aria-label={t('review.line_qty_label', { index: idx + 1 })}
                            placeholder={t('review.ph_qty')}
                            className="text-right tabular-nums"
                            value={numberCell(row.quantity)}
                            onChange={(e) => set({ quantity: parseNum(e.target.value) })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="decimal"
                            step="any"
                            aria-label={t('review.line_amount_label', { index: idx + 1 })}
                            placeholder={t('review.ph_amount')}
                            className="text-right tabular-nums"
                            value={numberCell(row.amount)}
                            onChange={(e) => set({ amount: parseNum(e.target.value) })}
                          />
                        </RowShell>
                      );
                    })}
                  </TableSection>
                )}

                {docType === 'packing_list' && (
                  <TableSection
                    title={t('review.carton_lines')}
                    count={cartonLines.length}
                    addLabel={t('review.add_carton')}
                    onAdd={() =>
                      updateField('carton_lines', [
                        ...cartonLines,
                        { carton_from: null, carton_to: null, style_number: null, color: null, quantity_pcs: null, gross_weight_kg: null, net_weight_kg: null },
                      ])
                    }
                    columns={[t('review.col_style'), t('review.col_qty_pcs'), t('review.col_gross'), t('review.col_net')]}
                    gridClass="sm:grid-cols-[1.5fr_1fr_1fr_1fr_auto]"
                  >
                    {cartonLines.map((row, idx) => {
                      const set = (patch: Record<string, unknown>) => {
                        const next = [...cartonLines];
                        next[idx] = { ...row, ...patch };
                        updateField('carton_lines', next);
                      };
                      return (
                        <RowShell
                          key={idx}
                          gridClass="sm:grid-cols-[1.5fr_1fr_1fr_1fr_auto]"
                          onDelete={() => updateField('carton_lines', cartonLines.filter((_, i) => i !== idx))}
                          deleteLabel={t('review.delete_carton', { index: idx + 1 })}
                        >
                          <Input
                            inputSize="sm"
                            aria-label={t('review.carton_style_label', { index: idx + 1 })}
                            placeholder={t('review.ph_style')}
                            className="font-mono"
                            value={String(row.style_number ?? '')}
                            onChange={(e) => set({ style_number: e.target.value || null })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="numeric"
                            aria-label={t('review.carton_qty_label', { index: idx + 1 })}
                            placeholder={t('review.ph_qty_pcs')}
                            className="text-right tabular-nums"
                            value={numberCell(row.quantity_pcs)}
                            onChange={(e) => set({ quantity_pcs: parseNum(e.target.value) })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="decimal"
                            step="any"
                            aria-label={t('review.carton_gross_label', { index: idx + 1 })}
                            placeholder={t('review.ph_gross_kg')}
                            className="text-right tabular-nums"
                            value={numberCell(row.gross_weight_kg)}
                            onChange={(e) => set({ gross_weight_kg: parseNum(e.target.value) })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="decimal"
                            step="any"
                            aria-label={t('review.carton_net_label', { index: idx + 1 })}
                            placeholder={t('review.ph_net_kg')}
                            className="text-right tabular-nums"
                            value={numberCell(row.net_weight_kg)}
                            onChange={(e) => set({ net_weight_kg: parseNum(e.target.value) })}
                          />
                        </RowShell>
                      );
                    })}
                  </TableSection>
                )}

                {docType === 'letter_of_credit' && (
                  <TableSection
                    title={t('review.required_docs')}
                    count={requiredDocs.length}
                    addLabel={t('review.add_document')}
                    onAdd={() => updateField('required_documents', [...requiredDocs, { document: '', originals: 3, copies: 3 }])}
                    columns={[t('review.col_document'), t('review.col_originals'), t('review.col_copies')]}
                    gridClass="sm:grid-cols-[2fr_1fr_1fr_auto]"
                  >
                    {requiredDocs.map((row, idx) => {
                      const set = (patch: Record<string, unknown>) => {
                        const next = [...requiredDocs];
                        next[idx] = { ...row, ...patch };
                        updateField('required_documents', next);
                      };
                      return (
                        <RowShell
                          key={idx}
                          gridClass="sm:grid-cols-[2fr_1fr_1fr_auto]"
                          onDelete={() => updateField('required_documents', requiredDocs.filter((_, i) => i !== idx))}
                          deleteLabel={t('review.remove_req_doc', { index: idx + 1 })}
                        >
                          <Input
                            inputSize="sm"
                            aria-label={t('review.req_doc_name_label', { index: idx + 1 })}
                            placeholder={t('review.ph_doc_name')}
                            className={cn('col-span-2 sm:col-span-1', containsBengali(row.document) && 'font-bengali leading-relaxed')}
                            value={String(row.document ?? '')}
                            onChange={(e) => set({ document: e.target.value || null })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="numeric"
                            aria-label={t('review.req_doc_orig_label', { index: idx + 1 })}
                            placeholder={t('review.ph_originals')}
                            className="text-right tabular-nums"
                            value={numberCell(row.originals)}
                            onChange={(e) => set({ originals: parseNum(e.target.value, true) })}
                          />
                          <Input
                            inputSize="sm"
                            type="number"
                            inputMode="numeric"
                            aria-label={t('review.req_doc_copy_label', { index: idx + 1 })}
                            placeholder={t('review.ph_copies')}
                            className="text-right tabular-nums"
                            value={numberCell(row.copies)}
                            onChange={(e) => set({ copies: parseNum(e.target.value, true) })}
                          />
                        </RowShell>
                      );
                    })}
                  </TableSection>
                )}
              </fieldset>

              <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-line bg-surface-1/95 px-4 py-3 backdrop-blur-sm sm:px-5 lg:bottom-0">
                {isConfirmed ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-sm text-ink-2">
                      <CheckCircle2 className="h-4 w-4 text-ok" aria-hidden="true" />
                      {t('review.confirmed')}
                    </span>
                    <Button onClick={() => void handleReopen()}>
                      <Unlock className="h-4 w-4" aria-hidden="true" />
                      {t('review.reopen_editing')}
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button size="sm" onClick={() => void handleSaveDraft()} loading={saving}>
                        {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
                        {t('review.save_draft')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!dirty}
                        onClick={() => {
                          setFormData(baseData);
                          setDirty(false);
                        }}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        {t('review.discard')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void handleRetry()} disabled={retrying}>
                        <RefreshCw className={cn('h-4 w-4', retrying && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
                        <span className="hidden sm:inline">{t('review.retry_extraction')}</span>
                        <span className="sm:hidden">{t('action.retry')}</span>
                      </Button>
                    </div>
                    <Button variant="primary" onClick={() => void handleConfirm()} loading={confirming}>
                      {!confirming && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                      {t('review.confirm')}
                      <Kbd className="ml-1 hidden border-brand-fg/30 bg-brand-fg/10 text-current sm:inline-flex">Ctrl ↵</Kbd>
                    </Button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TableSection({
  title,
  count,
  addLabel,
  onAdd,
  columns,
  gridClass,
  children,
}: {
  title: string;
  count: number;
  addLabel: string;
  onAdd: () => void;
  columns: string[];
  gridClass: string;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section className="space-y-2 border-t border-line pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-3">
          {title} <span className="tabular-nums">({count})</span>
        </h3>
        <Button size="sm" variant="ghost" onClick={onAdd}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
      {count === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-sm text-ink-3">{t('review.no_rows')}</p>
      ) : (
        <div className="space-y-2">
          <div className={cn('hidden gap-2 px-2 text-xs font-medium text-ink-3 sm:grid', gridClass)} aria-hidden="true">
            {columns.map((c) => (
              <span key={c}>{c}</span>
            ))}
            <span className="w-8" />
          </div>
          {children}
        </div>
      )}
    </section>
  );
}

function RowShell({
  gridClass,
  onDelete,
  deleteLabel,
  children,
}: {
  gridClass: string;
  onDelete: () => void;
  deleteLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('grid grid-cols-2 items-center gap-2 rounded-lg border border-line bg-surface-2/50 p-2', gridClass)}>
      {children}
      <Button size="icon-sm" variant="ghost" aria-label={deleteLabel} onClick={onDelete} className="justify-self-end hover:text-err">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
