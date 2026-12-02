'use client';

import React from 'react';

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl bg-surface-1 border border-rose-500/30 p-8 text-center space-y-4">
      <h2 className="text-lg font-semibold text-ink-1">Something went wrong loading this view</h2>
      <p className="text-xs text-ink-3">{error.message || 'An unexpected error occurred.'}</p>
      <button
        type="button"
        onClick={reset}
        className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2"
      >
        Try again
      </button>
    </div>
  );
}
