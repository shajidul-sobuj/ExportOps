'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/feedback';
import { reportError } from '@/lib/monitoring';

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    reportError(error, { digest: error.digest, boundary: 'workspace' });
  }, [error]);

  return (
    <Card className="mx-auto my-8 max-w-lg">
      <ErrorState
        title="This page could not load"
        description={
          <>
            Something went wrong on our side. Your data is safe. Try again, or go back to the dashboard.
            {error.digest && <span className="mt-2 block text-xs text-ink-3">Reference: {error.digest}</span>}
          </>
        }
        onRetry={reset}
        action={
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-brand hover:bg-brand-soft/40"
          >
            Go to dashboard
          </Link>
        }
      />
    </Card>
  );
}
