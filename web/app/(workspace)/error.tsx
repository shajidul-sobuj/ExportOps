'use client';

import React from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl bg-surface-1 border border-[#DD5555]/35 p-10 text-center space-y-4 max-w-lg mx-auto my-8">
      <div className="w-12 h-12 rounded-2xl bg-[#DD5555]/15 border border-[#DD5555]/30 flex items-center justify-center text-[#b83232] dark:text-[#FCA5A5] mx-auto">
        <AlertOctagon className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold font-display text-ink-1">
          Something went wrong loading this view
        </h2>
        <p className="text-xs text-ink-3">{error.message || 'An unexpected error occurred.'}</p>
      </div>
      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2.5 transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Try again</span>
      </button>
    </div>
  );
}
