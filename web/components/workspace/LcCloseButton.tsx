'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function LcCloseButton({ lcId, status }: { lcId: string; status: string }) {
  const router = useRouter();
  const { t } = useLanguage();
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
    <Button onClick={() => void handleClose()} loading={busy}>
      {!busy && <Lock className="h-4 w-4" aria-hidden="true" />}
      {t('lc.mark_closed')}
    </Button>
  );
}
