import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-canvas text-ink-1 flex flex-col justify-between px-4 py-8 overflow-hidden">
      {/* Ambient backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-dot-grid opacity-35" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-emerald-500/[0.08] blur-[120px]" />
      </div>

      <header className="relative z-10 max-w-md w-full mx-auto flex items-center justify-between">
        <Link href="/" className="group">
          <BrandLogo size="md" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to home</span>
        </Link>
      </header>

      <main className="relative z-10 max-w-md w-full mx-auto my-8">
        <div className="rounded-2xl bg-surface-1/95 backdrop-blur border border-line-strong p-6 sm:p-8 shadow-2xl">
          {children}
        </div>
      </main>

      <footer className="relative z-10 max-w-md w-full mx-auto text-center text-xs text-ink-3 flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>ExportOps Control Tower &middot; English &amp; বাংলা document verification</span>
      </footer>
    </div>
  );
}
