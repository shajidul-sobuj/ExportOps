import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  hasDemoSessionCookie: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
}));

vi.mock('@/lib/auth/demo', () => ({
  hasDemoSessionCookie: mocks.hasDemoSessionCookie,
}));

import { POST as postWebSearch } from '@/app/api/web-search/route';
import { POST as postOcr } from '@/app/api/ocr/route';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
import { buildEffectiveQuery } from '@/lib/search/google';

const AUTH_CTX = {
  user: { id: 'user-ocr-search-1', email: 'ops@dhaka-rmg.bd' },
  activeCompany: { id: '11111111-1111-4111-8111-111111111111', name: 'Shyamoli Garments Ltd' },
  role: 'member',
};

describe('Google Web Search & Bengali OCR APIs', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_SEARCH_API_KEY;
    delete process.env.GOOGLE_SEARCH_CX;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_SEARCH_MODEL;
    delete process.env.WORKER_URL;
    delete process.env.WORKER_SECRET;

    mocks.getAuthContext.mockResolvedValue(AUTH_CTX);
    mocks.hasDemoSessionCookie.mockResolvedValue(false);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  // --- /api/web-search ---

  it('builds RMG-tailored effective queries per preset category', () => {
    expect(buildEffectiveQuery('6109 cotton', 'hs_code')).toContain('Bangladesh customs tariff');
    expect(buildEffectiveQuery('Commerzbank', 'buyer_bank')).toContain('SWIFT BIC');
    expect(buildEffectiveQuery('NCT berth', 'port_notice')).toContain('Chattogram port');
    expect(buildEffectiveQuery('UD amendment', 'bgmea_ud')).toContain('BGMEA');
    expect(buildEffectiveQuery('EU GSP', 'general')).toBe('EU GSP');
  });

  it('POST /api/web-search returns 401 when unauthenticated', async () => {
    mocks.getAuthContext.mockResolvedValue(null);
    const req = new Request('http://localhost/api/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'HS 6109', category: 'hs_code' }),
    });
    const res = await postWebSearch(req);
    expect(res.status).toBe(401);
  });

  it('POST /api/web-search validates short queries with 400', async () => {
    const req = new Request('http://localhost/api/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'a', category: 'general' }),
    });
    const res = await postWebSearch(req);
    expect(res.status).toBe(400);
  });

  it('POST /api/web-search returns 503 when unconfigured in live mode', async () => {
    const req = new Request('http://localhost/api/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'HS 6109 tariff', category: 'hs_code' }),
    });
    const res = await postWebSearch(req);
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.error.code).toBe('google_search_not_configured');
  });

  it('POST /api/web-search queries Google Custom Search JSON API when configured', async () => {
    process.env.GOOGLE_SEARCH_API_KEY = 'test-cse-key';
    process.env.GOOGLE_SEARCH_CX = 'test-cse-cx';

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              title: 'Bangladesh Customs HS 6109',
              link: 'https://bangladeshcustoms.gov.bd/hs-6109',
              displayLink: 'bangladeshcustoms.gov.bd',
              snippet: 'Cotton T-shirts, knitted or crocheted.',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = new Request('http://localhost/api/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'HS 6109', category: 'hs_code' }),
    });
    const res = await postWebSearch(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.provider).toBe('google_custom_search');
    expect(json.results).toHaveLength(1);
    expect(json.results[0].displayLink).toBe('bangladeshcustoms.gov.bd');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('googleapis.com/customsearch/v1');
  });

  it('POST /api/web-search queries Gemini Google Search Grounding when GEMINI_API_KEY is set', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: 'HS 6109 covers knitted cotton T-shirts (বাংলাদেশ কাস্টমস).' }],
              },
              groundingMetadata: {
                groundingChunks: [
                  {
                    web: {
                      uri: 'https://www.bgmea.com.bd/circulars',
                      title: 'BGMEA Circulars',
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = new Request('http://localhost/api/web-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'UD circular', category: 'bgmea_ud' }),
    });
    const res = await postWebSearch(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.provider).toBe('gemini_search_grounding');
    expect(json.summary).toContain('বাংলাদেশ কাস্টমস');
    expect(json.results[0].url).toBe('https://www.bgmea.com.bd/circulars');
  });

  // --- /api/ocr ---

  it('POST /api/ocr returns 401 when unauthenticated', async () => {
    mocks.getAuthContext.mockResolvedValue(null);
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'image/png' }), 'doc.png');
    form.append('lang', 'eng+ben');

    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    expect(res.status).toBe(401);
  });

  it('POST /api/ocr rejects unsupported language with 400', async () => {
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'image/png' }), 'doc.png');
    form.append('lang', 'fra');

    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error.code).toBe('invalid_language');
  });

  it('POST /api/ocr rejects files whose bytes are not a real PDF/JPEG/PNG/WebP', async () => {
    const form = new FormData();
    form.append('file', new Blob(['MZ fake executable'], { type: 'image/png' }), 'invoice.png');
    form.append('lang', 'eng');
    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error.code).toBe('unsupported_type');
  });

  it('POST /api/ocr returns 503 when worker is unconfigured in live mode', async () => {
    const form = new FormData();
    form.append('file', new Blob([PNG_BYTES], { type: 'image/png' }), 'invoice.png');
    form.append('lang', 'ben');

    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.error.code).toBe('worker_not_configured');
  });

  it('POST /api/ocr blocks expired pilot and paid plans with 403 before forwarding to worker', async () => {
    process.env.WORKER_URL = 'https://worker.exportops.internal';
    process.env.WORKER_SECRET = 'top-secret-worker';
    const fetchMock = vi.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    // Expired pilot -> 403 pilot_expired
    mocks.getAuthContext.mockResolvedValueOnce({
      ...AUTH_CTX,
      activeCompany: {
        ...AUTH_CTX.activeCompany,
        plan: 'pilot',
        plan_expires_at: '2020-01-01T00:00:00.000Z',
      },
    });
    const pilotForm = new FormData();
    pilotForm.append('file', new Blob([PNG_BYTES], { type: 'image/png' }), 'invoice.png');
    pilotForm.append('lang', 'eng+ben');
    const pilotRes = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: pilotForm }));
    const pilotJson = await pilotRes.json();
    expect(pilotRes.status).toBe(403);
    expect(pilotJson.error.code).toBe('pilot_expired');
    expect(fetchMock).not.toHaveBeenCalled();

    // Expired starter past 7-day grace -> 403 plan_expired
    mocks.getAuthContext.mockResolvedValueOnce({
      ...AUTH_CTX,
      activeCompany: {
        ...AUTH_CTX.activeCompany,
        plan: 'starter',
        plan_expires_at: '2020-01-01T00:00:00.000Z',
      },
    });
    const paidForm = new FormData();
    paidForm.append('file', new Blob([PNG_BYTES], { type: 'image/png' }), 'invoice.png');
    paidForm.append('lang', 'eng+ben');
    const paidRes = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: paidForm }));
    const paidJson = await paidRes.json();
    expect(paidRes.status).toBe(403);
    expect(paidJson.error.code).toBe('plan_expired');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('POST /api/ocr proxies multipart file + ben lang to worker and preserves Bengali Unicode', async () => {
    process.env.WORKER_URL = 'https://worker.exportops.internal';
    process.env.WORKER_SECRET = 'top-secret-worker';

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          engine: 'tesseract',
          language: 'eng+ben',
          page_count: 1,
          text: 'শ্যামলী গার্মেন্টস লিমিটেড — Invoice INV-2026-099',
          pages: [{ page: 1, word_count: 7, width: 1200, height: 1600 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      )
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const form = new FormData();
    form.append('file', new Blob([PNG_BYTES], { type: 'image/png' }), 'bangla-invoice.png');
    form.append('lang', 'eng+ben');

    const res = await postOcr(new Request('http://localhost/api/ocr', { method: 'POST', body: form }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.language).toBe('eng+ben');
    expect(json.text).toContain('শ্যামলী গার্মেন্টস লিমিটেড');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://worker.exportops.internal/v1/ocr');
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit)?.headers).toEqual({
      'X-Worker-Secret': 'top-secret-worker',
    });
  });
});
