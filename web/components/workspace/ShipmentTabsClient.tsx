'use client';

import { useLanguage } from '@/components/domain/LanguageContext';
import { docTypeLabel } from '@/lib/i18n/labels';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileSpreadsheet,
  MoreHorizontal,
  Pencil,
  Printer,
  RefreshCw,
  Ship,
  Square,
  SquareCheck,
  UploadCloud,
} from 'lucide-react';
import type { ReadableDocType } from '@/lib/shipments/required-docs';
import { DocStatusChip, SeverityChip, ShipmentStatusChip } from '@/components/domain/StatusChip';
import ShipmentDocumentsPanel, { type ShipmentDocumentItem } from '@/components/workspace/ShipmentDocumentsPanel';
import ShipmentDiscrepanciesPanel from '@/components/workspace/ShipmentDiscrepanciesPanel';
import ShipmentExcelSheet from '@/components/workspace/ShipmentExcelSheet';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { useToast } from '@/components/domain/ToastContext';
import { Badge, Banner, Button, Card, CardHeader, Dot, EmptyState, Field, Input, PageHeader, Select, Textarea } from '@/components/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '@/components/ui/tabs';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ComplianceSheetRow } from '@/lib/ocr/parse-export-doc';
import type { SchedulerTaskRow } from '@/lib/ocr/excel-sheet';
import { daysUntilDhaka, deadlineTone, formatDaysLeft, formatDhakaDate, formatRelativeDhakaTime, formatMoney } from '@/lib/format';
import { type DocType, type ShipmentStatus } from '@/lib/documents/constants';
import { humanizeAction } from '@/lib/audit/labels';
import { hasBengali } from '@/lib/discrepancies/labels';
import { cn } from '@/lib/utils';

export interface RequiredDocChecklistRow {
  label: string;
  extractableType: ReadableDocType | null;
}

export interface TimelineEntry {
  id: number | string;
  action: string;
  entity: string;
  created_at: string;
}

type TabId = 'overview' | 'documents' | 'discrepancies' | 'sheet' | 'activity';

/** Latest document of a type (documents arrive newest first). */
function latestOfType(documents: ShipmentDocumentItem[], type: string): ShipmentDocumentItem | undefined {
  return documents.find((d) => d.doc_type === type);
}

export default function ShipmentTabsClient({
  companyId,
  shipment,
  openLcs,
  documents,
  discrepancies,
  timeline,
  requiredChecklist,
  autoFocusUpload = false,
  initialTab,
  initialSheetRows = [],
  canDeleteDocs = false,
}: {
  companyId: string;
  shipment: {
    id: string;
    reference: string;
    buyer_name: string | null;
    po_numbers: string[];
    lc_id: string | null;
    lc_number: string | null;
    lc_remaining: number | null;
    lc_currency: string | null;
    status: ShipmentStatus;
    port_of_loading: string | null;
    port_of_discharge: string | null;
    planned_ship_date: string | null;
    notes: string | null;
    manual_checklist: Record<string, boolean>;
  };
  openLcs: { id: string; lc_number: string }[];
  documents: ShipmentDocumentItem[];
  discrepancies: DiscrepancyItem[];
  timeline: TimelineEntry[];
  requiredChecklist: RequiredDocChecklistRow[];
  autoFocusUpload?: boolean;
  initialTab?: TabId;
  initialSheetRows?: ComplianceSheetRow[];
  canDeleteDocs?: boolean;
}) {
  const { t, tn, locale } = useLanguage();
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTabState] = useState<TabId>(initialTab ?? (autoFocusUpload ? 'documents' : 'overview'));

  function setTab(next: TabId) {
    setTabState(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'overview') url.searchParams.delete('tab');
      else url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    }
  }
  const [checklist, setChecklist] = useState<Record<string, boolean>>(shipment.manual_checklist ?? {});
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({
    buyer: shipment.buyer_name ?? '',
    lcId: shipment.lc_id ?? '',
    shipDate: shipment.planned_ship_date ?? '',
    pol: shipment.port_of_loading ?? '',
    pod: shipment.port_of_discharge ?? '',
    pos: shipment.po_numbers.join(', '),
    notes: shipment.notes ?? '',
  });

  const open = discrepancies.filter((d) => d.status === 'open');
  const openErrors = open.filter((d) => d.severity === 'error').length;
  const openWarnings = open.filter((d) => d.severity === 'warning').length;
  // Findings a person accepted with a note: "ready" must not hide them.
  const exceptions = discrepancies.filter((d) => d.status === 'acknowledged' && d.severity !== 'info').length;
  const daysLeft = daysUntilDhaka(shipment.planned_ship_date);
  const live = shipment.status !== 'shipped' && shipment.status !== 'closed';

  const checklistRows = useMemo(
    () =>
      requiredChecklist.map((item) => {
        const doc = item.extractableType ? latestOfType(documents, item.extractableType) : undefined;
        const done = item.extractableType ? doc?.status === 'confirmed' : Boolean(checklist[item.label]);
        return { ...item, doc, done };
      }),
    [requiredChecklist, documents, checklist]
  );
  const doneCount = checklistRows.filter((r) => r.done).length;
  const reviewDoc = documents.find((d) => d.status === 'needs_review');
  const missingExtractable = checklistRows.filter((r) => r.extractableType && !r.doc);

  async function patchShipment(payload: Record<string, unknown>, successMsg?: string): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(shipment.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        notify(body?.error?.message ?? t('ship.save_failed'), 'error');
        return false;
      }
      if (successMsg) notify(successMsg, 'success');
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function revalidate() {
    setBusy(true);
    try {
      const res = await fetch(`/api/shipments/${encodeURIComponent(shipment.id)}/validate`, { method: 'POST' });
      if (res.ok) {
        notify(t('ship.checks_rerun'), 'success');
        router.refresh();
      } else {
        notify(t('ship.checks_failed'), 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleManualItem(label: string) {
    const next = { ...checklist, [label]: !checklist[label] };
    setChecklist(next);
    const ok = await patchShipment({ manual_checklist: next });
    if (!ok) setChecklist(checklist);
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ok = await patchShipment(
      {
        buyer_name: edit.buyer.trim() || null,
        lc_id: edit.lcId || null,
        planned_ship_date: edit.shipDate || null,
        port_of_loading: edit.pol.trim() || null,
        port_of_discharge: edit.pod.trim() || null,
        po_numbers: edit.pos.split(',').map((s) => s.trim()).filter(Boolean),
        notes: edit.notes.trim() || null,
      },
      t('ship.updated')
    );
    if (ok) setEditOpen(false);
  }

  // One state-driven primary action.
  let primary: React.ReactNode;
  if (reviewDoc) {
    primary = (
      <Button asChild variant="primary">
        <Link href={`/documents/${reviewDoc.id}/review`}>{t('ship.review_doc', { type: docTypeLabel(locale, reviewDoc.doc_type as DocType) })}</Link>
      </Button>
    );
  } else if (openErrors > 0) {
    primary = (
      <Button variant="primary" onClick={() => setTab('discrepancies')}>
        {tn('ship.fix_errors', openErrors)}
      </Button>
    );
  } else if (live && shipment.status !== 'ready_to_ship' && missingExtractable.length > 0) {
    primary = (
      <Button variant="primary" onClick={() => setTab('documents')}>
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        {t('ship.upload_documents')}
      </Button>
    );
  } else if (shipment.status === 'ready_to_ship') {
    primary = (
      <Button variant="primary" loading={busy} onClick={() => void patchShipment({ status: 'shipped' }, t('ship.marked_shipped'))}>
        <Ship className="h-4 w-4" aria-hidden="true" />
        {t('ship.mark_shipped')}
      </Button>
    );
  } else if (shipment.status === 'shipped') {
    primary = (
      <Button variant="primary" loading={busy} onClick={() => void patchShipment({ status: 'closed' }, t('ship.closed'))}>
        {t('ship.close')}
      </Button>
    );
  } else {
    primary = (
      <Button variant="primary" onClick={() => setTab('documents')}>
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        {t('ship.upload_documents')}
      </Button>
    );
  }

  const schedulerTasks: SchedulerTaskRow[] = [
    { title: t('ship.task_created', { ref: shipment.reference }), done: true, dueLabel: t('setup.done') },
    ...checklistRows.map((r) => ({
      title: t(r.done ? 'ship.task_confirmed' : 'ship.task_outstanding', { label: r.extractableType ? docTypeLabel(locale, r.extractableType) : r.label }),
      done: r.done,
      dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : t('ship.task_pending'),
    })),
    {
      title: openErrors > 0 ? tn('ship.task_resolve', openErrors) : t('dash.stat_errors_none'),
      done: openErrors === 0 && documents.length > 0,
      dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : t('ship.task_tbd'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <nav aria-label={t('ship.breadcrumb')} className="flex items-center gap-1">
            <Link href="/shipments" className="hover:text-ink-1 hover:underline">
              {t('ships.title')}
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono text-ink-2" aria-current="page">
              {shipment.reference}
            </span>
          </nav>
        }
        title={<span className="font-mono tracking-normal">{shipment.reference}</span>}
        description={
          <span className={hasBengali(shipment.buyer_name) ? 'font-bengali leading-relaxed' : undefined}>
            {shipment.buyer_name || t('ship.buyer_not_set')}
          </span>
        }
        meta={
          <>
            <ShipmentStatusChip status={shipment.status} />
            {exceptions > 0 && shipment.status !== 'draft' && (
              <button type="button" onClick={() => setTab('discrepancies')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                <Badge tone="warn" icon={AlertTriangle}>{t('ship.with_exceptions', { count: exceptions })}</Badge>
              </button>
            )}
            {openErrors > 0 && (
              <button type="button" onClick={() => setTab('discrepancies')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                <Badge tone="err" icon={AlertOctagon}>{tn('count.errors', openErrors)}</Badge>
              </button>
            )}
            {openWarnings > 0 && (
              <button type="button" onClick={() => setTab('discrepancies')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                <Badge tone="warn" icon={AlertTriangle}>{tn('count.warnings', openWarnings)}</Badge>
              </button>
            )}
          </>
        }
        actions={
          <>
            <Button asChild>
              <Link href={`/shipments/${shipment.id}/report`}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                {t('ship.bank_pack')}
              </Link>
            </Button>
            {primary}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" aria-label={t('ship.more_actions')}>
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                  <Pencil />
                  {t('ship.edit_details')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={busy} onSelect={() => void revalidate()}>
                  <RefreshCw />
                  {t('ship.rerun_checks')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTab('sheet')}>
                  <FileSpreadsheet />
                  {t('ship.excel_sheet')}
                </DropdownMenuItem>
                {live && shipment.status !== 'ready_to_ship' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled={busy} onSelect={() => void patchShipment({ status: 'shipped' }, t('ship.marked_shipped'))}>
                      <Ship />
                      {t('ship.mark_shipped')}
                    </DropdownMenuItem>
                  </>
                )}
                {shipment.status !== 'closed' && shipment.status !== 'shipped' && (
                  <DropdownMenuItem disabled={busy} onSelect={() => void patchShipment({ status: 'closed' }, t('ship.closed'))}>
                    <Archive />
                    {t('ship.close')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {/* Summary */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">{t('ship.planned_ship_date')}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums text-ink-1">{formatDhakaDate(shipment.planned_ship_date)}</dd>
          {live && shipment.planned_ship_date && (
            <dd className="mt-0.5 inline-flex items-center gap-1.5 text-xs tabular-nums text-ink-2">
              <Dot tone={deadlineTone(daysLeft)} />
              {formatDaysLeft(daysLeft, locale)}
            </dd>
          )}
        </Card>
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">{t('ship.letter_of_credit')}</dt>
          {shipment.lc_id && shipment.lc_number ? (
            <>
              <dd className="mt-1 truncate text-sm font-semibold">
                <Link href={`/bonds/lc/${shipment.lc_id}`} className="font-mono text-brand hover:underline">
                  {shipment.lc_number}
                </Link>
              </dd>
              {shipment.lc_remaining !== null && (
                <dd className={`mt-0.5 text-xs tabular-nums ${shipment.lc_remaining < 0 ? 'font-semibold text-err' : 'text-ink-2'}`}>
                  {shipment.lc_remaining < 0
                    ? t('dash.balance_over', { amount: formatMoney(Math.abs(shipment.lc_remaining), shipment.lc_currency) })
                    : t('dash.balance_left', { amount: formatMoney(shipment.lc_remaining, shipment.lc_currency) })}
                </dd>
              )}
            </>
          ) : (
            <dd className="mt-1">
              <Select
                inputSize="sm"
                aria-label={t('ship.link_lc')}
                value=""
                disabled={busy || openLcs.length === 0}
                onChange={(e) => {
                  if (e.target.value) void patchShipment({ lc_id: e.target.value }, t('ship.lc_linked'));
                }}
              >
                <option value="">{openLcs.length ? t('ship.link_lc_option') : t('ship.no_open_lcs')}</option>
                {openLcs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lc_number}
                  </option>
                ))}
              </Select>
            </dd>
          )}
        </Card>
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">{t('ship.required_documents')}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums text-ink-1">
            {t('ship.ready_count', { done: doneCount, total: checklistRows.length })}
          </dd>
          <dd className="mt-0.5 text-xs text-ink-2">{tn('ship.files_uploaded', documents.length)}</dd>
        </Card>
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">{t('ship.route')}</dt>
          <dd className="mt-1 truncate text-sm font-semibold text-ink-1" title={`${shipment.port_of_loading ?? '—'} → ${shipment.port_of_discharge ?? '—'}`}>
            {shipment.port_of_loading || '—'} → {shipment.port_of_discharge || '—'}
          </dd>
          <dd className="mt-0.5 truncate text-xs text-ink-2">
            {shipment.po_numbers.length ? (
              <>
                PO <span className="font-mono">{shipment.po_numbers.join(', ')}</span>
              </>
            ) : (
              t('ship.no_po')
            )}
          </dd>
        </Card>
      </dl>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <TabsList aria-label={t('ship.sections')}>
          <TabsTrigger value="overview">{t('ship.tab_overview')}</TabsTrigger>
          <TabsTrigger value="documents">
            {t('ship.tab_documents')} <TabCount>{documents.length}</TabCount>
          </TabsTrigger>
          <TabsTrigger value="discrepancies">
            {t('ship.tab_discrepancies')} {open.length > 0 && <TabCount tone={openErrors > 0 ? 'err' : 'neutral'}>{open.length}</TabCount>}
          </TabsTrigger>
          <TabsTrigger value="sheet">{t('ship.excel_sheet')}</TabsTrigger>
          <TabsTrigger value="activity">{t('ship.tab_activity')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <Card>
                <CardHeader
                  title={t('ship.required_documents')}
                  description={shipment.lc_number ? t('ship.from_lc', { lc: shipment.lc_number }) : t('ship.no_lc_required')}
                  action={
                    <Button size="sm" variant="ghost" onClick={() => setTab('documents')}>
                      <UploadCloud className="h-4 w-4" aria-hidden="true" />
                      {t('action.upload')}
                    </Button>
                  }
                />
                <ul className="divide-y divide-line border-t border-line">
                  {checklistRows.map((r) => (
                    <li key={r.label} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      {r.extractableType ? (
                        <span className="flex min-w-0 items-center gap-2.5 text-sm">
                          {r.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-label={t('ship.ready')} />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-ink-3" aria-label={t('ship.not_ready')} />
                          )}
                          <span className="font-medium text-ink-1">{docTypeLabel(locale, r.extractableType)}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={Boolean(checklist[r.label])}
                          disabled={busy}
                          onClick={() => void toggleManualItem(r.label)}
                          className="flex min-w-0 items-center gap-2.5 rounded text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          {checklist[r.label] ? (
                            <SquareCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                          )}
                          <span className="font-medium text-ink-1">{r.label}</span>
                          <span className="text-xs text-ink-3">{t('ship.tick_when_received')}</span>
                        </button>
                      )}
                      <span className="flex items-center gap-2">
                        {r.extractableType ? (
                          r.doc ? (
                            <>
                              <DocStatusChip status={r.doc.status} />
                              <Button asChild size="sm" variant={r.doc.status === 'needs_review' ? 'primary' : 'secondary'}>
                                <Link href={`/documents/${r.doc.id}/review`}>{r.doc.status === 'needs_review' ? t('action.review') : t('action.open')}</Link>
                              </Button>
                            </>
                          ) : (
                            <>
                              <Badge tone={live ? 'warn' : 'neutral'}>{t('ship.missing')}</Badge>
                              <Button size="sm" onClick={() => setTab('documents')}>
                                {t('action.upload')}
                              </Button>
                            </>
                          )
                        ) : (
                          <Badge tone={checklist[r.label] ? 'ok' : 'neutral'}>{checklist[r.label] ? t('ship.received') : t('ship.manual_check')}</Badge>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <CardHeader
                  title={t('ship.open_findings')}
                  description={t('ship.open_findings_desc')}
                  action={
                    open.length > 0 ? (
                      <Button size="sm" variant="ghost" onClick={() => setTab('discrepancies')}>
                        {t('action.view_all')}
                      </Button>
                    ) : undefined
                  }
                />
                {open.length === 0 ? (
                  <div className="border-t border-line px-5 py-4">
                    {documents.some((d) => d.status === 'confirmed') ? (
                      <Banner tone="ok">{t('ship.no_problems')}</Banner>
                    ) : (
                      <p className="text-sm text-ink-3">{t('ship.checks_after_confirm')}</p>
                    )}
                  </div>
                ) : (
                  <ul className="divide-y divide-line border-t border-line">
                    {open
                      .slice()
                      .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1))
                      .slice(0, 4)
                      .map((f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => setTab('discrepancies')}
                            className="flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-2/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40"
                          >
                            <SeverityChip severity={f.severity} prefix={f.rule_id} />
                            <span className={cn('min-w-0 text-sm text-ink-1', hasBengali(f.title) && 'font-bengali leading-relaxed')}>
                              {f.title}
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </Card>
            </div>

            <div className="space-y-6">
              {shipment.notes && (
                <Card>
                  <CardHeader title={t('ship.notes')} />
                  <p className="whitespace-pre-wrap px-5 pb-5 text-sm leading-relaxed text-ink-2">{shipment.notes}</p>
                </Card>
              )}
              <Card>
                <CardHeader
                  title={t('dash.activity_title')}
                  action={
                    timeline.length > 6 ? (
                      <Button size="sm" variant="ghost" onClick={() => setTab('activity')}>
                        {t('filter.all')}
                      </Button>
                    ) : undefined
                  }
                />
                {timeline.length === 0 ? (
                  <p className="px-5 pb-5 text-sm text-ink-3">{t('dash.activity_empty')}</p>
                ) : (
                  <ol className="space-y-3 px-5 pb-5">
                    {timeline.slice(0, 6).map((ev) => (
                      <li key={ev.id} className="text-sm">
                        <p className="text-ink-1">{humanizeAction(ev.action, locale)}</p>
                        <time dateTime={ev.created_at} className="text-xs tabular-nums text-ink-3">
                          {formatRelativeDhakaTime(ev.created_at, undefined, locale)}
                        </time>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <ShipmentDocumentsPanel
            companyId={companyId}
            shipmentId={shipment.id}
            initialDocuments={documents}
            autoFocusUpload={autoFocusUpload}
            canDelete={canDeleteDocs}
          />
        </TabsContent>

        <TabsContent value="discrepancies">
          <ShipmentDiscrepanciesPanel
            shipmentId={shipment.id}
            initialFindings={discrepancies}
            reference={shipment.reference}
            buyerName={shipment.buyer_name}
            lcNumber={shipment.lc_number}
            plannedShipDate={shipment.planned_ship_date}
          />
        </TabsContent>

        <TabsContent value="sheet">
          <ShipmentExcelSheet
            shipmentRef={shipment.reference}
            buyerName={shipment.buyer_name}
            plannedShipDate={shipment.planned_ship_date}
            initialRows={initialSheetRows}
            tasks={schedulerTasks}
          />
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            {timeline.length === 0 ? (
              <EmptyState compact title={t('ship.no_activity')} />
            ) : (
              <ol className="divide-y divide-line">
                {timeline.map((ev) => (
                  <li key={ev.id} className="flex flex-col gap-0.5 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-ink-1">{humanizeAction(ev.action, locale)}</span>
                    <time dateTime={ev.created_at} className="shrink-0 text-xs tabular-nums text-ink-3">
                      {formatRelativeDhakaTime(ev.created_at, undefined, locale)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent
          title={
            <>
              {t('ship.edit_title')} <span className="font-mono">{shipment.reference}</span>
            </>
          }
          size="lg"
        >
          <form id="edit-shipment" onSubmit={handleSaveEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label={t('ship.f_buyer')} htmlFor="e-buyer">
              <Input id="e-buyer" value={edit.buyer} onChange={(e) => setEdit({ ...edit, buyer: e.target.value })} />
            </Field>
            <Field label={t('ship.f_linked_lc')} htmlFor="e-lc">
              <Select id="e-lc" value={edit.lcId} onChange={(e) => setEdit({ ...edit, lcId: e.target.value })}>
                <option value="">{t('state.none')}</option>
                {openLcs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lc_number}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('ship.planned_ship_date')} htmlFor="e-date">
              <Input id="e-date" type="date" value={edit.shipDate} onChange={(e) => setEdit({ ...edit, shipDate: e.target.value })} />
            </Field>
            <Field label={t('ship.f_po')} htmlFor="e-pos" hint={t('ship.f_po_hint')}>
              <Input id="e-pos" className="font-mono" value={edit.pos} onChange={(e) => setEdit({ ...edit, pos: e.target.value })} />
            </Field>
            <Field label={t('ship.f_pol')} htmlFor="e-pol">
              <Input id="e-pol" value={edit.pol} onChange={(e) => setEdit({ ...edit, pol: e.target.value })} />
            </Field>
            <Field label={t('ship.f_pod')} htmlFor="e-pod">
              <Input id="e-pod" value={edit.pod} onChange={(e) => setEdit({ ...edit, pod: e.target.value })} />
            </Field>
            <Field label={t('ship.notes')} htmlFor="e-notes" className="sm:col-span-2">
              <Textarea id="e-notes" rows={3} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
              <Button onClick={() => setEditOpen(false)}>{t('action.cancel')}</Button>
              <Button type="submit" variant="primary" loading={busy}>
                {t('action.save_changes')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
