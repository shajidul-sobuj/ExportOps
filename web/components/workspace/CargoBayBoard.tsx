'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Ship,
} from 'lucide-react';
import type { ShipmentDocumentItem } from '@/components/workspace/ShipmentDocumentsPanel';
import type { DocType } from '@/lib/documents/constants';

interface BaySlot {
  code: string;
  docType: DocType;
  label: string;
  doc: ShipmentDocumentItem | null;
}

const BAY_SLOTS_DEF: { code: string; docType: DocType; label: string }[] = [
  { code: 'BAY-INV', docType: 'invoice', label: 'Commercial Invoice' },
  { code: 'BAY-PKL', docType: 'packing_list', label: 'Packing List' },
  { code: 'BAY-BLD', docType: 'bill_of_lading', label: 'Bill of Lading' },
  { code: 'BAY-UDL', docType: 'utilization_declaration', label: 'BGMEA / BKMEA UD' },
  { code: 'BAY-LCC', docType: 'letter_of_credit', label: 'Letter of Credit' },
  { code: 'BAY-OTH', docType: 'other', label: 'Certificates / CO' },
];

export default function CargoBayBoard({
  reference,
  documents,
  openErrors,
  openWarnings,
  onUploadClick,
}: {
  reference: string;
  documents: ShipmentDocumentItem[];
  openErrors: number;
  openWarnings: number;
  onUploadClick: () => void;
}) {
  const slots: BaySlot[] = BAY_SLOTS_DEF.map((def) => ({
    ...def,
    doc: documents.find((d) => d.doc_type === def.docType) ?? null,
  }));

  const confirmedCount = documents.filter((d) => d.status === 'confirmed').length;
  const totalSlots = 4; // Core export pack: Invoice, Packing List, B/L, UD
  const loadedPct = Math.min(100, Math.round((confirmedCount / Math.max(totalSlots, documents.length || 1)) * 100));
  const cleanPct = openErrors > 0 ? Math.max(15, 100 - openErrors * 30) : openWarnings > 0 ? 85 : 100;

  return (
    <section className="rounded-2xl bg-[#121720] dark:bg-[#14171f] border border-white/10 text-white p-5 space-y-5 shadow-md overflow-hidden">
      {/* Header matching Arvion Dock Operations */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Ship className="w-4 h-4 text-[#D2E3AA]" />
            <h2 className="text-sm font-bold font-display tracking-tight text-white">
              Export Pack &amp; Container Bay Board
            </h2>
          </div>
          <p className="text-[11px] text-white/60 mt-0.5 font-mono">
            {reference} · Top-down document &amp; cargo readiness slots
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          {openErrors > 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DD5555]/20 border border-[#DD5555]/40 text-rose-200 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-[#DD5555]" />
              <span>{openErrors} compliance error{openErrors > 1 ? 's' : ''}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#41B784]/20 border border-[#41B784]/40 text-[#D2E3AA] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784]" />
              <span>Pack balanced · 0 errors</span>
            </span>
          )}
        </div>
      </div>

      {/* Top-down Vessel Hull Bay Plan */}
      <div className="relative rounded-2xl bg-[#0b0f16] border border-white/10 p-4 overflow-x-auto">
        <div className="min-w-[540px] flex items-center gap-3">
          {/* Stylized vessel bow */}
          <div
            aria-hidden="true"
            className="w-14 h-36 shrink-0 flex items-center justify-center relative"
          >
            <svg viewBox="0 0 60 140" className="w-full h-full" fill="none">
              <path
                d="M58,4 C28,10 6,42 4,70 C6,98 28,130 58,136 Z"
                fill="rgba(210, 227, 170, 0.08)"
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="1.5"
              />
              <line x1="12" y1="70" x2="58" y2="70" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />
            </svg>
          </div>

          {/* 2 rows × 3 container bays inside hull outline */}
          <div className="flex-1 grid grid-cols-3 gap-2.5 rounded-xl border border-white/15 bg-white/[0.02] p-2.5">
            {slots.map((slot) => {
              const doc = slot.doc;
              if (!doc) {
                return (
                  <button
                    key={slot.code}
                    type="button"
                    onClick={onUploadClick}
                    className="h-16 rounded-xl border border-dashed border-white/20 hover:border-[#D2E3AA]/60 bg-white/[0.03] hover:bg-white/[0.07] px-3 py-2 flex flex-col items-center justify-center gap-1 transition-colors group"
                  >
                    <span className="w-5 h-5 rounded-full bg-white/10 group-hover:bg-[#D2E3AA] group-hover:text-[#165144] flex items-center justify-center transition-colors">
                      <Plus className="w-3 h-3" />
                    </span>
                    <span className="text-[10px] font-mono text-white/60 group-hover:text-white truncate max-w-full">
                      {slot.label}
                    </span>
                  </button>
                );
              }

              const isConfirmed = doc.status === 'confirmed';
              const isFailed = doc.status === 'failed';
              const tileTone = isConfirmed
                ? 'bg-[#165144]/75 border-[#41B784]/60 text-white'
                : isFailed
                  ? 'bg-[#DD5555]/30 border-[#DD5555]/60 text-rose-100'
                  : 'bg-[#EFC352]/20 border-[#EFC352]/55 text-amber-100';

              const statusTag = isConfirmed
                ? 'Confirmed'
                : isFailed
                  ? 'Failed'
                  : doc.status === 'needs_review'
                    ? 'Needs Review'
                    : 'Processing';

              return (
                <Link
                  key={slot.code}
                  href={`/documents/${doc.id}/review`}
                  className={`h-16 rounded-xl border px-3 py-2 flex flex-col justify-between transition-all hover:brightness-110 ${tileTone}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono font-bold tracking-wider opacity-90">
                      {slot.code}
                    </span>
                    <ArrowUpRight className="w-3 h-3 opacity-75 shrink-0" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold truncate">{slot.label}</div>
                    <div className="text-[10px] font-mono opacity-75 truncate">{statusTag}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Balance & Flow Telemetry Strip (Arvion Load Balance pattern) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-white/70">Document Pack Loaded</span>
            <span className="font-mono font-bold text-[#D2E3AA]">{loadedPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D2E3AA] to-[#41B784] transition-all"
              style={{ width: `${Math.max(8, loadedPct)}%` }}
            />
          </div>
          <div className="text-[11px] text-white/55 font-mono">
            {confirmedCount} confirmed · {documents.length} total attached
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-white/70">Compliance Balance</span>
            <span
              className="font-mono font-bold"
              style={{
                color: openErrors > 0 ? '#DD5555' : openWarnings > 0 ? '#EFC352' : '#41B784',
              }}
            >
              {cleanPct}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${cleanPct}%`,
                backgroundColor:
                  openErrors > 0 ? '#DD5555' : openWarnings > 0 ? '#EFC352' : '#41B784',
              }}
            />
          </div>
          <div className="text-[11px] text-white/55 font-mono">
            {openErrors} open error{openErrors === 1 ? '' : 's'} · {openWarnings} warning
            {openWarnings === 1 ? '' : 's'} (R01–R28)
          </div>
        </div>
      </div>
    </section>
  );
}
