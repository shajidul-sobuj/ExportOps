'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Trash2 } from 'lucide-react';

export function BondCloseButton({ bondId, status }: { bondId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (status === 'closed') return null;

  async function handleClose() {
    setBusy(true);
    try {
      const res = await fetch(`/api/bonds/${encodeURIComponent(bondId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'closed' }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleClose()}
      className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
    >
      <Lock className="w-3.5 h-3.5 text-ink-3" />
      <span>{busy ? 'Closing...' : 'Mark closed'}</span>
    </button>
  );
}

export function DeleteUtilizationButton({
  bondId,
  utilizationId,
}: {
  bondId: string;
  utilizationId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/bonds/${encodeURIComponent(bondId)}/utilizations/${encodeURIComponent(utilizationId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleDelete()}
      aria-label="Delete utilization"
      className="p-1.5 rounded-lg text-ink-3 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );
}
