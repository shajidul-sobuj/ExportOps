import { describe, expect, it } from 'vitest';
import { matchesDocStatusFilter, parseDocStatusFilter } from '@/lib/documents/hub-filter';

describe('documents hub status filter', () => {
  it('groups uploaded, queued and processing under "reading"', () => {
    expect(matchesDocStatusFilter('queued', 'reading')).toBe(true);
    expect(matchesDocStatusFilter('processing', 'reading')).toBe(true);
    expect(matchesDocStatusFilter('needs_review', 'reading')).toBe(false);
  });

  it('matches exact statuses and "all"', () => {
    expect(matchesDocStatusFilter('failed', 'failed')).toBe(true);
    expect(matchesDocStatusFilter('confirmed', 'failed')).toBe(false);
    expect(matchesDocStatusFilter('confirmed', 'all')).toBe(true);
  });

  it('parses ?status= safely', () => {
    expect(parseDocStatusFilter('needs_review')).toBe('needs_review');
    expect(parseDocStatusFilter('drop table')).toBe('all');
    expect(parseDocStatusFilter(['failed'])).toBe('all');
  });
});
