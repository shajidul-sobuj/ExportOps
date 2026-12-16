'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Circle, X } from 'lucide-react';
import { Card, CardHeader, ProgressBar } from '@/components/ui';
import { useLanguage } from '@/components/domain/LanguageContext';

export interface SetupStep {
  label: string;
  href: string;
  done: boolean;
}

const KEY = 'exportops-setup-dismissed';

/** Setup checklist for new companies (IMPLEMENTATION.md §12.4 item 6). Hidden when complete or dismissed. */
export default function SetupChecklist({ steps, companyId }: { steps: SetupStep[]; companyId: string }) {
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(true);
  const storageKey = `${KEY}:${companyId}`;

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(storageKey) === '1');
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const doneCount = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);
  if (dismissed || doneCount === steps.length) return null;

  return (
    <Card>
      <CardHeader
        title={t('setup.title')}
        description={t('setup.progress', { done: doneCount, total: steps.length })}
        action={
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              try {
                localStorage.setItem(storageKey, '1');
              } catch {
                // ignore
              }
            }}
            aria-label={t('setup.dismiss')}
            className="rounded-md p-1 text-ink-3 hover:bg-surface-2 hover:text-ink-1"
          >
            <X className="h-4 w-4" />
          </button>
        }
      />
      <div className="px-5">
        <ProgressBar value={doneCount} max={steps.length} label={t('setup.progress_label')} size="sm" />
      </div>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link
              href={s.href}
              aria-current={i === nextIndex ? 'step' : undefined}
              className={`flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-surface-2/50 ${i === nextIndex ? 'bg-brand-soft/20' : ''}`}
            >
              {s.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-label={t('setup.done')} />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-ink-3" aria-label={t('setup.not_done')} />
              )}
              <span className={s.done ? 'text-ink-3 line-through' : 'font-medium text-ink-1'}>{s.label}</span>
              {i === nextIndex && (
                <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand">
                  {t('setup.next')}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
