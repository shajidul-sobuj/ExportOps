'use client';
import { useLanguage } from '@/components/domain/LanguageContext';
import { useToast } from '@/components/domain/ToastContext';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';

export function BondCloseButton({ bondId, status }: { bondId: string; status: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const { notify } = useToast();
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
      if (res.ok) {
        router.refresh();
      } else {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        notify(body?.error?.message ?? t('bond.close_failed'), 'error');
      }
    } catch {
      notify(t('bond.close_failed'), 'error');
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
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/bonds/${encodeURIComponent(bondId)}/utilizations/${encodeURIComponent(utilizationId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        notify(body?.error?.message ?? t('bond.delete_util_failed'), 'error');
      }
    } catch {
      notify(t('bond.delete_util_failed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={busy}
        onClick={() => setOpen(true)}
        aria-label={t('bond.delete_util')}
        className="hover:text-err"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent
          size="sm"
          title={t('bond.delete_util_title')}
          description={t('bond.delete_util_desc')}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="ghost" disabled={busy}>
                  {t('action.cancel')}
                </Button>
              </DialogClose>
              <Button variant="danger" loading={busy} onClick={() => void handleDelete()}>
                {t('action.delete')}
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
