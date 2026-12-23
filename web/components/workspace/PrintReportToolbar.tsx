'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';

export default function PrintReportToolbar({
  shipmentId,
  reference,
  backHref,
  backLabel,
  title,
}: {
  shipmentId?: string;
  reference?: string;
  backHref?: string;
  backLabel?: string;
  title?: string;
}) {
  const { t } = useLanguage();
  const href = backHref ?? (shipmentId ? `/shipments/${shipmentId}` : '/dashboard');
  const label = backLabel ?? (reference ? t('print.back_to_ref', { ref: reference }) : t('action.back'));

  return (
    <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </Link>
        {title && (
          <span className="text-xs font-mono text-ink-2 border-l border-line pl-3 hidden sm:inline truncate">
            {title}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-ink-3 hidden sm:inline">
          {t('print.hint_a4')}
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs px-4 py-2.5 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>{t('print.button')}</span>
        </button>
      </div>
    </div>
  );
}
