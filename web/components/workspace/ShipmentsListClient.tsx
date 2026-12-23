'use client';

import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Globe2, LayoutList, PackagePlus, Plus, Search, Ship, X } from 'lucide-react';
import { ShipmentStatusChip } from '@/components/domain/StatusChip';
import { LazyExportRouteMap as ExportRouteMap, LazyVesselTelemetryView as VesselTelemetryView } from '@/components/workspace/LazyMaps';
import { Badge, Button, Card, Dot, EmptyState, Input, PageHeader, Table, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { SegmentedControl } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { daysUntilDhaka, deadlineTone, formatDaysLeft, formatDhakaDate, todayDhakaIso } from '@/lib/format';
import { hasBengali } from '@/lib/discrepancies/labels';
import { sanitizeCsvCell } from '@/lib/security/csv';
import {
  filterAndSortShipments,
  matchesShipmentFilter,
  SHIPMENT_FILTERS,
  type ShipmentFilter,
  type ShipmentListRow,
  type SortKey,
} from '@/lib/shipments/list-filter';

export type { ShipmentFilter, ShipmentListRow };

type ViewMode = 'table' | 'map' | 'vessel';
const PAGE_SIZE = 25;
const FILTERS = SHIPMENT_FILTERS;
const matchesFilter = matchesShipmentFilter;
const FILTER_KEYS: Record<ShipmentFilter, MessageKey> = {
  all: 'filter.all',
  errors: 'ships.filter_errors',
  missing: 'ships.filter_missing',
  draft: 'status.shipment.draft',
  in_progress: 'status.shipment.in_progress',
  ready_to_ship: 'status.shipment.ready_to_ship',
  shipped: 'status.shipment.shipped',
  closed: 'status.shipment.closed',
};

function SortHeader({
  label,
  k,
  sort,
  dir,
  onSort,
  numeric,
}: {
  label: string;
  k: SortKey;
  sort: SortKey;
  dir: 'asc' | 'desc';
  onSort: (k: SortKey) => void;
  numeric?: boolean;
}) {
  const active = sort === k;
  return (
    <Th numeric={numeric} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 uppercase hover:text-ink-1">
        {label}
        {active && (dir === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden="true" /> : <ArrowDown className="h-3 w-3" aria-hidden="true" />)}
      </button>
    </Th>
  );
}

function Findings({ s }: { s: ShipmentListRow }) {
  const { tn } = useLanguage();
  if (s.open_errors === 0 && s.open_warnings === 0) return <span className="text-ink-3">—</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {s.open_errors > 0 && <Badge tone="err" size="sm">{tn('count.errors', s.open_errors)}</Badge>}
      {s.open_warnings > 0 && <Badge tone="warn" size="sm">{tn('count.warnings', s.open_warnings)}</Badge>}
    </span>
  );
}

export default function ShipmentsListClient({
  initialShipments,
  initialFilter = 'all',
}: {
  initialShipments: ShipmentListRow[];
  initialFilter?: ShipmentFilter;
}) {
  const router = useRouter();
  const { t, tn, locale } = useLanguage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [view, setView] = useState<ViewMode>('table');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ShipmentFilter>(initialFilter);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<SortKey>('ship_date');
  const [dir, setDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => setPage(1), [query, filter, from, to, sort, dir]);

  function changeFilter(next: ShipmentFilter) {
    setFilter(next);
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    if (next === 'all') params.delete('filter');
    else params.set('filter', next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : (pathname ?? '/shipments'), { scroll: false });
  }

  function onSort(k: SortKey) {
    if (sort === k) setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSort(k);
      setDir(k === 'findings' || k === 'created' ? 'desc' : 'asc');
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of FILTERS) c[f.id] = initialShipments.filter((s) => matchesFilter(s, f.id)).length;
    return c;
  }, [initialShipments]);

  const filtered = useMemo(
    () => filterAndSortShipments(initialShipments, { query, filter, from, to, sort, dir }),
    [initialShipments, query, filter, from, to, sort, dir]
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;
  const hasActiveFilters = query !== '' || filter !== 'all' || from !== '' || to !== '';

  function handleExportCsv() {
    const headers = ['Reference', 'Buyer', 'PO Numbers', 'LC', 'Port of Loading', 'Port of Discharge', 'Planned Ship Date', 'Status', 'Open Errors', 'Open Warnings', 'Docs Confirmed', 'Docs Total'];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...filtered.map((s) =>
        [s.reference, s.buyer_name ?? '', s.po_numbers.join('; '), s.lc_number ?? '', s.port_of_loading ?? '', s.port_of_discharge ?? '', s.planned_ship_date ?? '', s.status, s.open_errors, s.open_warnings, s.docs_confirmed, s.docs_total]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exportops-shipments-${todayDhakaIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const header = (
    <PageHeader
      title={t('ships.title')}
      description={tn('count.shipments', initialShipments.length)}
      actions={
        <>
          <Button onClick={handleExportCsv} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t('action.export_csv')}
          </Button>
          <Button asChild variant="primary">
            <Link href="/shipments/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('nav.new_shipment')}
            </Link>
          </Button>
        </>
      }
    />
  );

  if (initialShipments.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <Card>
          <EmptyState
            icon={PackagePlus}
            title={t('ships.empty_title')}
            description={t('ships.empty_desc')}
            action={
              <Button asChild variant="primary">
                <Link href="/shipments/new">{t('ships.create_first')}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}

      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="space-y-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <Input
                type="search"
                inputSize="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('ships.search_placeholder')}
                aria-label={t('ships.search_label')}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto">
                <span className="col-span-2 text-xs text-ink-3 sm:col-span-1">{t('ships.ship_date')}</span>
                <Input type="date" inputSize="sm" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t('ships.date_from')} className="sm:w-[9.5rem]" />
                <Input type="date" inputSize="sm" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t('ships.date_to')} className="sm:w-[9.5rem]" />
              </div>
              <SegmentedControl
                label={t('ships.view')}
                value={view}
                onChange={setView}
                options={[
                  { value: 'table', label: t('ships.view_table'), icon: LayoutList },
                  { value: 'map', label: t('ships.view_map'), icon: Globe2 },
                  { value: 'vessel', label: t('ships.view_vessel'), icon: Ship },
                ]}
              />
            </div>
          </div>
          <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label={t('filter.label_status')}>
            {FILTERS.map((f) => {
              const activeF = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={activeF}
                  onClick={() => changeFilter(f.id)}
                  className={cn(
                    'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
                    activeF ? 'border-brand bg-brand text-brand-fg' : 'border-line bg-surface-1 text-ink-2 hover:bg-surface-2 hover:text-ink-1'
                  )}
                >
                  {t(FILTER_KEYS[f.id])}
                  <span className={cn('tabular-nums', activeF ? 'opacity-80' : 'text-ink-3')}>{counts[f.id]}</span>
                </button>
              );
            })}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFrom('');
                  setTo('');
                  changeFilter('all');
                }}
                className="ml-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium text-ink-3 hover:text-ink-1"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t('action.clear')}
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState compact title={t('ships.no_match')} action={<Button size="sm" onClick={() => { setQuery(''); setFrom(''); setTo(''); changeFilter('all'); }}>{t('ships.clear_filters')}</Button>} />
        ) : view === 'table' ? (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <THead className="border-t-0">
                  <tr>
                    <SortHeader label={t('dash.col_reference')} k="reference" sort={sort} dir={dir} onSort={onSort} />
                    <Th>{t('dash.col_buyer')}</Th>
                    <Th>{t('ships.col_lc')}</Th>
                    <SortHeader label={t('dash.col_ship_date')} k="ship_date" sort={sort} dir={dir} onSort={onSort} numeric />
                    <Th>{t('dash.col_status')}</Th>
                    <SortHeader label={t('dash.col_findings')} k="findings" sort={sort} dir={dir} onSort={onSort} />
                    <Th numeric>{t('ships.col_documents')}</Th>
                  </tr>
                </THead>
                <TBody>
                  {pageRows.map((s) => {
                    const days = daysUntilDhaka(s.planned_ship_date);
                    const live = s.status !== 'shipped' && s.status !== 'closed';
                    return (
                      <Tr key={s.id} className="cursor-pointer" onClick={() => router.push(`/shipments/${s.id}`)}>
                        <Td>
                          <Link href={`/shipments/${s.id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-sm font-medium text-ink-1 hover:text-brand hover:underline">
                            {s.reference}
                          </Link>
                        </Td>
                        <Td
                          className={cn('max-w-[240px] truncate', hasBengali(s.buyer_name) && 'font-bengali leading-relaxed')}
                          title={s.buyer_name ?? undefined}
                        >
                          {s.buyer_name ?? '—'}
                        </Td>
                        <Td className="whitespace-nowrap font-mono text-xs">{s.lc_number ?? <span className="font-sans text-ink-3">{t('ships.not_linked')}</span>}</Td>
                        <Td numeric className="whitespace-nowrap">
                          <div>{formatDhakaDate(s.planned_ship_date)}</div>
                          {live && s.planned_ship_date && (
                            <div className="mt-0.5 inline-flex items-center justify-end gap-1.5 text-xs text-ink-3">
                              <Dot tone={deadlineTone(days)} />
                              {formatDaysLeft(days, locale)}
                            </div>
                          )}
                        </Td>
                        <Td><ShipmentStatusChip status={s.status} /></Td>
                        <Td><Findings s={s} /></Td>
                        <Td numeric>
                          <span className="text-ink-1">{s.docs_confirmed}</span>
                          <span className="text-ink-3">{t('ships.confirmed_of', { total: s.docs_total })}</span>
                          {live && (s.missing_docs?.length ?? 0) > 0 && (
                            <div className="mt-0.5 text-xs text-warn">{t('ships.missing', { list: s.missing_docs!.join(', ') })}</div>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            </div>

            {/* Phone cards */}
            <ul className="divide-y divide-line md:hidden">
              {pageRows.map((s) => {
                const days = daysUntilDhaka(s.planned_ship_date);
                const live = s.status !== 'shipped' && s.status !== 'closed';
                return (
                  <li key={s.id}>
                    <Link href={`/shipments/${s.id}`} className="block space-y-1.5 px-4 py-3.5 hover:bg-surface-2/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-sm font-medium text-ink-1">{s.reference}</span>
                        <ShipmentStatusChip status={s.status} />
                      </div>
                      <p className={cn('truncate text-sm text-ink-2', hasBengali(s.buyer_name) && 'font-bengali leading-relaxed')}>{s.buyer_name ?? '—'}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          {live && <Dot tone={deadlineTone(days)} />}
                          {formatDhakaDate(s.planned_ship_date)}
                          {live && s.planned_ship_date ? ` · ${formatDaysLeft(days, locale)}` : ''}
                        </span>
                        <span className="tabular-nums">{t('ships.docs_short', { confirmed: s.docs_confirmed, total: s.docs_total })}</span>
                        {(s.open_errors > 0 || s.open_warnings > 0) && <Findings s={s} />}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Pagination */}
            <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-3 sm:px-5">
              <span className="tabular-nums">
                {t('ships.range', { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, filtered.length), total: filtered.length })}
              </span>
              <div className="flex items-center gap-1">
                <Button size="icon-sm" variant="ghost" aria-label={t('ships.prev_page')} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
                <span className="tabular-nums px-1">
                  {t('ships.page_of', { page, total: pageCount })}
                </span>
                <Button size="icon-sm" variant="ghost" aria-label={t('ships.next_page')} disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        ) : view === 'map' ? (
          <div className="grid lg:grid-cols-[300px_1fr]">
            <ul className="max-h-[560px] divide-y divide-line overflow-y-auto border-b border-line lg:border-b-0 lg:border-r">
              {filtered.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    aria-pressed={selected?.id === s.id}
                    className={cn('w-full space-y-1 px-4 py-3 text-left transition-colors', selected?.id === s.id ? 'bg-brand-soft/30 dark:bg-brand/10' : 'hover:bg-surface-2/50')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-sm font-medium text-ink-1">{s.reference}</span>
                      <Findings s={s} />
                    </div>
                    <p className="truncate text-xs text-ink-3">
                      {s.port_of_loading ?? '—'} → {s.port_of_discharge ?? '—'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
            {selected && (
              <div className="min-w-0 space-y-3 p-4">
                <ExportRouteMap
                  embedded
                  portOfLoading={selected.port_of_loading}
                  portOfDischarge={selected.port_of_discharge}
                  status={selected.status}
                  openErrors={selected.open_errors}
                  reference={selected.reference}
                  daysLeft={daysUntilDhaka(selected.planned_ship_date)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-ink-2">
                    <span className="font-mono font-medium text-ink-1">{selected.reference}</span> · {selected.buyer_name ?? '—'} · {t('ships.ships_on', { date: formatDhakaDate(selected.planned_ship_date) })}
                  </p>
                  <Button asChild size="sm">
                    <Link href={`/shipments/${selected.id}`}>{t('ships.open_shipment')}</Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4">
            <VesselTelemetryView shipments={filtered} selectedId={selected?.id} onSelectId={setSelectedId} />
          </div>
        )}
      </Card>
    </div>
  );
}
