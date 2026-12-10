/**
 * Google Web Search & Trade Intelligence Service.
 *
 * Supports two official Google search backends (no fake live data):
 *  1. Google Custom Search JSON API (Programmable Search Engine):
 *     requires GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX.
 *  2. Gemini Google Search Grounding (Google AI / Vertex REST API):
 *     requires GEMINI_API_KEY (returns grounded summary + cited web URLs).
 */

export type SearchCategory =
  | 'general'
  | 'hs_code'
  | 'buyer_bank'
  | 'port_notice'
  | 'bgmea_ud';

export interface WebSearchResult {
  title: string;
  url: string;
  displayLink: string;
  snippet: string;
}

export interface WebSearchResponse {
  provider: 'google_custom_search' | 'gemini_search_grounding' | 'combined' | 'unconfigured';
  query: string;
  effectiveQuery: string;
  category: SearchCategory;
  summary: string | null;
  results: WebSearchResult[];
  setupHint?: string;
}

export function buildEffectiveQuery(query: string, category: SearchCategory): string {
  const clean = query.trim();
  switch (category) {
    case 'hs_code':
      return `${clean} HS code Bangladesh customs tariff duty`;
    case 'buyer_bank':
      return `${clean} SWIFT BIC issuing bank company registry`;
    case 'port_notice':
      return `${clean} Chattogram port vessel schedule congestion notice`;
    case 'bgmea_ud':
      return `${clean} BGMEA BKMEA Bangladesh Bank export circular`;
    default:
      return clean;
  }
}

function safeDisplayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

async function queryGoogleCustomSearch(
  effectiveQuery: string,
  apiKey: string,
  cx: string,
  limit = 8
): Promise<WebSearchResult[]> {
  const params = new URLSearchParams({
    key: apiKey,
    cx,
    q: effectiveQuery,
    num: String(Math.min(10, Math.max(1, limit))),
  });
  const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params.toString()}`, {
    method: 'GET',
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Custom Search HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    items?: Array<{
      title?: string;
      link?: string;
      displayLink?: string;
      snippet?: string;
    }>;
  };
  return (data.items ?? [])
    .filter((item) => item.link && item.title)
    .map((item) => ({
      title: String(item.title),
      url: String(item.link),
      displayLink: String(item.displayLink || safeDisplayHost(String(item.link))),
      snippet: String(item.snippet || '').trim(),
    }));
}

async function queryGeminiSearchGrounding(
  effectiveQuery: string,
  apiKey: string,
  model: string
): Promise<{ summary: string | null; results: WebSearchResult[] }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const promptText = `You are an export trade compliance research assistant for Bangladesh garment (RMG) exporters. Provide a concise, factual summary (max 5 bullet points, preserve Bengali terms if relevant) for: ${effectiveQuery}`;

  let usedGrounding = true;
  let res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      tools: [{ google_search: {} }],
    }),
    signal: AbortSignal.timeout(18_000),
  });

  // Free-tier Gemini keys may return 429 for live Google Search Grounding; gracefully fall back to standard model summary
  if (res.status === 429) {
    usedGrounding = false;
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
      }),
      signal: AbortSignal.timeout(18_000),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };

  const cand = json.candidates?.[0];
  const rawSummary =
    cand?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('\n')
      .trim() || null;
  const summary =
    rawSummary && !usedGrounding
      ? `${rawSummary}\n\n(Note: Live Google Search Grounding quota is unavailable on this free-tier key; enable billing or add GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX for live web URL citations.)`
      : rawSummary;

  const seen = new Set<string>();
  const results: WebSearchResult[] = [];
  for (const chunk of cand?.groundingMetadata?.groundingChunks ?? []) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    results.push({
      title: title || safeDisplayHost(uri),
      url: uri,
      displayLink: safeDisplayHost(uri),
      snippet: 'Cited web source from Google Search Grounding.',
    });
  }

  return { summary, results };
}

export async function executeGoogleTradeSearch(
  query: string,
  category: SearchCategory = 'general'
): Promise<WebSearchResponse> {
  const effectiveQuery = buildEffectiveQuery(query, category);
  const cseKey = process.env.GOOGLE_SEARCH_API_KEY?.trim() || '';
  const cseCx = process.env.GOOGLE_SEARCH_CX?.trim() || '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const geminiModel = process.env.GEMINI_SEARCH_MODEL?.trim() || 'gemini-3.5-flash-lite';

  const hasCse = Boolean(cseKey && cseCx);
  const hasGemini = Boolean(geminiKey);

  if (!hasCse && !hasGemini) {
    return {
      provider: 'unconfigured',
      query: query.trim(),
      effectiveQuery,
      category,
      summary: null,
      results: [],
      setupHint:
        'Configure GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX (Google Programmable Search Engine) or GEMINI_API_KEY (Google Search Grounding) in web/.env.local to enable live web search.',
    };
  }

  let cseResults: WebSearchResult[] = [];
  let geminiSummary: string | null = null;
  let geminiResults: WebSearchResult[] = [];

  const tasks: Promise<void>[] = [];
  if (hasCse) {
    tasks.push(
      queryGoogleCustomSearch(effectiveQuery, cseKey, cseCx).then((r) => {
        cseResults = r;
      })
    );
  }
  if (hasGemini) {
    tasks.push(
      queryGeminiSearchGrounding(effectiveQuery, geminiKey, geminiModel).then((g) => {
        geminiSummary = g.summary;
        geminiResults = g.results;
      })
    );
  }

  const settled = await Promise.allSettled(tasks);
  const allRejected = settled.every((s) => s.status === 'rejected');
  if (allRejected) {
    const firstErr = settled.find((s) => s.status === 'rejected');
    throw firstErr && firstErr.status === 'rejected'
      ? firstErr.reason
      : new Error('Google web search request failed.');
  }

  // Merge deduplicated results (prefer rich CSE snippets first, append Gemini grounding links)
  const seenUrls = new Set<string>();
  const merged: WebSearchResult[] = [];
  for (const r of [...cseResults, ...geminiResults]) {
    if (seenUrls.has(r.url)) continue;
    seenUrls.add(r.url);
    merged.push(r);
  }

  const provider: WebSearchResponse['provider'] =
    hasCse && hasGemini
      ? 'combined'
      : hasCse
        ? 'google_custom_search'
        : 'gemini_search_grounding';

  return {
    provider,
    query: query.trim(),
    effectiveQuery,
    category,
    summary: geminiSummary,
    results: merged,
  };
}
