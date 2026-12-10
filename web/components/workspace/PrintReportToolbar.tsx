'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';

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
  const href = backHref ?? (shipmentId ? `/shipments/${shipmentId}` : '/dashboard');
  const label = backLabel ?? (reference ? `Back to ${reference}` : 'Back');

  return (
    <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
      <div className="flex items-center gap-3">
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3 hover:text-ink-1 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{label}</span>
        </Link>
        {title && (
          <span className="text-xs font-mono text-ink-2 border-l border-line pl-3 hidden sm:inline">
            {title}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-ink-3 hidden sm:inline">
          Use browser Print → Save as PDF (A4)
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2.5 transition-colors shadow-sm"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>
    </div>
  );
}
