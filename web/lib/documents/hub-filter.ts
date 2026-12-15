import type { DocStatus } from '@/lib/documents/constants';

export type StatusFilter = 'all' | 'needs_review' | 'reading' | 'confirmed' | 'failed';

export const DOC_STATUS_FILTERS: StatusFilter[] = ['all', 'needs_review', 'reading', 'confirmed', 'failed'];

/** 'reading' groups uploaded / queued / processing documents. */
export function matchesDocStatusFilter(status: DocStatus, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'reading') return status === 'uploaded' || status === 'queued' || status === 'processing';
  return status === filter;
}

export function parseDocStatusFilter(value: unknown): StatusFilter {
  return DOC_STATUS_FILTERS.includes(value as StatusFilter) ? (value as StatusFilter) : 'all';
}
