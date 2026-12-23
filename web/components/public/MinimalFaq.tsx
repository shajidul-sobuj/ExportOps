'use client';

import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Does it replace my bank or C&F agent?',
    a: 'No. ExportOps catches mismatches early inside your export team so you submit cleaner documents to your bank and C&F agent.',
  },
  {
    q: 'Does the AI make decisions?',
    a: 'No. The AI reads documents and suggests structured values. Your team reviews and confirms every document, and deterministic rules perform all cross-document checks.',
  },
  {
    q: 'What file types work?',
    a: 'PDF, JPEG, PNG, and WebP up to 10 MB and 10 pages per document — including scans and phone photos.',
  },
  {
    q: 'Is my data safe and who can see it?',
    a: 'Every company has a private workspace isolated at the database and storage level. Real customer documents are only processed on a paid, no-training API tier, and owners can delete all company data at any time.',
  },
  {
    q: 'Can it read Bengali?',
    a: 'Yes. Bengali script on party names, stamps, and notes is read and preserved in Unicode, with Bengali badges flagging fields for quick human verification.',
  },
  {
    q: 'What happens after the free pilot?',
    a: 'After 30 days your workspace switches to read-only so your data remains safe and exportable until you request an upgrade.',
  },
  {
    q: 'How do I pay?',
    a: 'Manual invoice via bank transfer or bKash for v1. Self-serve online payment gateway integration is planned after v1.',
  },
];

export default function MinimalFaq({
  items = FAQS,
}: {
  items?: { q: string; a: string }[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const btnId = `${baseId}-faq-trigger-${idx}`;
        const panelId = `${baseId}-faq-panel-${idx}`;
        return (
          <div
            key={item.q}
            className={`rounded-xl border transition-colors ${
              isOpen
                ? 'bg-surface-1 border-brand/45'
                : 'bg-surface-1/70 border-line hover:border-line-strong'
            }`}
          >
            <button
              id={btnId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left rounded-xl"
            >
              <span className="text-sm font-semibold text-ink-1">{item.q}</span>
              <ChevronDown
                aria-hidden="true"
                className={`w-4 h-4 text-ink-3 shrink-0 transition-transform duration-300 ${
                  isOpen ? 'rotate-180 text-brand' : ''
                }`}
              />
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-4 text-sm text-ink-2 leading-relaxed">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
