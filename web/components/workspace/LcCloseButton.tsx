'use client';
import { useLanguage } from '@/components/domain/LanguageContext';
import { useToast } from '@/components/domain/ToastContext';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function LcCloseButton({ lcId, status }: { lcId: string; status: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  if (status === 'closed') return null;

  async function handleClose() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lcs/${encodeURIComponent(lcId)}/close`, { method: 'POST' });
      if (res.ok) {
        router.refresh();
      } else {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        notify(body?.error?.message ?? t('lc.close_failed'), 'error');
      }
    } catch {
      notify(t('lc.close_failed'), 'error');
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
