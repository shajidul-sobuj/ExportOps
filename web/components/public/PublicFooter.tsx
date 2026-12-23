import Link from 'next/link';
import { Clock, Globe, Mail } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import { CookieSettingsButton } from '@/components/public/CookieConsentBar';
import FooterNewsletter from '@/components/public/FooterNewsletter';
import { SITE_CONFIG, siteValue } from '@/lib/site-config';

export interface PublicFooterProps {
  isAuthenticated?: boolean;
  dashboardHref?: string;
}

export default function PublicFooter({
  isAuthenticated = false,
  dashboardHref = '/dashboard',
}: PublicFooterProps) {
  const senderInfo = `${SITE_CONFIG.legalName ?? 'ExportOps'}, ${SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh'}`;

  const columns: Array<{ label: string; links: Array<{ href: string; label: string }> }> = [
    {
      label: 'Product',
      links: [
        { href: '/#how', label: 'How it works' },
        { href: '/#demo', label: 'Sample check' },
        { href: '/#bangla', label: 'বাংলা support' },
        { href: '/pricing', label: 'Pricing & Plans' },
        { href: '/help', label: 'Help Center' },
      ],
    },
    {
      label: 'Resources',
      links: [
        { href: '/help', label: 'Help Center & Guides' },
        { href: '/help#rules', label: 'Rule catalogue R01–R28' },
        { href: '/site-map', label: 'Sitemap' },
        isAuthenticated
          ? { href: dashboardHref, label: 'Return to Dashboard' }
          : { href: '/login', label: 'Sign in' },
      ],
    },
    {
      label: 'Company',
      links: [
        { href: '/terms', label: 'Terms of Service' },
        { href: '/privacy', label: 'Privacy Policy' },
        { href: '/newsletter/unsubscribe', label: 'Unsubscribe' },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-surface-1">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left wider column: brand + integrated double opt-in sign-up */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <BrandLogo size="sm" />
              <p className="max-w-sm text-sm text-ink-2 leading-relaxed">
                Pre-shipment document checks for Bangladesh RMG exporters, from LC draft to bank
                counter.
              </p>
            </div>

            <div className="border-t border-line pt-6">
              <FooterNewsletter senderInfo={senderInfo} />
            </div>
          </div>

          {/* Right columns: balanced 3-column navigation + Dhaka operations strip */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-10 lg:pl-8">
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              {columns.map((col) => (
                <nav key={col.label} aria-label={col.label} className="space-y-4">
                  <h2 className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                    {col.label}
                  </h2>
                  <ul className="space-y-3 text-sm text-ink-2">
                    {col.links.map((l) => (
                      <li key={l.href + l.label}>
                        <Link href={l.href} className="hover:text-ink-1 transition-colors">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                    {col.label === 'Company' && (
                      <>
                        <li>
                          <CookieSettingsButton />
                        </li>
                        <li className="pt-0.5">
                          <a
                            href={`mailto:${siteValue('supportEmail')}`}
                            title={siteValue('supportEmail')}
                            className="inline-flex items-center gap-1.5 font-medium text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Email support</span>
                          </a>
                        </li>
                      </>
                    )}
                  </ul>
                </nav>
              ))}
            </div>

            <div className="rounded-xl border border-line bg-canvas px-4 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-ink-2">
              <span className="inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" aria-hidden="true" />
                <span>Support: Sun–Thu, 09:00–18:00 Asia/Dhaka</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" aria-hidden="true" />
                <span>
                  English &amp; <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-line bg-canvas/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-ink-3">
          <span>© 2026 {SITE_CONFIG.legalName ?? 'ExportOps'}. All rights reserved.</span>
          <span>
            {SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh'} · Asia/Dhaka time · English and{' '}
            <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
