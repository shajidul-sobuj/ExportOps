'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LcCloseButton({ lcId, status }: { lcId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (status === 'closed') return null;

  async function handleClose() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lcs/${encodeURIComponent(lcId)}/close`, { method: 'POST' });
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
      className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1"
    >
      {busy ? 'Closing...' : 'Mark LC closed'}
    </button>
  );
}
