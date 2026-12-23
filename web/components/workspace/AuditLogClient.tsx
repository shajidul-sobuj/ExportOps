'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  RotateCw,
  X,
} from 'lucide-react';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  Label,
  Select,
  Skeleton,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '@/components/ui';
import { useLanguage } from '@/components/domain/LanguageContext';
import { formatDhakaDateTime, todayDhakaIso } from '@/lib/format';
import { humanizeAction, humanizeEntity } from '@/lib/audit/labels';
import {
  AUDIT_ACTION_PREFIX_OPTIONS,
  AUDIT_DEFAULT_LIMIT,
  AUDIT_ENTITY_OPTIONS,
  type AuditLogItem,
} from '@/lib/audit/query';
import { cn } from '@/lib/utils';

interface AuditLogClientProps {
  initialItems: AuditLogItem[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
}

interface FilterState {
  action: string;
  entity: string;
  from: string;
  to: string;
}

const EMPTY_FILTERS: FilterState = {
  action: '',
  entity: '',
  from: '',
  to: '',
};

function buildApiQueryString(
  filters: FilterState,
  opts: { cursor?: string | null; format?: 'json' | 'csv'; locale?: string }
): string {
  const params = new URLSearchParams();
  if (filters.action.trim()) params.set('action', filters.action.trim());
  if (filters.entity) params.set('entity', filters.entity);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (opts.format === 'csv') {
    params.set('format', 'csv');
    if (opts.locale) params.set('locale', opts.locale);
  } else {
    params.set('limit', String(AUDIT_DEFAULT_LIMIT));
    if (opts.cursor) params.set('cursor', opts.cursor);
  }
  return params.toString();
}

export default function AuditLogClient({
  initialItems,
  initialNextCursor,
  initialHasMore,
}: AuditLogClientProps) {
  const { t, tn, locale } = useLanguage();
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [items, setItems] = useState<AuditLogItem[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const activeCursor = cursorStack[cursorStack.length - 1] ?? null;
  const pageNumber = cursorStack.length;
  const hasFilters = Boolean(
    filters.action.trim() || filters.entity || filters.from || filters.to
  );

  const fetchPage = useCallback(
    async (nextFilters: FilterState, cursor: string | null, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const qs = buildApiQueryString(nextFilters, { cursor, format: 'json' });
        const res = await fetch(`/api/audit-log?${qs}`, {
          credentials: 'same-origin',
          signal,
        });
        const body = (await res.json().catch(() => null)) as
          | {
              items?: AuditLogItem[];
              next_cursor?: string | null;
              has_more?: boolean;
              error?: { message?: string };
            }
          | null;

        if (!res.ok) {
          setError(body?.error?.message || t('audit.load_failed'));
          return;
        }

        setItems(Array.isArray(body?.items) ? body.items : []);
        setNextCursor(body?.next_cursor ?? null);
        setHasMore(Boolean(body?.has_more));
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError(t('audit.load_failed'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetchPage(filters, activeCursor, controller.signal);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, activeCursor, fetchPage]);

  function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setExportError(null);
    setCursorStack([null]);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function clearFilters() {
    setExportError(null);
    setCursorStack([null]);
    setFilters(EMPTY_FILTERS);
  }

  function handleNextPage() {
    if (!hasMore || !nextCursor || loading) return;
    setCursorStack((prev) => [...prev, nextCursor]);
  }

  function handlePrevPage() {
    if (cursorStack.length <= 1 || loading) return;
    setCursorStack((prev) => prev.slice(0, -1));
  }

  async function handleExportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const qs = buildApiQueryString(filters, { format: 'csv', locale });
      const res = await fetch(`/api/audit-log?${qs}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setExportError(body?.error?.message || t('audit.export_failed'));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `exportops-audit-log-${todayDhakaIso()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(t('audit.export_failed'));
    } finally {
      setExporting(false);
    }
  }

  return (
    <Card>
      <CardHeader
        icon={<History className="h-4 w-4 text-brand" aria-hidden="true" />}
        title={t('audit.title')}
        description={t('audit.csv_cap_note')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void fetchPage(filters, activeCursor)}
              disabled={loading}
              aria-label={t('action.refresh')}
            >
              <RotateCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
              <span className="hidden sm:inline">{t('action.refresh')}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleExportCsv()}
              loading={exporting}
              disabled={exporting}
            >
              {!exporting && <Download className="h-3.5 w-3.5 text-brand" aria-hidden="true" />}
              <span>{exporting ? t('audit.exporting') : t('audit.export_csv')}</span>
            </Button>
          </div>
        }
      />

      <CardBody className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="audit-action-filter" className="text-xs text-ink-2">
              {t('audit.filter_action')}
            </Label>
            <Input
              id="audit-action-filter"
              inputSize="sm"
              list="audit-action-prefixes"
              value={filters.action}
              onChange={(e) => updateFilter('action', e.target.value)}
              placeholder={t('audit.filter_action_ph')}
            />
            <datalist id="audit-action-prefixes">
              {AUDIT_ACTION_PREFIX_OPTIONS.map((prefix) => (
                <option key={prefix} value={`${prefix}.`} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="audit-entity-filter" className="text-xs text-ink-2">
              {t('audit.filter_entity')}
            </Label>
            <Select
              id="audit-entity-filter"
              inputSize="sm"
              value={filters.entity}
              onChange={(e) => updateFilter('entity', e.target.value)}
            >
              <option value="">{t('audit.all_entities')}</option>
              {AUDIT_ENTITY_OPTIONS.map((entity) => (
                <option key={entity} value={entity}>
                  {humanizeEntity(entity, locale)}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="audit-from-filter" className="text-xs text-ink-2">
              {t('audit.filter_from')}
            </Label>
            <Input
              id="audit-from-filter"
              type="date"
              inputSize="sm"
              className="font-mono tabular-nums"
              value={filters.from}
              onChange={(e) => updateFilter('from', e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="audit-to-filter" className="text-xs text-ink-2">
              {t('audit.filter_to')}
            </Label>
            <Input
              id="audit-to-filter"
              type="date"
              inputSize="sm"
              className="font-mono tabular-nums"
              value={filters.to}
              onChange={(e) => updateFilter('to', e.target.value)}
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-end">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('audit.clear_filters')}</span>
            </Button>
          </div>
        )}

        {exportError && (
          <Banner tone="err">{exportError}</Banner>
        )}
      </CardBody>

      {error ? (
        <ErrorState
          title={t('state.error_title')}
          description={error}
          onRetry={() => void fetchPage(filters, activeCursor)}
        />
      ) : loading && items.length === 0 ? (
        <div className="space-y-2 border-t border-line px-5 py-6" role="status" aria-label={t('state.loading')}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-9 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="border-t border-line">
          <EmptyState
            icon={History}
            title={t('audit.empty_title')}
            description={hasFilters ? t('audit.empty_filtered') : t('audit.empty_desc')}
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  {t('audit.clear_filters')}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className={cn(loading && 'opacity-65 transition-opacity')}>
          <div className="hidden md:block">
            <Table aria-label={t('audit.title')}>
              <THead>
                <Tr>
                  <Th>{t('audit.col_time')}</Th>
                  <Th>{t('audit.col_actor')}</Th>
                  <Th>{t('audit.col_action')}</Th>
                  <Th>{t('audit.col_entity')}</Th>
                  <Th>{t('audit.col_details')}</Th>
                </Tr>
              </THead>
              <TBody>
                {items.map((item) => {
                  const isGenericActor =
                    item.actor.kind === 'support' ||
                    item.actor.kind === 'former_member' ||
                    item.actor.kind === 'system';
                  const actorPrimary =
                    item.actor.kind === 'support'
                      ? t('audit.support_actor')
                      : item.actor.kind === 'former_member'
                        ? t('audit.former_member_actor')
                        : item.actor.kind === 'system'
                          ? t('audit.system_actor')
                          : item.actor.name ||
                            item.actor.email ||
                            (item.actor.id ? item.actor.id.slice(0, 8) : t('audit.system_actor'));
                  const actorSecondary =
                    !isGenericActor && item.actor.name && item.actor.email
                      ? item.actor.email
                      : null;
                  return (
                    <Tr key={item.id}>
                      <Td className="font-mono text-xs tabular-nums text-ink-2 whitespace-nowrap">
                        {formatDhakaDateTime(item.created_at)}
                      </Td>
                      <Td className="min-w-[160px]">
                        <div className="font-medium text-ink-1">{actorPrimary}</div>
                        {actorSecondary && (
                          <div className="font-mono text-[11px] text-ink-3 truncate max-w-[220px]" title={actorSecondary}>
                            {actorSecondary}
                          </div>
                        )}
                      </Td>
                      <Td className="min-w-[200px]">
                        <div
                          className={cn(
                            'font-medium text-ink-1',
                            locale === 'bn' && 'font-bengali leading-relaxed'
                          )}
                        >
                          {humanizeAction(item.action, locale)}
                        </div>
                        <div className="font-mono text-[11px] text-ink-3">{item.action}</div>
                      </Td>
                      <Td className="whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone="neutral">
                            <span className={cn(locale === 'bn' && 'font-bengali leading-relaxed')}>
                              {humanizeEntity(item.entity, locale)}
                            </span>
                          </Badge>
                          {item.entity_id && (
                            <span
                              className="font-mono text-[11px] text-ink-3 tabular-nums"
                              title={item.entity_id}
                            >
                              {item.entity_id.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      </Td>
                      <Td className="max-w-xs">
                        {item.details_preview ? (
                          <span
                            className="block truncate font-mono text-xs text-ink-3"
                            title={item.details_preview}
                          >
                            {item.details_preview}
                          </span>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </div>

          <ul className="divide-y divide-line border-t border-line md:hidden">
            {items.map((item) => {
              const actorPrimary =
                item.actor.kind === 'support'
                  ? t('audit.support_actor')
                  : item.actor.kind === 'former_member'
                    ? t('audit.former_member_actor')
                    : item.actor.kind === 'system'
                      ? t('audit.system_actor')
                      : item.actor.name ||
                        item.actor.email ||
                        (item.actor.id ? item.actor.id.slice(0, 8) : t('audit.system_actor'));
              return (
                <li key={item.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className={cn('text-sm font-medium text-ink-1', locale === 'bn' && 'font-bengali leading-relaxed')}>
                        {humanizeAction(item.action, locale)}
                      </p>
                      <p className="font-mono text-[11px] text-ink-3">{item.action}</p>
                    </div>
                    <Badge tone="neutral" size="sm">
                      <span className={cn(locale === 'bn' && 'font-bengali leading-relaxed')}>
                        {humanizeEntity(item.entity, locale)}
                      </span>
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-ink-3">
                    <span className="truncate font-medium text-ink-2">{actorPrimary}</span>
                    <time dateTime={item.created_at} className="font-mono tabular-nums">
                      {formatDhakaDateTime(item.created_at)}
                    </time>
                  </div>
                  {item.details_preview && (
                    <p className="truncate font-mono text-[11px] text-ink-3" title={item.details_preview}>
                      {item.details_preview}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <CardFooter className="flex-wrap justify-between gap-3">
        <p className="text-xs tabular-nums text-ink-3">
          {tn('audit.showing_count', items.length)}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handlePrevPage}
            disabled={pageNumber <= 1 || loading}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('audit.prev_page')}</span>
          </Button>
          <span className="px-2 text-xs font-medium tabular-nums text-ink-2">
            {t('audit.page_label', { page: pageNumber })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleNextPage}
            disabled={!hasMore || !nextCursor || loading}
          >
            <span>{t('audit.next_page')}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
