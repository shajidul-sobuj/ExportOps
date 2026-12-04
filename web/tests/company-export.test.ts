import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  enforceRateLimit: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/security/rate-limit', () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  RATE_LIMIT_MUTATION: { limit: 60, windowMs: 60_000 },
}));

import { GET as exportCompanyData } from '@/app/api/company/export/route';
import { translate } from '@/lib/i18n/translations';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';

function buildTableMock(rowsByTable: Record<string, { data: unknown[] | null; error: unknown }>) {
  return {
    from: vi.fn((table: string) => {
      const result = rowsByTable[table] ?? { data: [], error: null };
      const chain = {
        select: vi.fn(),
        eq: vi.fn(),
        order: vi.fn(),
        limit: vi.fn(),
        then: (resolve: (val: unknown) => void) => resolve(result),
      };
      chain.select.mockReturnValue(chain);
      chain.eq.mockReturnValue(chain);
      chain.order.mockReturnValue(chain);
      chain.limit.mockResolvedValue(result);
      return chain;
    }),
  };
}

describe('Company Data Export API (GET /api/company/export)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enforceRateLimit.mockReturnValue(null);
    mocks.writeAuditLog.mockResolvedValue(undefined);
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: {
        user: { id: 'u-owner', email: 'owner@dhaka-apparel.bd' },
        activeCompany: {
          id: COMPANY_ID,
          name: 'Dhaka Apparel Exports Ltd',
          legal_name: 'Dhaka Apparel Exports Limited',
          country: 'BD',
          plan: 'growth',
        },
        role: 'owner',
      },
    });
  });

  it('rejects non-admin/member roles via requireCompanyAuth', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: { code: 'forbidden' } }, { status: 403 }),
    });

    const res = await exportCompanyData();
    expect(res.status).toBe(403);
    expect(mocks.requireCompanyAuth).toHaveBeenCalledWith({ roles: ['owner', 'admin'] });
  });

  it('enforces rate limiting before querying the database', async () => {
    mocks.enforceRateLimit.mockReturnValue(
      NextResponse.json({ error: { code: 'rate_limited' } }, { status: 429 })
    );

    const res = await exportCompanyData();
    expect(res.status).toBe(429);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('returns downloadable company JSON archive and logs company.export audit event', async () => {
    mocks.createClient.mockResolvedValue(
      buildTableMock({
        shipments: { data: [{ id: 's1', reference: 'SHP-001', buyer_name: 'Nordic' }], error: null },
        lcs: { data: [{ id: 'l1', lc_number: 'LC-2026-0457', amount: '125000.00' }], error: null },
        bond_entries: { data: [{ id: 'b1', reference_no: 'UD-001' }], error: null },
        bond_utilizations: { data: [], error: null },
        documents: { data: [{ id: 'd1', doc_type: 'lc', original_filename: 'lc.pdf' }], error: null },
        discrepancies: { data: [{ id: 'f1', rule_id: 'R01', severity: 'error' }], error: null },
        alerts: { data: [], error: null },
        audit_log: { data: [{ id: 'a1', action: 'shipment.created' }], error: null },
      })
    );

    const res = await exportCompanyData();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Content-Disposition')).toMatch(
      /^attachment; filename="exportops-dhaka-apparel-exports-ltd-\d{4}-\d{2}-\d{2}\.json"$/
    );

    const body = await res.json();
    expect(body.company.id).toBe(COMPANY_ID);
    expect(body.counts).toEqual({
      shipments: 1,
      lcs: 1,
      bond_entries: 1,
      documents: 1,
      discrepancies: 1,
    });
    expect(body.shipments).toHaveLength(1);
    expect(body.audit_log).toHaveLength(1);
    expect(mocks.writeAuditLog).toHaveBeenCalledWith({
      companyId: COMPANY_ID,
      userId: 'u-owner',
      action: 'company.export',
      entity: 'company',
      entityId: COMPANY_ID,
    });
  });

  it('returns 500 export_failed when a primary table query errors', async () => {
    mocks.createClient.mockResolvedValue(
      buildTableMock({
        shipments: { data: null, error: { message: 'db down' } },
      })
    );

    const res = await exportCompanyData();
    const json = await res.json();
    expect(res.status).toBe(500);
    expect(json.error.code).toBe('export_failed');
  });
});

describe('Bilingual UI translations (EN / বাংলা)', () => {
  it('translates English and Bengali keys accurately and preserves Unicode', () => {
    expect(translate('en', 'nav.dashboard')).toBe('Control Tower');
    expect(translate('bn', 'nav.dashboard')).toBe('কন্ট্রোল টাওয়ার');
    expect(translate('bn', 'nav.shipments')).toBe('শিপমেন্ট');
    expect(translate('bn', 'nav.bonds')).toBe('এলসি ও বন্ড');
  });

  it('falls back to key name for unknown translation keys', () => {
    expect(translate('en', 'unknown.key')).toBe('unknown.key');
    expect(translate('bn', 'unknown.key')).toBe('unknown.key');
  });
});
