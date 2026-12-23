import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { detectMimeFromMagicBytes, MAX_UPLOAD_BYTES } from '@/lib/documents/constants';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  requireCompanyAuth: vi.fn(),
  writeAuditLog: vi.fn(),
  getMonthlyUsage: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock('@/lib/auth/tenancy', () => ({
  requireCompanyAuth: mocks.requireCompanyAuth,
  writeAuditLog: mocks.writeAuditLog,
}));

vi.mock('@/lib/usage', () => ({
  getMonthlyUsage: mocks.getMonthlyUsage,
}));

import { POST as uploadUrlPost } from '@/app/api/documents/upload-url/route';
import { POST as processDocPost } from '@/app/api/documents/[id]/process/route';

const COMPANY = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alpha Garments Ltd',
  legal_name: null,
  country: 'BD',
  plan: 'pilot' as const,
  plan_expires_at: '2027-01-30T00:00:00Z',
  created_at: '2026-12-01T00:00:00Z',
};

const USER = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'rafiq@alpha.bd' };
const SHIPMENT_ID = '22222222-2222-4222-8222-222222222222';
const DOC_ID = '33333333-3333-4333-8333-333333333333';

function makeReq(url: string, body?: unknown) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Magic-byte file validation helper', () => {
  it('identifies PDF, JPEG, PNG, and WebP and rejects spoofed bytes', () => {
    expect(detectMimeFromMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(
      'application/pdf'
    );
    expect(detectMimeFromMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(
      detectMimeFromMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe('image/png');
    expect(
      detectMimeFromMagicBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])
      )
    ).toBe('image/webp');
    expect(detectMimeFromMagicBytes(new TextEncoder().encode('<html>not a pdf</html>'))).toBeNull();
  });
});

describe('Day 2 Document upload-url and process API routes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      WORKER_URL: 'https://worker.exportops.test',
      WORKER_SECRET: 'worker-secret-test-value',
    };
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: COMPANY, role: 'member' },
    });
    mocks.getMonthlyUsage.mockResolvedValue({ docs_processed: 0, shipments_created: 0 });
    mocks.writeAuditLog.mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('POST /api/documents/upload-url rejects files > 10 MB or disallowed MIME types', async () => {
    const bigRes = await uploadUrlPost(
      makeReq('http://localhost/api/documents/upload-url', {
        shipment_id: SHIPMENT_ID,
        doc_type: 'invoice',
        filename: 'huge.pdf',
        mime_type: 'application/pdf',
        size_bytes: MAX_UPLOAD_BYTES + 1,
      })
    );
    expect(bigRes.status).toBe(400);

    const badMimeRes = await uploadUrlPost(
      makeReq('http://localhost/api/documents/upload-url', {
        shipment_id: SHIPMENT_ID,
        doc_type: 'invoice',
        filename: 'script.exe',
        mime_type: 'application/x-msdownload',
        size_bytes: 1024,
      })
    );
    expect(badMimeRes.status).toBe(400);
  });

  it('POST /api/documents/upload-url creates UUID storage path and returns signed upload URL', async () => {
    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'shipments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: SHIPMENT_ID }, error: null }),
                }),
              }),
            }),
          };
        }
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        };
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          createSignedUploadUrl: vi.fn().mockResolvedValue({
            data: { signedUrl: 'https://storage.supabase.co/upload/signed', token: 'tok-1' },
            error: null,
          }),
        }),
      },
    });

    const res = await uploadUrlPost(
      makeReq('http://localhost/api/documents/upload-url', {
        shipment_id: SHIPMENT_ID,
        doc_type: 'invoice',
        filename: '../../evil-name.pdf',
        mime_type: 'application/pdf',
        size_bytes: 2048,
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.upload_url).toBe('https://storage.supabase.co/upload/signed');
    expect(json.storage_path).toMatch(
      new RegExp(`^${COMPANY.id}/[0-9a-f-]{36}/original\\.pdf$`)
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'document.upload_init' })
    );
  });

  it('POST /api/documents/[id]/process rejects spoofed magic bytes with 400 and marks failed', async () => {
    const updateEq2 = vi.fn().mockResolvedValue({ error: null });
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const updateFn = vi.fn().mockReturnValue({ eq: updateEq1 });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: DOC_ID,
                  company_id: COMPANY.id,
                  status: 'uploaded',
                  storage_path: `${COMPANY.id}/${DOC_ID}/original.pdf`,
                  doc_type: 'invoice',
                },
                error: null,
              }),
            }),
          }),
        }),
        update: updateFn,
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          download: vi.fn().mockResolvedValue({
            data: new Blob(['<html>fake pdf</html>']),
            error: null,
          }),
        }),
      },
    });

    const res = await processDocPost(makeReq(`http://localhost/api/documents/${DOC_ID}/process`), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error.code).toBe('invalid_file_type');
    expect(updateFn).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
  });

  it('POST /api/documents/[id]/process validates magic bytes, enqueues job via service role, and kicks worker', async () => {
    const updateEq2 = vi.fn().mockResolvedValue({ error: null });
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const updateFn = vi.fn().mockReturnValue({ eq: updateEq1 });
    const jobInsert = vi.fn().mockResolvedValue({ error: null });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'processing_jobs') {
          return { insert: jobInsert };
        }
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      }),
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: DOC_ID,
                  company_id: COMPANY.id,
                  status: 'uploaded',
                  storage_path: `${COMPANY.id}/${DOC_ID}/original.pdf`,
                  doc_type: 'invoice',
                },
                error: null,
              }),
            }),
          }),
        }),
        update: updateFn,
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          download: vi.fn().mockResolvedValue({
            data: new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])]),
            error: null,
          }),
        }),
      },
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ accepted: true }), { status: 202 })
    );

    const res = await processDocPost(makeReq(`http://localhost/api/documents/${DOC_ID}/process`), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    const json = await res.json();

    expect(res.status).toBe(202);
    expect(json).toEqual({ accepted: true, status: 'queued' });
    expect(jobInsert).toHaveBeenCalledWith({
      company_id: COMPANY.id,
      document_id: DOC_ID,
      status: 'queued',
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://worker.exportops.test/v1/process',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Worker-Secret': 'worker-secret-test-value' }),
      })
    );
    expect(mocks.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'document.queued', entityId: DOC_ID })
    );
  });

  it('POST /api/documents/[id]/process treats duplicate active job (23505) as idempotent and survives kick failure', async () => {
    const updateEq2 = vi.fn().mockResolvedValue({ error: null });
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const updateFn = vi.fn().mockReturnValue({ eq: updateEq1 });
    const jobInsert = vi
      .fn()
      .mockResolvedValue({ error: { code: '23505', message: 'duplicate key value' } });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn().mockReturnValue({ insert: jobInsert }),
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: DOC_ID,
                  company_id: COMPANY.id,
                  status: 'queued',
                  storage_path: `${COMPANY.id}/${DOC_ID}/original.pdf`,
                  doc_type: 'invoice',
                },
                error: null,
              }),
            }),
          }),
        }),
        update: updateFn,
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          download: vi.fn().mockResolvedValue({
            data: new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])]),
            error: null,
          }),
        }),
      },
    });

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('worker restarting'));

    const res = await processDocPost(makeReq(`http://localhost/api/documents/${DOC_ID}/process`), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    const json = await res.json();

    expect(res.status).toBe(202);
    expect(json).toEqual({ accepted: true, status: 'queued' });
    expect(jobInsert).toHaveBeenCalledTimes(1);
  });

  it('blocks upload-url and process with 403 plan_expired when paid tier is past 7-day grace', async () => {
    const expiredCompany = {
      ...COMPANY,
      plan: 'starter' as const,
      plan_expires_at: new Date(Date.now() - 8 * 86_400_000).toISOString(),
    };
    mocks.requireCompanyAuth.mockResolvedValue({
      ok: true,
      ctx: { user: USER, activeCompany: expiredCompany, role: 'member' },
    });

    const uploadRes = await uploadUrlPost(
      makeReq('http://localhost/api/documents/upload-url', {
        shipment_id: SHIPMENT_ID,
        doc_type: 'invoice',
        filename: 'inv.pdf',
        mime_type: 'application/pdf',
        size_bytes: 1024,
      })
    );
    expect(uploadRes.status).toBe(403);
    expect((await uploadRes.json()).error.code).toBe('plan_expired');

    const processRes = await processDocPost(makeReq(`http://localhost/api/documents/${DOC_ID}/process`), {
      params: Promise.resolve({ id: DOC_ID }),
    });
    expect(processRes.status).toBe(403);
    expect((await processRes.json()).error.code).toBe('plan_expired');
  });
});
