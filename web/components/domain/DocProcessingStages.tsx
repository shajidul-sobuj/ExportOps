'use client';

import React from 'react';
import { AlertOctagon, Check, Loader2 } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { DocStatus } from '@/lib/documents/constants';
import { STAGES, failureGuidance, isInFlight, stageIndex } from '@/lib/documents/processing';
import { cn } from '@/lib/utils';

/**
 * Four-stage progress (Uploaded → Reading → Needs review → Confirmed) for a
 * document that is still being read or has failed, with plain guidance
 * instead of the raw worker error code.
 */
export default function DocProcessingStages({ status, errorMessage }: { status: DocStatus; errorMessage: string | null }) {
  const { t } = useLanguage();
  const failed = status === 'failed';
  if (!failed && !isInFlight(status)) return null;

  const current = stageIndex(status);
  const guidance = failed ? failureGuidance(errorMessage) : null;

  return (
    <div className="mt-2 space-y-1.5">
      <ol aria-label={t('proc.label')} className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
        {STAGES.map((key, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={key} className="flex items-center gap-1.5" aria-current={active ? 'step' : undefined}>
              {i > 0 && <span aria-hidden="true" className={cn('h-px w-3', done || active ? 'bg-brand' : 'bg-line-strong')} />}
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
                  done && 'text-brand',
                  active && !failed && 'bg-brand-soft/40 text-brand',
                  active && failed && 'bg-err-solid/10 text-err',
                  !done && !active && 'text-ink-3'
                )}
              >
                {done && <Check className="h-3 w-3" aria-hidden="true" />}
                {active && !failed && <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {active && failed && <AlertOctagon className="h-3 w-3" aria-hidden="true" />}
                {t(key)}
              </span>
            </li>
          );
        })}
      </ol>
      {guidance ? (
        <p className="text-xs text-err" role="status">
          {t(guidance.messageKey)}
          {errorMessage && (
            <span className="ml-1 font-mono text-[10px] text-ink-3" title={errorMessage}>
              ({t('proc.error_code', { code: errorMessage.length > 40 ? `${errorMessage.slice(0, 40)}…` : errorMessage })})
            </span>
          )}
        </p>
      ) : (
        <p className="text-xs text-ink-3">{status === 'processing' ? t('proc.eta_reading') : t('proc.eta_queued')}</p>
      )}
    </div>
  );
}
