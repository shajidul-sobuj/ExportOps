import Link from 'next/link';
import BrandLogo from '@/components/domain/BrandLogo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-6 text-center">
      <BrandLogo />
      <div className="space-y-2">
        <p className="text-sm font-semibold text-ink-3 tabular-nums">404</p>
        <h1 className="font-display text-2xl font-semibold text-ink-1">Page not found</h1>
        <p className="max-w-sm text-sm text-ink-2">The link may be old or mistyped.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link
          href="/dashboard"
          className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-brand-fg hover:bg-brand-hover"
        >
          Go to dashboard
        </Link>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-lg border border-line-strong bg-surface-1 px-4 text-sm font-medium text-ink-1 hover:bg-surface-2"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
