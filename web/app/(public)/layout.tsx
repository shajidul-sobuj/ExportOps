import Link from 'next/link';
import { BookOpen, CreditCard, FileText, Mail, ShieldCheck, UserMinus } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import FooterNewsletter from '@/components/public/FooterNewsletter';
import PublicHeader from '@/components/public/PublicHeader';
import { getAuthContext } from '@/lib/auth/tenancy';
import { SITE_CONFIG, siteValue } from '@/lib/site-config';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let isAuthenticated = false;
  let dashboardHref = '/dashboard';
  let isPlatformAdmin = false;
  let userEmail: string | undefined;

  try {
    const ctx = await getAuthContext();
    if (ctx) {
      isAuthenticated = true;
      isPlatformAdmin = ctx.isPlatformAdmin;
      userEmail = ctx.user.email ?? undefined;
      if (!ctx.activeCompany) {
        dashboardHref = ctx.isPlatformAdmin ? '/admin' : '/onboarding';
      } else {
        dashboardHref = '/dashboard';
      }
    }
  } catch {
    // Public pages remain accessible even if auth cookies/env are unavailable
  }

  const senderInfo = `${SITE_CONFIG.legalName ?? 'ExportOps'}, ${SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh'}`;

  return (
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      <PublicHeader
        isAuthenticated={isAuthenticated}
        dashboardHref={dashboardHref}
        isPlatformAdmin={isPlatformAdmin}
        userEmail={userEmail}
      />

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-surface-1 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 text-xs text-ink-3">
          {/* Left column (wider): Brand + Email Sign-Up */}
          <div className="md:col-span-6 space-y-5">
            <BrandLogo size="sm" />
            <FooterNewsletter senderInfo={senderInfo} />
          </div>

          {/* Center column: Content & product navigation */}
          <nav aria-label="Platform" className="md:col-span-3 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-1">
              Platform
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link href="/#platform" className="hover:text-ink-1 transition-colors">
                  Interactive Tour
                </Link>
              </li>
              <li>
                <Link href="/help#rules" className="hover:text-ink-1 transition-colors">
                  28 Compliance Rules (R01–R28)
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pricing &amp; Plans</span>
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-ink-1 transition-colors">
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href={isAuthenticated ? dashboardHref : '/login'}
                  className="hover:text-ink-1 transition-colors"
                >
                  {isAuthenticated ? 'Return to Dashboard' : 'Try Interactive Demo'}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Right column: Company, legal & Unsubscribe */}
          <nav aria-label="Company and legal" className="md:col-span-3 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-1">
              Company &amp; Legal
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/help"
                  className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Help Center &amp; Guides</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Terms of Service</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Privacy Policy</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/newsletter/unsubscribe"
                  className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
                >
                  <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unsubscribe</span>
                </Link>
              </li>
              <li className="pt-1">
                <a
                  href={`mailto:${siteValue('supportEmail')}`}
                  className="inline-flex items-center gap-1.5 text-ink-2 hover:text-ink-1 transition-colors break-all"
                >
                  <Mail className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784] shrink-0" aria-hidden="true" />
                  <span>{siteValue('supportEmail')}</span>
                </a>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom row: Copyright notice */}
        <div className="border-t border-line py-4 px-4 sm:px-6 lg:px-8 text-[11px] text-ink-3 max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>© 2026 {SITE_CONFIG.legalName ?? 'ExportOps'}. All rights reserved.</span>
          <span>
            {SITE_CONFIG.registeredAddress ?? 'Dhaka, Bangladesh'} · Asia/Dhaka (BST) · English
            &amp; <span className="font-bengali">বাংলা</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
