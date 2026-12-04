'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';

export default function PrintReportToolbar({
  shipmentId,
  reference,
}: {
  shipmentId: string;
  reference: string;
}) {
  return (
    <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
      <Link
        href={`/shipments/${shipmentId}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3 hover:text-ink-1 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to {reference}</span>
      </Link>

      <div className="flex items-center gap-2">
        <span className="text-xs text-ink-3 hidden sm:inline">
          Use browser Print → Save as PDF (A4)
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors shadow-sm"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>
    </div>
  );
}
