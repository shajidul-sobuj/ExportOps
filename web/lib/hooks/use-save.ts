'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/domain/ToastContext';

/** Send JSON to an API route, show its error message as a toast, and refresh the page on success. */
export function useSave(fallbackError: string) {
  const router = useRouter();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  async function save<T = unknown>(url: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown, success?: string): Promise<T | null> {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
      if (!res.ok || !json) {
        notify(json?.error?.message ?? fallbackError, 'error');
        return null;
      }
      if (success) notify(success, 'success');
      router.refresh();
      return json;
    } catch {
      notify(fallbackError, 'error');
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { save, busy };
}
