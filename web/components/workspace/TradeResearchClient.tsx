'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Languages,
  Loader2,
  ScanText,
  Search,
  Ship,
  Sparkles,
  Tag,
  UploadCloud,
  X,
} from 'lucide-react';
import { useToast } from '@/components/domain/ToastContext';
import type { SearchCategory, WebSearchResult } from '@/lib/search/google';

export interface TradeResearchClientProps {
  hasGoogleCse: boolean;
  hasGeminiGrounding: boolean;
  hasOcrWorker: boolean;
  isDemoMode: boolean;
}

type ActiveTab = 'search' | 'ocr';
type OcrLang = 'eng+ben' | 'ben' | 'eng';

interface SearchApiResponse {
  provider:
    | 'google_custom_search'
    | 'gemini_search_grounding'
    | 'combined'
    | 'demo_preview'
    | 'unconfigured';
  query: string;
  effectiveQuery: string;
  category: SearchCategory;
  summary: string | null;
  results: WebSearchResult[];
  error?: { code: string; message: string };
}

interface OcrPageSummary {
  page: number;
  word_count: number;
  width: number;
  height: number;
}

interface OcrApiResponse {
  ok: boolean;
  engine: string;
  language: string;
  page_count: number;
  text: string;
  pages?: OcrPageSummary[];
  error?: { code: string; message: string };
}

const SEARCH_CATEGORIES: Array<{
  id: SearchCategory;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'hs_code', label: 'HS Code & Tariff', hint: 'NBR & EU/US duties', icon: Tag },
  { id: 'buyer_bank', label: 'Buyer / Bank SWIFT', hint: 'BIC & registry check', icon: Building2 },
  { id: 'port_notice', label: 'Port Advisories', hint: 'CPA berth & cut-off', icon: Ship },
  { id: 'bgmea_ud', label: 'BGMEA / BB Circulars', hint: 'UD & export policy', icon: BookOpenCheck },
  { id: 'general', label: 'General Web', hint: 'Open Google search', icon: Globe },
];

const EXAMPLE_QUERIES: Array<{ query: string; category: SearchCategory }> = [
  { query: 'HS 6109 cotton t-shirt EU GSP duty', category: 'hs_code' },
  { query: 'Commerzbank Hamburg SWIFT BIC', category: 'buyer_bank' },
  { query: 'Chattogram NCT vessel berth schedule', category: 'port_notice' },
  { query: 'BGMEA online UD amendment procedure', category: 'bgmea_ud' },
];

const OCR_LANGUAGES: Array<{ id: OcrLang; label: string; sub: string }> = [
  { id: 'eng+ben', label: 'English + বাংলা', sub: 'Mixed RMG & BD forms' },
  { id: 'ben', label: 'বাংলা (ben)', sub: 'Bengali-only documents' },
  { id: 'eng', label: 'English (eng)', sub: 'Commercial invoices & B/L' },
];

function providerBadgeLabel(provider: SearchApiResponse['provider']): string {
  switch (provider) {
    case 'combined':
      return 'Google Custom Search + Gemini Grounding';
    case 'google_custom_search':
      return 'Google Custom Search API';
    case 'gemini_search_grounding':
      return 'Gemini Google Search Grounding';
    case 'demo_preview':
      return 'Demo Sandbox Preview';
    default:
      return 'Unconfigured';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TradeResearchClient({
  hasGoogleCse,
  hasGeminiGrounding,
  hasOcrWorker,
  isDemoMode,
}: TradeResearchClientProps) {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>('search');

  // --- Google Web Search state ---
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('hs_code');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchData, setSearchData] = useState<SearchApiResponse | null>(null);

  // --- Instant OCR state ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrLang, setOcrLang] = useState<OcrLang>('eng+ben');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrData, setOcrData] = useState<OcrApiResponse | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const googleStatus = useMemo(() => {
    if (hasGoogleCse && hasGeminiGrounding) {
      return { label: 'Google CSE + Gemini Live', tone: 'live' as const };
    }
    if (hasGoogleCse) {
      return { label: 'Google Custom Search Live', tone: 'live' as const };
    }
    if (hasGeminiGrounding) {
      return { label: 'Gemini Grounding Live', tone: 'live' as const };
    }
    if (isDemoMode) {
      return { label: 'Google Search · Demo Mode', tone: 'demo' as const };
    }
    return { label: 'Google Search · Setup Needed', tone: 'warn' as const };
  }, [hasGoogleCse, hasGeminiGrounding, isDemoMode]);

  const ocrStatus = useMemo(() => {
    if (hasOcrWorker) {
      return { label: 'Tesseract EN + বাংলা Live', tone: 'live' as const };
    }
    if (isDemoMode) {
      return { label: 'Tesseract OCR · Demo Mode', tone: 'demo' as const };
    }
    return { label: 'OCR Worker · Setup Needed', tone: 'warn' as const };
  }, [hasOcrWorker, isDemoMode]);

  async function runSearch(nextQuery: string, nextCategory: SearchCategory) {
    const trimmed = nextQuery.trim();
    if (trimmed.length < 2) {
      setSearchError('Enter at least 2 characters to search.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/web-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, category: nextCategory }),
      });
      const json = (await res.json()) as SearchApiResponse;
      if (!res.ok) {
        setSearchError(json.error?.message ?? `Search failed (HTTP ${res.status}).`);
        setSearchData(null);
        return;
      }
      setSearchData(json);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Network error running web search.');
    } finally {
      setSearching(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(query, category);
  }

  function handleExampleClick(example: { query: string; category: SearchCategory }) {
    setQuery(example.query);
    setCategory(example.category);
    void runSearch(example.query, example.category);
  }

  function handleSelectFile(file: File | null) {
    if (!file) return;
    setOcrFile(file);
    setOcrError(null);
  }

  async function executeOcr(targetFile: File, targetLang: OcrLang) {
    setOcrLoading(true);
    setOcrError(null);
    try {
      const form = new FormData();
      form.append('file', targetFile, targetFile.name);
      form.append('lang', targetLang);

      const res = await fetch('/api/ocr', {
        method: 'POST',
        body: form,
      });
      const json = (await res.json()) as OcrApiResponse;
      if (!res.ok) {
        setOcrError(json.error?.message ?? `OCR failed (HTTP ${res.status}).`);
        setOcrData(null);
        return;
      }
      setOcrData(json);
      notify(`OCR complete (${json.language}) · ${json.page_count} page(s)`, 'success');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Network error running OCR.');
    } finally {
      setOcrLoading(false);
    }
  }

  async function handleRunOcr() {
    if (!ocrFile) {
      setOcrError('Select a PDF, PNG, JPEG, or WebP document first.');
      return;
    }
    await executeOcr(ocrFile, ocrLang);
  }

  async function handleDemoSampleOcr() {
    // 1x1 PNG sample payload for quick sandbox testing
    const pngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2,
      0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 8, 215, 99, 248, 255, 255, 63, 0, 5,
      254, 2, 254, 167, 53, 129, 132, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    const sample = new File([pngBytes], 'bangla-invoice-sample.png', { type: 'image/png' });
    setOcrFile(sample);
    await executeOcr(sample, ocrLang);
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied to clipboard`, 'success');
    } catch {
      notify('Could not copy to clipboard', 'error');
    }
  }

  function downloadOcrTxt() {
    if (!ocrData?.text) return;
    const blob = new Blob([ocrData.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const baseName = (ocrFile?.name || 'exportops-ocr').replace(/\.[^.]+$/, '');
    link.href = url;
    link.download = `${baseName}-${ocrData.language}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    notify('UTF-8 OCR text downloaded', 'info');
  }

  const totalOcrWords = useMemo(() => {
    if (!ocrData) return 0;
    if (ocrData.pages && ocrData.pages.length > 0) {
      return ocrData.pages.reduce((sum, p) => sum + (p.word_count || 0), 0);
    }
    return ocrData.text.trim() ? ocrData.text.trim().split(/\s+/).length : 0;
  }, [ocrData]);

  return (
    <div className="space-y-6">
      {/* Page Header & Engine Status */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Export Intelligence &amp; Document Reader</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-1">
            Trade Research &amp; Instant OCR
          </h1>
          <p className="text-sm text-ink-3 max-w-2xl">
            Run Google web searches for HS tariffs, SWIFT banks, port notices, and BGMEA circulars —
            or extract Unicode text from English &amp; Bengali (<span className="font-bengali">বাংলা</span>) export documents using self-hosted Tesseract OCR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {[googleStatus, ocrStatus].map((st) => (
            <span
              key={st.label}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                st.tone === 'live'
                  ? 'bg-[#41B784]/12 border-[#41B784]/35 text-[#165144] dark:text-[#D2E3AA]'
                  : st.tone === 'demo'
                    ? 'bg-surface-2 border-line-strong text-ink-2'
                    : 'bg-[#EFC352]/12 border-[#EFC352]/40 text-amber-800 dark:text-[#EFC352]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  st.tone === 'live'
                    ? 'bg-[#41B784]'
                    : st.tone === 'demo'
                      ? 'bg-[#41B784]/80'
                      : 'bg-[#EFC352]'
                }`}
              />
              <span>{st.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Research and OCR tools"
        className="inline-flex p-1 rounded-xl bg-surface-2 border border-line gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'search'}
          onClick={() => setActiveTab('search')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'search'
              ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
              : 'text-ink-2 hover:text-ink-1'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Google Web &amp; Trade Search</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ocr'}
          onClick={() => setActiveTab('ocr')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'ocr'
              ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
              : 'text-ink-2 hover:text-ink-1'
          }`}
        >
          <ScanText className="w-4 h-4" />
          <span>
            Instant OCR Reader (EN + <span className="font-bengali">বাংলা</span>)
          </span>
        </button>
      </div>

      {/* TAB 1: GOOGLE WEB & TRADE SEARCH */}
      {activeTab === 'search' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-surface-1 border border-line p-5 sm:p-6 space-y-4">
            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search HS codes, buyer bank SWIFT, Chattogram port advisories, BGMEA circulars..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-surface-2 border border-line-strong text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/40 dark:focus:ring-[#41B784]/40"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-ink-3 hover:text-ink-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm transition-colors disabled:opacity-60 shrink-0"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Search Google</span>
                  </>
                )}
              </button>
            </form>

            {/* Category Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {SEARCH_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#D2E3AA]/45 dark:bg-[#41B784]/15 border-[#165144]/35 dark:border-[#41B784]/45 text-[#165144] dark:text-[#D2E3AA]'
                        : 'bg-surface-2/60 border-line hover:border-line-strong text-ink-2 hover:text-ink-1'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{cat.label}</div>
                      <div className="text-[11px] opacity-75 truncate">{cat.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Example Queries */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                Quick lookups:
              </span>
              {EXAMPLE_QUERIES.map((ex) => (
                <button
                  key={ex.query}
                  type="button"
                  onClick={() => handleExampleClick(ex)}
                  className="text-xs px-2.5 py-1 rounded-full bg-surface-2 hover:bg-[#D2E3AA]/35 dark:hover:bg-[#41B784]/15 border border-line text-ink-2 hover:text-ink-1 transition-colors"
                >
                  {ex.query}
                </button>
              ))}
            </div>
          </div>

          {/* Search Error */}
          {searchError && (
            <div
              role="alert"
              className="rounded-xl border border-[#DD5555]/40 bg-[#DD5555]/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-[#DD5555] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Search unavailable</div>
                <div className="text-xs mt-0.5 opacity-90">{searchError}</div>
              </div>
            </div>
          )}

          {/* Search Results */}
          {searchData && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-1 border border-line font-medium text-ink-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784]" />
                    {providerBadgeLabel(searchData.provider)}
                  </span>
                  <span>
                    Effective query:{' '}
                    <code className="font-mono text-ink-2 bg-surface-2 px-1.5 py-0.5 rounded">
                      {searchData.effectiveQuery}
                    </code>
                  </span>
                </div>
                <span>{searchData.results.length} source(s)</span>
              </div>

              {searchData.summary && (
                <div className="rounded-2xl bg-surface-1 border border-[#165144]/25 dark:border-[#41B784]/35 p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#165144] dark:text-[#41B784]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Grounded Trade Summary</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyToClipboard(searchData.summary ?? '', 'Summary')}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-2/80 border border-line text-ink-2 hover:text-ink-1 transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="text-sm text-ink-1 whitespace-pre-line leading-relaxed font-bengali">
                    {searchData.summary}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                {searchData.results.length === 0 ? (
                  <div className="rounded-2xl bg-surface-1 border border-line p-8 text-center text-sm text-ink-3">
                    No matching web results found. Try broadening your query or switching to General Web.
                  </div>
                ) : (
                  searchData.results.map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-2xl bg-surface-1 hover:bg-surface-2/70 border border-line hover:border-[#165144]/40 dark:hover:border-[#41B784]/40 p-4 sm:p-5 transition-all block"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-mono text-[#165144] dark:text-[#41B784] truncate">
                            {item.displayLink}
                          </div>
                          <h3 className="text-base font-semibold text-ink-1 group-hover:text-[#165144] dark:group-hover:text-[#41B784] transition-colors">
                            {item.title}
                          </h3>
                          <p className="text-sm text-ink-2 leading-relaxed line-clamp-3">
                            {item.snippet}
                          </p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-ink-3 group-hover:text-[#165144] dark:group-hover:text-[#41B784] shrink-0 mt-1 transition-colors" />
                      </div>
                    </a>
                  ))
                )}
              </div>
            </div>
          )}

          {!searchData && !searchError && !searching && (
            <div className="rounded-2xl bg-surface-1 border border-line border-dashed p-8 text-center space-y-2">
              <Globe className="w-8 h-8 text-[#165144] dark:text-[#41B784] mx-auto opacity-80" />
              <div className="text-sm font-semibold text-ink-1">
                Ready for Google Web &amp; Trade Intelligence
              </div>
              <p className="text-xs text-ink-3 max-w-md mx-auto">
                Pick a preset above or click a quick lookup to verify HS codes, buyer issuing banks,
                port congestion notices, or Bangladesh Bank &amp; BGMEA circulars.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INSTANT OCR READER (EN + BENGALI) */}
      {activeTab === 'ocr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Control Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-surface-1 border border-line p-5 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-3">
                <Languages className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                <span>Tesseract OCR Language Pack</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {OCR_LANGUAGES.map((opt) => {
                  const selected = ocrLang === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOcrLang(opt.id)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                        selected
                          ? 'bg-[#D2E3AA]/45 dark:bg-[#41B784]/15 border-[#165144]/40 dark:border-[#41B784]/50 text-[#165144] dark:text-[#D2E3AA]'
                          : 'bg-surface-2/60 border-line hover:border-line-strong text-ink-2'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold font-bengali">{opt.label}</div>
                        <div className="text-[11px] opacity-80">{opt.sub}</div>
                      </div>
                      <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-1 border border-line text-ink-2">
                        {opt.id}
                      </code>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* File Dropzone */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                Document Upload (PDF, PNG, JPG, WebP)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleSelectFile(e.dataTransfer.files?.[0] ?? null);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all ${
                  dragActive
                    ? 'border-[#165144] dark:border-[#41B784] bg-[#D2E3AA]/25 dark:bg-[#41B784]/10'
                    : 'border-line-strong hover:border-[#165144]/50 dark:hover:border-[#41B784]/50 bg-surface-2/50'
                }`}
              >
                <UploadCloud className="w-7 h-7 mx-auto text-[#165144] dark:text-[#41B784] mb-2" />
                <div className="text-sm font-semibold text-ink-1">
                  Drop export document or click to browse
                </div>
                <div className="text-xs text-ink-3 mt-1">
                  PDF, JPEG, PNG, or WebP · max 10 MB · UTF-8 Bengali preserved
                </div>
              </div>

              {ocrFile && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-2 border border-line text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
                    <span className="font-medium text-ink-1 truncate">{ocrFile.name}</span>
                    <span className="text-ink-3 shrink-0">({formatBytes(ocrFile.size)})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOcrFile(null)}
                    aria-label="Remove selected file"
                    className="p-1 rounded text-ink-3 hover:text-ink-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleRunOcr()}
                disabled={ocrLoading || !ocrFile}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm transition-colors disabled:opacity-50"
              >
                {ocrLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Reading Document ({ocrLang})...</span>
                  </>
                ) : (
                  <>
                    <ScanText className="w-4 h-4" />
                    <span>Extract Text (Tesseract OCR)</span>
                  </>
                )}
              </button>

              {isDemoMode && (
                <button
                  type="button"
                  onClick={() => void handleDemoSampleOcr()}
                  disabled={ocrLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-2/80 border border-line-strong text-xs font-semibold text-ink-1 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                  <span>Try Instant Sample (<span className="font-bengali">বাংলা</span> + EN Invoice)</span>
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-line text-[11px] text-ink-3 leading-relaxed">
              Powered by self-hosted FastAPI Tesseract OCR (<code className="font-mono">POST /api/ocr</code> →{' '}
              <code className="font-mono">worker /v1/ocr</code>) with <code className="font-mono">tesseract-ocr-eng</code> &amp;{' '}
              <code className="font-mono">tesseract-ocr-ben</code> packs.
            </div>
          </div>

          {/* Right Output Panel */}
          <div className="lg:col-span-7 rounded-2xl bg-surface-1 border border-line p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-ink-1">Extracted UTF-8 Text</h2>
                <p className="text-xs text-ink-3">
                  Bengali Unicode &amp; English export fields preserved exactly as printed.
                </p>
              </div>
              {ocrData && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(ocrData.text, 'OCR text')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-2/80 border border-line text-xs font-semibold text-ink-1 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={downloadOcrTxt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-2/80 border border-line text-xs font-semibold text-ink-1 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.txt</span>
                  </button>
                </div>
              )}
            </div>

            {ocrError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DD5555]/40 bg-[#DD5555]/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-[#DD5555] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">OCR extraction error</div>
                  <div className="text-xs mt-0.5 opacity-90">{ocrError}</div>
                </div>
              </div>
            )}

            {ocrData ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#41B784]/12 border border-[#41B784]/35 text-[#165144] dark:text-[#D2E3AA] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ocrData.engine}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-surface-2 border border-line text-ink-2 font-mono">
                    lang={ocrData.language}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-surface-2 border border-line text-ink-2">
                    {ocrData.page_count} page(s)
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-surface-2 border border-line text-ink-2">
                    {totalOcrWords} word(s)
                  </span>
                </div>

                <textarea
                  readOnly
                  value={ocrData.text}
                  rows={14}
                  aria-label="Extracted OCR text"
                  className="w-full rounded-xl bg-surface-2 border border-line p-4 text-sm text-ink-1 leading-relaxed font-bengali focus:outline-none resize-y"
                />

                {ocrData.pages && ocrData.pages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {ocrData.pages.map((p) => (
                      <div
                        key={p.page}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-surface-2 border border-line text-ink-3 font-mono"
                      >
                        Page {p.page}: {p.word_count} words ({p.width}×{p.height}px)
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-surface-2/40 border border-line border-dashed p-10 text-center space-y-2">
                <ScanText className="w-8 h-8 text-[#165144] dark:text-[#41B784] mx-auto opacity-80" />
                <div className="text-sm font-semibold text-ink-1">No document scanned yet</div>
                <p className="text-xs text-ink-3 max-w-sm mx-auto">
                  Upload any scanned Commercial Invoice, Packing List, EXP form, or Bengali customs notice on the left to extract clean UTF-8 text instantly.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
