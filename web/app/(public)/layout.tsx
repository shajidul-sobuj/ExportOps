import Link from 'next/link';
import { BookOpen, CreditCard, FileText, Mail, ShieldCheck } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';
import PublicHeader from '@/components/public/PublicHeader';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      <PublicHeader />

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-surface-1/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-ink-3">
          <div className="space-y-2">
            <BrandLogo size="sm" />
            <p className="text-ink-3 max-w-sm">
              AI document control tower for garment exporters in Bangladesh — English &amp; বাংলা extraction, deterministic R01–R23 checks, and BondIQ.
            </p>
            <p className="inline-flex items-center gap-1.5 text-ink-3">
              <Mail className="w-3.5 h-3.5 text-emerald-400" />
              <span>Support: [FILL: support email]</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Pricing</span>
            </Link>
            <Link
              href="/help"
              className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Help</span>
            </Link>
            <Link
              href="/terms"
              className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Terms of Service</span>
            </Link>
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1.5 hover:text-ink-1 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Privacy Policy</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
