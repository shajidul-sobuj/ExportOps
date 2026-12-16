import Link from 'next/link';
import { Mail } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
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
        { href: '/#how-it-works', label: 'How it works' },
        { href: '/#platform', label: 'Workspace' },
        { href: '/#security', label: 'Security' },
        { href: '/pricing', label: 'Pricing & Plans' },
        { href: '/#faq', label: 'FAQ' },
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
      label: 'Company and legal',
      links: [
        { href: '/terms', label: 'Terms of Service' },
        { href: '/privacy', label: 'Privacy Policy' },
        { href: '/newsletter/unsubscribe', label: 'Unsubscribe' },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-surface-1">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12 space-y-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-4 lg:col-span-4">
            <BrandLogo size="sm" />
            <p className="max-w-xs text-sm text-ink-2 leading-relaxed">
              Pre-shipment document checks for Bangladesh RMG exporters, from LC draft to bank
              counter.
            </p>
            <a
              href={`mailto:${siteValue('supportEmail')}`}
              title={siteValue('supportEmail')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#165144] dark:text-[#41B784] hover:underline underline-offset-4"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Email support</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            {columns.map((col) => (
              <nav key={col.label} aria-label={col.label} className="space-y-4">
                <h2 className="text-sm font-semibold text-ink-1">{col.label}</h2>
                <ul className="space-y-3 text-sm text-ink-2">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="hover:text-ink-1 transition-colors">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Double opt-in sign-up */}
        <div className="rounded-2xl border border-line bg-canvas p-6 sm:p-8 text-xs text-ink-3">
          <FooterNewsletter senderInfo={senderInfo} wide />
        </div>
      </div>

      <div className="border-t border-line">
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
