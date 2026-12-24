import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  checkRateLimit,
  checkSharedRateLimit,
  enforceRateLimit,
  RATE_LIMIT_UPLOAD_PROCESS,
  resetRateLimiterForTests,
} from '@/lib/security/rate-limit';
import { sanitizeCsvCell } from '@/lib/security/csv';

const mocks = vi.hoisted(() => ({
  requireCompanyAuth: vi.fn(),
  createAdminClient: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { POST as deleteCompanyPost } from '@/app/api/company/delete/route';

const COMPANY = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha Garments Ltd',
  legal_name: null,
  country: 'BD',
  plan: 'pilot' as const,
  plan_expires_at: '2027-01-30T00:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
};
const USER = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'owner@alpha.bd' };

describe('Day 9 Security Hardening: Rate Limiter, CSV Sanitizer & Company Delete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimiterForTests();
  });

  it('enforces per-user sliding window rate limits and resets after 60s', () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < RATE_LIMIT_UPLOAD_PROCESS; i += 1) {
      expect(checkRateLimit('upload:user1', RATE_LIMIT_UPLOAD_PROCESS, start).allowed).toBe(true);
    }
    expect(checkRateLimit('upload:user1', RATE_LIMIT_UPLOAD_PROCESS, start + 1000).allowed).toBe(
      false
    );
    expect(checkRateLimit('upload:user1', RATE_LIMIT_UPLOAD_PROCESS, start + 61_000).allowed).toBe(
      true
    );
  });

  describe('shared limiter (Postgres rate_limit_hit)', () => {
    const env = { ...process.env };
    beforeEach(() => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';
    });
    afterEach(() => {
      process.env = { ...env };
    });

    it('uses the database verdict across instances and returns 429 when exhausted', async () => {
      const rpc = vi.fn().mockResolvedValue({ data: [{ allowed: false, remaining: 0, reset_at: 'x' }], error: null });
      mocks.createAdminClient.mockReturnValue({ rpc });
      const res = await enforceRateLimit('user-1', 'ocr', 20);
      expect(rpc).toHaveBeenCalledWith('rate_limit_hit', { p_key: 'ocr:user-1', p_limit: 20, p_window_seconds: 60 });
      expect(res?.status).toBe(429);
    });

    it('allows the request when the database says so', async () => {
      mocks.createAdminClient.mockReturnValue({
        rpc: vi.fn().mockResolvedValue({ data: [{ allowed: true, remaining: 19 }], error: null }),
      });
      expect(await checkSharedRateLimit('ocr:user-2', 20)).toEqual({ allowed: true, remaining: 19, shared: true });
      expect(await enforceRateLimit('user-2', 'ocr', 20)).toBeNull();
    });

    it('falls back to the in-memory window if the database call fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      mocks.createAdminClient.mockReturnValue({
        rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'function does not exist' } }),
      });
      const first = await checkSharedRateLimit('ocr:user-3', 1);
      const second = await checkSharedRateLimit('ocr:user-3', 1);
      expect(first).toEqual({ allowed: true, remaining: 0, shared: false });
      expect(second.allowed).toBe(false);
    });

    it('stays in memory when the service role is not configured (demo / local)', async () => {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const res = await checkSharedRateLimit('ocr:user-4', 5);
      expect(res.shared).toBe(false);
      expect(mocks.createAdminClient).not.toHaveBeenCalled();
    });
  });

  it('always double-quotes CSV cells, escapes quotes, and neutralizes formula triggers (including after leading whitespace/newlines or tab/CR)', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(sanitizeCsvCell('+1+2')).toBe(`"'+1+2"`);
    expect(sanitizeCsvCell('-100')).toBe(`"'-100"`);
    expect(sanitizeCsvCell('@SUM(A1:A5)')).toBe(`"'@SUM(A1:A5)"`);
    expect(sanitizeCsvCell('   =SUM(A1:A5)')).toBe(`"'   =SUM(A1:A5)"`);
    expect(sanitizeCsvCell('\n=1+1')).toBe(`"'\n=1+1"`);
    expect(sanitizeCsvCell('\r\n+2+2')).toBe(`"'\r\n+2+2"`);
    expect(sanitizeCsvCell(' \t\n -10')).toBe(`"' \t\n -10"`);
    expect(sanitizeCsvCell('  @cmd')).toBe(`"'  @cmd"`);
    expect(sanitizeCsvCell('\tplain')).toBe(`"'\tplain"`);
    expect(sanitizeCsvCell('\rplain')).toBe(`"'\rplain"`);
    expect(sanitizeCsvCell('Sample Garments Ltd')).toBe('"Sample Garments Ltd"');
    expect(sanitizeCsvCell('Say "hi", ok')).toBe('"Say ""hi"", ok"');
    expect(sanitizeCsvCell(null)).toBe('""');
    expect(sanitizeCsvCell(undefined)).toBe('""');
    expect(sanitizeCsvCell('')).toBe('""');
  });

  it('POST /api/company/delete verifies confirm_name, removes Storage prefix, and cascades delete', async () => {
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'owner' },
    });

    const wrongRes = await deleteCompanyPost(
      new NextRequest('http://localhost/api/company/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_name: 'Wrong Name' }),
      })
    );
    expect(wrongRes.status).toBe(400);

    const removeSpy = vi.fn().mockResolvedValue({ error: null });
    const listSpy = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ name: 'doc-1', id: null }] })
      .mockResolvedValueOnce({ data: [{ name: 'original.pdf', id: 'obj-1' }] })
      // post-purge verification: prefix is empty
      .mockResolvedValueOnce({ data: [], error: null });
    const deleteEqSpy = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      storage: {
        from: vi.fn().mockReturnValue({ list: listSpy, remove: removeSpy }),
      },
      from: vi.fn().mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: deleteEqSpy }),
      }),
    });

    const okRes = await deleteCompanyPost(
      new NextRequest('http://localhost/api/company/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_name: COMPANY.name }),
      })
    );

    expect(okRes.status).toBe(200);
    expect(removeSpy).toHaveBeenCalledWith([`${COMPANY.id}/doc-1/original.pdf`]);
    expect(deleteEqSpy).toHaveBeenCalledWith('id', COMPANY.id);
  });
});
