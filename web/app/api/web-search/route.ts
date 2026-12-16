import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/tenancy';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import {
  buildEffectiveQuery,
  executeGoogleTradeSearch,
  type SearchCategory,
} from '@/lib/search/google';
import { readJsonBody } from '@/lib/api/read-json';

const SearchSchema = z.object({
  query: z.string().trim().min(2, 'Enter at least 2 characters to search.').max(240),
  category: z
    .enum(['general', 'hs_code', 'buyer_bank', 'port_notice', 'bgmea_ud'])
    .optional()
    .default('general'),
});

function buildDemoPreview(query: string, category: SearchCategory) {
  const effectiveQuery = buildEffectiveQuery(query, category);
  return {
    provider: 'demo_preview' as const,
    query,
    effectiveQuery,
    category,
    summary:
      `Demo sandbox preview for "${query}" (${category}). Connect GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX or GEMINI_API_KEY in production to run live Google Search queries across HS tariffs, bank SWIFT verification, Chattogram port advisories, and BGMEA circulars.`,
    results: [
      {
        title: `Bangladesh Customs Tariff & HS Code Lookup — ${query}`,
        url: 'https://bangladeshcustoms.gov.bd/',
        displayLink: 'bangladeshcustoms.gov.bd',
        snippet:
          'Official National Board of Revenue (NBR) Bangladesh Customs tariff schedule, HS 6109 / 6203 apparel chapters, and export policy documentation.',
      },
      {
        title: `BGMEA Export Policy & Utilization Declaration (UD) Guidelines`,
        url: 'https://www.bgmea.com.bd/',
        displayLink: 'bgmea.com.bd',
        snippet:
          'Bangladesh Garment Manufacturers and Exporters Association (BGMEA) online UD issuance, amendment rules, and member circulars.',
      },
      {
        title: `Chattogram Port Authority (CPA) Vessel & Container Advisories`,
        url: 'https://cpa.gov.bd/',
        displayLink: 'cpa.gov.bd',
        snippet:
          'Daily berth occupancy, feeder vessel schedule, NCT/CCT container gate cut-offs, and maritime advisories for Chattogram Seaport (BDCGP).',
      },
    ],
  };
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) {
    return NextResponse.json(
      { error: { code: 'unauthorized', message: 'Sign in to run web & trade searches.' } },
      { status: 401 }
    );
  }

  const rateLimited = await enforceRateLimit(ctx.user.id, 'web-search', 30);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return NextResponse.json(
      { error: { code: 'invalid_json', message: 'Invalid JSON request body.' } },
      { status: 400 }
    );
  }

  const parsed = SearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'validation_error',
          message: parsed.error.issues[0]?.message ?? 'Invalid search request.',
        },
      },
      { status: 400 }
    );
  }

  try {
    const result = await executeGoogleTradeSearch(parsed.data.query, parsed.data.category);
    if (result.provider === 'unconfigured') {
      if (await hasDemoSessionCookie()) {
        return NextResponse.json(buildDemoPreview(parsed.data.query, parsed.data.category));
      }
      return NextResponse.json(
        {
          error: {
            code: 'google_search_not_configured',
            message: result.setupHint ?? 'Google Web Search API is not configured yet.',
          },
        },
        { status: 503 }
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: 'google_search_failed',
          message: err instanceof Error ? err.message : 'Google web search failed.',
        },
      },
      { status: 502 }
    );
  }
}
