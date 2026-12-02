import Link from 'next/link';
import { Anchor } from 'lucide-react';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Anchor className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="text-base font-bold font-display tracking-tight">ExportOps</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-ink-3">
            <Link href="/#how-it-works" className="hover:text-ink-1">
              How it works
            </Link>
            <Link href="/#features" className="hover:text-ink-1">
              Features
            </Link>
            <Link href="/pricing" className="hover:text-ink-1">
              Pricing
            </Link>
            <Link href="/help" className="hover:text-ink-1">
              Help
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-ink-2 hover:text-ink-1"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-3.5 py-2 transition-colors"
            >
              Start free pilot
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-surface-1/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-ink-3">
          <div className="space-y-1">
            <div className="font-semibold text-ink-1">ExportOps</div>
            <p>AI document control tower for garment exporters in Bangladesh.</p>
            <p>Support: [FILL: support email]</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/pricing" className="hover:text-ink-1">
              Pricing
            </Link>
            <Link href="/help" className="hover:text-ink-1">
              Help
            </Link>
            <Link href="/terms" className="hover:text-ink-1">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-ink-1">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
