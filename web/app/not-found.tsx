import type { Metadata } from 'next';
import Link from 'next/link';
import { Home, Map, Search } from 'lucide-react';
import PublicFooter from '@/components/public/PublicFooter';
import PublicHeader from '@/components/public/PublicHeader';
import { siteValue } from '@/lib/site-config';

export const metadata: Metadata = {
  title: {
    absolute: 'Page not found | ExportOps',
  },
  description:
    'The page you are looking for may have been moved or deleted. Search ExportOps, visit the home page, or browse the sitemap.',
};

export default function NotFound() {
  const supportEmail = siteValue('supportEmail');

  return (
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      {/* Usual site header — no breadcrumbs */}
      <PublicHeader />

      <main id="main" className="flex-1 flex items-center">
        <div className="w-full max-w-[720px] mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="rounded-2xl border border-line bg-surface-1 p-6 sm:p-10 space-y-8">
            {/* Single h1, calm neutral explanation, no big "404" or red warning text */}
            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-ink-1">
                Page not found
              </h1>
              <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
                The page you are looking for may have been moved or deleted. If you typed the URL,
                please check it for typos.
              </p>
            </div>

            {/* Site search form (role="search", visible label, 44px controls) */}
            <form
              role="search"
              action="/site-map"
              method="get"
              className="space-y-2"
            >
              <label
                htmlFor="not-found-site-search"
                className="block text-sm font-semibold text-ink-1"
              >
                Search this site
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="not-found-site-search"
                    name="q"
                    type="search"
                    placeholder="Search compliance rules, pricing, OCR guides…"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-2 border border-line-strong text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35 focus:border-[#165144] dark:focus:border-[#41B784]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-sm font-semibold transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
                >
                  Search
                </button>
              </div>
            </form>

            {/* Primary navigation links (44px tall touch/click targets) */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
              >
                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Go to the home page</span>
              </Link>

              <Link
                href="/site-map"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
              >
                <Map className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sitemap</span>
              </Link>
            </div>

            <p className="border-t border-line pt-5 text-xs text-ink-3 leading-relaxed">
              Still cannot find what you need? Email our support team at{' '}
              <a
                href={`mailto:${supportEmail}`}
                className="font-medium text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
              >
                {supportEmail}
              </a>
              .
            </p>
          </div>
        </div>
      </main>

      {/* Usual site footer */}
      <PublicFooter />
    </div>
  );
}
