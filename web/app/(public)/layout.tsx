import Link from 'next/link';
import { BookOpen, CreditCard, FileText, Mail, ShieldCheck } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import PublicHeader from '@/components/public/PublicHeader';
import { getAuthContext } from '@/lib/auth/tenancy';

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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-10 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-ink-3">
          <div className="md:col-span-5 space-y-3">
            <BrandLogo size="sm" />
            <p className="text-ink-2 max-w-sm leading-relaxed">
              Pre-shipment export document control tower for garment exporters in Bangladesh — English &amp; বাংলা document OCR, 28 deterministic compliance rules (R01–R28), BondIQ, and WhatsApp alerts.
            </p>
            <p className="inline-flex items-center gap-1.5 text-ink-3">
              <Mail className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
              <span>Support: [FILL: support email]</span>
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-1">Platform</div>
            <ul className="space-y-2">
              <li>
                <Link href="/#platform" className="hover:text-ink-1 transition-colors">
                  Interactive Tour
                </Link>
              </li>
              <li>
                <Link href="/#rules" className="hover:text-ink-1 transition-colors">
                  28 Compliance Rules (R01–R28)
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors">
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Pricing &amp; Plans</span>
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
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-1">Resources &amp; Legal</div>
            <ul className="space-y-2">
              <li>
                <Link href="/help" className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Help Center &amp; Guides</span>
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Terms of Service</span>
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Privacy Policy</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-line py-4 px-4 sm:px-6 text-[11px] text-ink-3 max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>ExportOps · Built for Bangladesh RMG &amp; Export Compliance Teams</span>
          <span>All timestamps in Asia/Dhaka (BST) · UTF-8 English &amp; বাংলা</span>
        </div>

        {/* Waypoint-inspired Oversized Editorial Brand Watermark */}
        <div
          aria-hidden="true"
          className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-1 select-none pointer-events-none overflow-hidden"
        >
          <div className="font-display font-extrabold tracking-tighter text-[clamp(3.2rem,13.5vw,9.5rem)] leading-[0.82] text-ink-1/[0.045] dark:text-white/[0.04] text-center uppercase">
            EXPORTOPS
          </div>
        </div>
      </footer>
    </div>
  );
}
