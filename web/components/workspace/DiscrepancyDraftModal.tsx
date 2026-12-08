'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, MessageCircle, X } from 'lucide-react';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { useToast } from '@/components/domain/ToastContext';
import { buildDiscrepancyDrafts } from '@/lib/discrepancies/draft';

export default function DiscrepancyDraftModal({
  open,
  onClose,
  reference,
  buyerName,
  lcNumber,
  plannedShipDate,
  findings,
}: {
  open: boolean;
  onClose: () => void;
  reference: string;
  buyerName: string | null;
  lcNumber: string | null;
  plannedShipDate: string | null;
  findings: DiscrepancyItem[];
}) {
  const { notify } = useToast();
  const [channel, setChannel] = useState<'email' | 'whatsapp'>('email');
  const [copied, setCopied] = useState(false);

  const draft = useMemo(
    () =>
      buildDiscrepancyDrafts({
        reference,
        buyerName,
        lcNumber,
        plannedShipDate,
        findings,
      }),
    [reference, buyerName, lcNumber, plannedShipDate, findings]
  );

  if (!open) return null;

  const activeText =
    channel === 'email'
      ? `Subject: ${draft.emailSubject}\n\n${draft.emailBody}`
      : draft.whatsappText;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      notify(
        channel === 'email' ? 'Email amendment draft copied!' : 'WhatsApp notice copied!',
        'success'
      );
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Draft LC Amendment & Discrepancy Notice"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-surface-1 border border-line-strong shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-display text-ink-1">
              LC Amendment &amp; Discrepancy Draft
            </h3>
            <p className="text-xs text-ink-3 mt-0.5">
              Auto-generated from {draft.errorCount} open error(s) and {draft.warningCount} warning(s) on{' '}
              <span className="font-mono font-semibold text-ink-2">{reference}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Channel Toggle */}
          <div className="inline-flex rounded-xl bg-surface-2 border border-line p-1 text-xs">
            <button
              type="button"
              onClick={() => setChannel('email')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                channel === 'email'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612]'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Buyer / Bank Email</span>
            </button>
            <button
              type="button"
              onClick={() => setChannel('whatsapp')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                channel === 'whatsapp'
                  ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612]'
                  : 'text-ink-3 hover:text-ink-1'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Message</span>
            </button>
          </div>

          <textarea
            readOnly
            rows={12}
            value={activeText}
            className="w-full rounded-xl bg-surface-2 border border-line-strong p-3.5 text-xs font-mono text-ink-1 leading-relaxed focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={channel === 'email' ? draft.mailtoHref : draft.whatsappHref}
              target={channel === 'whatsapp' ? '_blank' : undefined}
              rel={channel === 'whatsapp' ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-3.5 py-2 text-xs font-semibold text-ink-1 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
              <span>{channel === 'email' ? 'Open in Mail App' : 'Open in WhatsApp'}</span>
            </a>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-line-strong px-3.5 py-2 text-xs font-medium text-ink-2 hover:text-ink-1"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Draft'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
