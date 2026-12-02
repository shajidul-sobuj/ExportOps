import Link from 'next/link';
import { Anchor } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col justify-between px-4 py-8">
      <header className="max-w-md w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Anchor className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-base font-bold tracking-tight font-display">
            ExportOps
          </span>
        </Link>
        <Link
          href="/"
          className="text-xs text-ink-3 hover:text-ink-1 transition-colors"
        >
          Back to home
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8">
        <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 shadow-2xl">
          {children}
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto text-center text-xs text-ink-3">
        ExportOps Control Tower &middot; English &amp; বাংলা document verification
      </footer>
    </div>
  );
}
