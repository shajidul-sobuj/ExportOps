import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
}));

import { GET as searchWorkspace } from '@/app/api/search/route';
import { sanitizeSearchQuery } from '@/lib/search';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';

describe('Global Cmd+K Search API (/api/search)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: { id: 'u1', email: 'ops@alpha.bd' },
        activeCompany: { id: COMPANY_ID, name: 'Alpha Garments Ltd' },
        role: 'member',
      },
    });
  });

  it('sanitizes PostgREST filter punctuation and LIKE wildcards', () => {
    expect(sanitizeSearchQuery('  LC-2026,()%*\\ 0457  ')).toBe('LC-2026 0457');
    expect(sanitizeSearchQuery('   ')).toBe('');
  });

  it('rejects unauthenticated requests via requireCompanyAuth', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: { code: 'unauthorized' } }, { status: 401 }),
    });

    const res = await searchWorkspace(new NextRequest('http://localhost/api/search?q=LC'));
    expect(res.status).toBe(401);
  });

  it('returns empty buckets without hitting DB for blank query', async () => {
    const res = await searchWorkspace(new NextRequest('http://localhost/api/search?q='));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.results).toEqual({ shipments: [], lcs: [], bonds: [] });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('queries company-scoped shipments, LCs, and bonds in parallel', async () => {
    const tableResults: Record<string, unknown[]> = {
      shipments: [{ id: 's1', reference: 'SAMPLE-SHIP-002', buyer_name: 'Northwind', status: 'in_progress' }],
      lcs: [{ id: 'l1', lc_number: 'LC-2026-0457', applicant_name: 'Northwind', status: 'open' }],
      bond_entries: [{ id: 'b1', reference_no: 'SAMPLE-UD-001', kind: 'ud', issuer: 'BGMEA', status: 'open' }],
    };

    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => ({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            or: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: tableResults[table] ?? [], error: null }),
              }),
            }),
          }),
        }),
      })),
    });

    const res = await searchWorkspace(new NextRequest('http://localhost/api/search?q=SAMPLE'));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.results.shipments).toHaveLength(1);
    expect(json.results.lcs).toHaveLength(1);
    expect(json.results.bonds).toHaveLength(1);
  });
});
