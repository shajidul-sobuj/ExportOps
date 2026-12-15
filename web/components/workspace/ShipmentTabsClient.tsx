'use client';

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
import { DOC_TYPE_LABELS, type DocType, type ShipmentStatus } from '@/lib/documents/constants';

export interface RequiredDocChecklistRow {
  label: string;
  extractableType: 'invoice' | 'packing_list' | 'bill_of_lading' | 'utilization_declaration' | null;
}

export interface TimelineEntry {
  id: number | string;
  action: string;
  entity: string;
  created_at: string;
}

type TabId = 'overview' | 'documents' | 'discrepancies' | 'sheet' | 'activity';

function humanizeAuditAction(action: string): string {
  switch (action) {
    case 'document.processed':
      return 'A document was read and is ready for review';
    case 'document.confirm':
      return 'Document confirmed';
    case 'document.upload_init':
      return 'Document uploaded';
    case 'document.reopen':
      return 'Document reopened for review';
    case 'document.delete':
      return 'Document deleted';
    case 'shipment.create':
      return 'Shipment created';
    case 'shipment.update':
      return 'Shipment details updated';
    case 'discrepancy.status':
      return 'Finding status changed';
    default:
      return action.replaceAll('.', ' ').replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase());
  }
}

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
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<TabId>(initialTab ?? (autoFocusUpload ? 'documents' : 'overview'));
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
        notify(body?.error?.message ?? 'Could not save. Please try again.', 'error');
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
        notify('Checks re-run', 'success');
        router.refresh();
      } else {
        notify('Could not run checks. The checking service did not respond; try again shortly.', 'error');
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
      'Shipment updated'
    );
    if (ok) setEditOpen(false);
  }

  // One state-driven primary action.
  let primary: React.ReactNode;
  if (reviewDoc) {
    primary = (
      <Button asChild variant="primary">
        <Link href={`/documents/${reviewDoc.id}/review`}>Review {(DOC_TYPE_LABELS[reviewDoc.doc_type as DocType] ?? 'document').toLowerCase()}</Link>
      </Button>
    );
  } else if (openErrors > 0) {
    primary = (
      <Button variant="primary" onClick={() => setTab('discrepancies')}>
        Fix {openErrors} error{openErrors === 1 ? '' : 's'}
      </Button>
    );
  } else if (live && missingExtractable.length > 0) {
    primary = (
      <Button variant="primary" onClick={() => setTab('documents')}>
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        Upload documents
      </Button>
    );
  } else if (shipment.status === 'ready_to_ship') {
    primary = (
      <Button variant="primary" loading={busy} onClick={() => void patchShipment({ status: 'shipped' }, 'Marked as shipped')}>
        <Ship className="h-4 w-4" aria-hidden="true" />
        Mark shipped
      </Button>
    );
  } else if (shipment.status === 'shipped') {
    primary = (
      <Button variant="primary" loading={busy} onClick={() => void patchShipment({ status: 'closed' }, 'Shipment closed')}>
        Close shipment
      </Button>
    );
  } else {
    primary = (
      <Button variant="primary" onClick={() => setTab('documents')}>
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        Upload documents
      </Button>
    );
  }

  const schedulerTasks: SchedulerTaskRow[] = [
    { title: `Shipment ${shipment.reference} created`, done: true, dueLabel: 'Done' },
    ...checklistRows.map((r) => ({
      title: `${r.label} ${r.done ? 'confirmed' : 'outstanding'}`,
      done: r.done,
      dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : 'Pending',
    })),
    {
      title: openErrors > 0 ? `Resolve ${openErrors} open error(s)` : 'No open errors',
      done: openErrors === 0 && documents.length > 0,
      dueLabel: shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : 'TBD',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <nav aria-label="Breadcrumb" className="flex items-center gap-1">
            <Link href="/shipments" className="hover:text-ink-1 hover:underline">
              Shipments
            </Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono text-ink-2" aria-current="page">
              {shipment.reference}
            </span>
          </nav>
        }
        title={<span className="font-mono tracking-normal">{shipment.reference}</span>}
        description={
          <span className={/[ঀ-৿]/.test(shipment.buyer_name ?? '') ? 'font-bengali' : undefined}>
            {shipment.buyer_name || 'Buyer not set'}
          </span>
        }
        meta={
          <>
            <ShipmentStatusChip status={shipment.status} />
            {openErrors > 0 && (
              <button type="button" onClick={() => setTab('discrepancies')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                <Badge tone="err" icon={AlertOctagon}>{openErrors} error{openErrors === 1 ? '' : 's'}</Badge>
              </button>
            )}
            {openWarnings > 0 && (
              <button type="button" onClick={() => setTab('discrepancies')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                <Badge tone="warn" icon={AlertTriangle}>{openWarnings} warning{openWarnings === 1 ? '' : 's'}</Badge>
              </button>
            )}
          </>
        }
        actions={
          <>
            <Button asChild>
              <Link href={`/shipments/${shipment.id}/report`}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Bank pack (PDF)
              </Link>
            </Button>
            {primary}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" aria-label="More shipment actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                  <Pencil />
                  Edit details
                </DropdownMenuItem>
                <DropdownMenuItem disabled={busy} onSelect={() => void revalidate()}>
                  <RefreshCw />
                  Re-run checks
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTab('sheet')}>
                  <FileSpreadsheet />
                  Excel sheet
                </DropdownMenuItem>
                {live && shipment.status !== 'ready_to_ship' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled={busy} onSelect={() => void patchShipment({ status: 'shipped' }, 'Marked as shipped')}>
                      <Ship />
                      Mark shipped
                    </DropdownMenuItem>
                  </>
                )}
                {shipment.status !== 'closed' && shipment.status !== 'shipped' && (
                  <DropdownMenuItem disabled={busy} onSelect={() => void patchShipment({ status: 'closed' }, 'Shipment closed')}>
                    <Archive />
                    Close shipment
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
          <dt className="text-xs font-medium text-ink-3">Planned ship date</dt>
          <dd className="mt-1 text-sm font-semibold text-ink-1">{formatDhakaDate(shipment.planned_ship_date)}</dd>
          {live && shipment.planned_ship_date && (
            <dd className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-2">
              <Dot tone={deadlineTone(daysLeft)} />
              {formatDaysLeft(daysLeft)}
            </dd>
          )}
        </Card>
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">Letter of credit</dt>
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
                    ? `${formatMoney(Math.abs(shipment.lc_remaining), shipment.lc_currency)} over`
                    : `${formatMoney(shipment.lc_remaining, shipment.lc_currency)} left`}
                </dd>
              )}
            </>
          ) : (
            <dd className="mt-1">
              <Select
                inputSize="sm"
                aria-label="Link an open LC"
                value=""
                disabled={busy || openLcs.length === 0}
                onChange={(e) => {
                  if (e.target.value) void patchShipment({ lc_id: e.target.value }, 'LC linked');
                }}
              >
                <option value="">{openLcs.length ? 'Link an open LC…' : 'No open LCs'}</option>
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
          <dt className="text-xs font-medium text-ink-3">Required documents</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums text-ink-1">
            {doneCount} of {checklistRows.length} ready
          </dd>
          <dd className="mt-0.5 text-xs text-ink-2">{documents.length} file{documents.length === 1 ? '' : 's'} uploaded</dd>
        </Card>
        <Card className="p-4">
          <dt className="text-xs font-medium text-ink-3">Route</dt>
          <dd className="mt-1 truncate text-sm font-semibold text-ink-1" title={`${shipment.port_of_loading ?? '—'} → ${shipment.port_of_discharge ?? '—'}`}>
            {shipment.port_of_loading || '—'} → {shipment.port_of_discharge || '—'}
          </dd>
          <dd className="mt-0.5 truncate text-xs text-ink-2">
            {shipment.po_numbers.length ? (
              <>
                PO <span className="font-mono">{shipment.po_numbers.join(', ')}</span>
              </>
            ) : (
              'No PO numbers'
            )}
          </dd>
        </Card>
      </dl>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <TabsList aria-label="Shipment sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">
            Documents <TabCount>{documents.length}</TabCount>
          </TabsTrigger>
          <TabsTrigger value="discrepancies">
            Discrepancies {open.length > 0 && <TabCount tone={openErrors > 0 ? 'err' : 'neutral'}>{open.length}</TabCount>}
          </TabsTrigger>
          <TabsTrigger value="sheet">Excel sheet</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <Card>
                <CardHeader
                  title="Required documents"
                  description={shipment.lc_number ? `From LC ${shipment.lc_number}` : 'Invoice and packing list (no LC linked)'}
                  action={
                    <Button size="sm" variant="ghost" onClick={() => setTab('documents')}>
                      <UploadCloud className="h-4 w-4" aria-hidden="true" />
                      Upload
                    </Button>
                  }
                />
                <ul className="divide-y divide-line border-t border-line">
                  {checklistRows.map((r) => (
                    <li key={r.label} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      {r.extractableType ? (
                        <span className="flex min-w-0 items-center gap-2.5 text-sm">
                          {r.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-label="Ready" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-ink-3" aria-label="Not ready" />
                          )}
                          <span className="font-medium text-ink-1">{r.label}</span>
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
                          <span className="text-xs text-ink-3">(tick when received)</span>
                        </button>
                      )}
                      <span className="flex items-center gap-2">
                        {r.extractableType ? (
                          r.doc ? (
                            <>
                              <DocStatusChip status={r.doc.status} />
                              <Button asChild size="sm" variant={r.doc.status === 'needs_review' ? 'primary' : 'secondary'}>
                                <Link href={`/documents/${r.doc.id}/review`}>{r.doc.status === 'needs_review' ? 'Review' : 'Open'}</Link>
                              </Button>
                            </>
                          ) : (
                            <>
                              <Badge tone={live ? 'warn' : 'neutral'}>Missing</Badge>
                              <Button size="sm" onClick={() => setTab('documents')}>
                                Upload
                              </Button>
                            </>
                          )
                        ) : (
                          <Badge tone={checklist[r.label] ? 'ok' : 'neutral'}>{checklist[r.label] ? 'Received' : 'Manual check'}</Badge>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <CardHeader
                  title="Open findings"
                  description="Rule checks across the LC, invoice and packing list"
                  action={
                    open.length > 0 ? (
                      <Button size="sm" variant="ghost" onClick={() => setTab('discrepancies')}>
                        View all
                      </Button>
                    ) : undefined
                  }
                />
                {open.length === 0 ? (
                  <div className="border-t border-line px-5 py-4">
                    {documents.some((d) => d.status === 'confirmed') ? (
                      <Banner tone="ok">No problems found. Documents agree with each other and with the LC.</Banner>
                    ) : (
                      <p className="text-sm text-ink-3">Checks run after you confirm the first document.</p>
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
                          <button type="button" onClick={() => setTab('discrepancies')} className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-surface-2/40">
                            <SeverityChip severity={f.severity} prefix={f.rule_id} />
                            <span className="min-w-0 text-sm text-ink-1">{f.title}</span>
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
                  <CardHeader title="Notes" />
                  <p className="whitespace-pre-wrap px-5 pb-5 text-sm leading-relaxed text-ink-2">{shipment.notes}</p>
                </Card>
              )}
              <Card>
                <CardHeader
                  title="Recent activity"
                  action={
                    timeline.length > 6 ? (
                      <Button size="sm" variant="ghost" onClick={() => setTab('activity')}>
                        All
                      </Button>
                    ) : undefined
                  }
                />
                {timeline.length === 0 ? (
                  <p className="px-5 pb-5 text-sm text-ink-3">No activity yet.</p>
                ) : (
                  <ol className="space-y-3 px-5 pb-5">
                    {timeline.slice(0, 6).map((ev) => (
                      <li key={ev.id} className="text-sm">
                        <p className="text-ink-1">{humanizeAuditAction(ev.action)}</p>
                        <time dateTime={ev.created_at} className="text-xs text-ink-3">
                          {formatRelativeDhakaTime(ev.created_at)}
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
              <EmptyState compact title="No activity recorded for this shipment yet." />
            ) : (
              <ol className="divide-y divide-line">
                {timeline.map((ev) => (
                  <li key={ev.id} className="flex flex-col gap-0.5 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-ink-1">{humanizeAuditAction(ev.action)}</span>
                    <time dateTime={ev.created_at} className="shrink-0 text-xs text-ink-3">
                      {formatRelativeDhakaTime(ev.created_at)}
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
              Edit shipment <span className="font-mono">{shipment.reference}</span>
            </>
          }
          size="lg"
        >
          <form id="edit-shipment" onSubmit={handleSaveEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Buyer" htmlFor="e-buyer">
              <Input id="e-buyer" value={edit.buyer} onChange={(e) => setEdit({ ...edit, buyer: e.target.value })} />
            </Field>
            <Field label="Linked LC" htmlFor="e-lc">
              <Select id="e-lc" value={edit.lcId} onChange={(e) => setEdit({ ...edit, lcId: e.target.value })}>
                <option value="">None</option>
                {openLcs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lc_number}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Planned ship date" htmlFor="e-date">
              <Input id="e-date" type="date" value={edit.shipDate} onChange={(e) => setEdit({ ...edit, shipDate: e.target.value })} />
            </Field>
            <Field label="PO numbers" htmlFor="e-pos" hint="Separate with commas">
              <Input id="e-pos" className="font-mono" value={edit.pos} onChange={(e) => setEdit({ ...edit, pos: e.target.value })} />
            </Field>
            <Field label="Port of loading" htmlFor="e-pol">
              <Input id="e-pol" value={edit.pol} onChange={(e) => setEdit({ ...edit, pol: e.target.value })} />
            </Field>
            <Field label="Port of discharge" htmlFor="e-pod">
              <Input id="e-pod" value={edit.pod} onChange={(e) => setEdit({ ...edit, pod: e.target.value })} />
            </Field>
            <Field label="Notes" htmlFor="e-notes" className="sm:col-span-2">
              <Textarea id="e-notes" rows={3} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
              <Button onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={busy}>
                Save changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
