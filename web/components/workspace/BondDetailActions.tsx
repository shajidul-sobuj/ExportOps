'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function BondCloseButton({ bondId, status }: { bondId: string; status: string }) {
  const router = useRouter();
  const { t } = useLanguage();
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
    <Button onClick={() => void handleClose()} loading={busy}>
      {!busy && <Lock className="h-4 w-4" aria-hidden="true" />}
      {t('bond.mark_closed')}
    </Button>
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
  const { t } = useLanguage();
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
    <Button size="icon-sm" variant="ghost" disabled={busy} onClick={() => void handleDelete()} aria-label={t('bond.delete_util')} className="hover:text-err">
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}
