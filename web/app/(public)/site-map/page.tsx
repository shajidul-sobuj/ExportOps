import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { SITE_DIRECTORY, searchPublicSite } from '@/lib/site-search';

export const metadata: Metadata = {
  title: 'Sitemap',
  description: 'Browse all public ExportOps pages, compliance rules (R01–R28), pricing, and help guides.',
  alternates: { canonical: '/site-map' },
};

const CATEGORIES = ['Product', 'Help & Compliance', 'Account & Legal'] as const;

export default async function SiteMapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? '').trim();
  const results = query ? searchPublicSite(query) : [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1">
          Sitemap
        </h1>
        <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
          Browse every public page on ExportOps or search guides, plans, FAQs, and rules R01–R28.
        </p>
      </div>

      {/* Site search form */}
      <form
        role="search"
        action="/site-map"
        method="get"
        className="rounded-2xl border border-line bg-surface-1 p-5 space-y-2.5"
      >
        <label htmlFor="sitemap-search" className="block text-sm font-semibold text-ink-1">
          Search this site
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="sitemap-search"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Search rules (e.g. R13), pricing, Bengali OCR, or privacy"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-2 border border-line-strong text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 focus:border-[#165144] dark:focus:border-[#41B784]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-sm font-semibold transition-colors shrink-0"
          >
            Search
          </button>
        </div>
      </form>

      {/* Live search results when a query is present */}
      {query && (
        <section aria-labelledby="search-results-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="search-results-heading" className="text-lg font-bold font-display text-ink-1">
              Search results for “{query}” ({results.length})
            </h2>
            <Link
              href="/site-map"
              className="text-xs font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
            >
              Clear search
            </Link>
          </div>

          {results.length > 0 ? (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface-1">
              {results.map((item) => (
                <li key={`${item.kind}-${item.href}`} className="p-4 sm:p-5">
                  <Link
                    href={item.href}
                    className="group block space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-surface-2 border border-line px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-2">
                        {item.kind}
                      </span>
                      <span className="text-sm font-semibold text-[#165144] dark:text-[#41B784] group-hover:underline underline-offset-4">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                      {item.description}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-line bg-surface-1 p-5 text-sm text-ink-2">
              No matching pages or compliance rules found for “{query}”. Try keywords like{' '}
              <span className="font-mono text-ink-1">pricing</span>,{' '}
              <span className="font-mono text-ink-1">OCR</span>,{' '}
              <span className="font-mono text-ink-1">R01</span>, or browse the directory below.
            </div>
          )}
        </section>
      )}

      {/* Full directory grouped by category */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {CATEGORIES.map((category) => {
          const items = SITE_DIRECTORY.filter((entry) => entry.category === category);
          return (
            <section
              key={category}
              aria-labelledby={`sitemap-cat-${category.toLowerCase().replace(/[^a-z]+/g, '-')}`}
              className="rounded-2xl border border-line bg-surface-1 p-5 space-y-4"
            >
              <h2
                id={`sitemap-cat-${category.toLowerCase().replace(/[^a-z]+/g, '-')}`}
                className="text-sm font-bold font-display uppercase tracking-wider text-ink-1"
              >
                {category}
              </h2>
              <ul className="space-y-3.5">
                {items.map((item) => (
                  <li key={item.href} className="space-y-0.5">
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
                    >
                      <span>{item.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                    <p className="text-xs text-ink-3 leading-relaxed">{item.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
