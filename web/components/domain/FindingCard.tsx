'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronDown, ExternalLink, HelpCircle, MessageSquare, RotateCcw } from 'lucide-react';
import { SeverityChip } from '@/components/domain/StatusChip';
import { Badge, Banner, Button, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { hasBengali, humanizeFindingField } from '@/lib/discrepancies/labels';
import { ruleHelpKeys } from '@/lib/discrepancies/rule-help';

export interface DiscrepancyItem {
  id: string;
  rule_id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string | null;
  doc_a: string | null;
  field_a: string | null;
  value_a: string | null;
  doc_b: string | null;
  field_b: string | null;
  value_b: string | null;
  status: 'open' | 'acknowledged' | 'resolved';
  created_at: string;
}

const SEV_RAIL: Record<DiscrepancyItem['severity'], string> = {
  error: 'before:bg-err-solid',
  warning: 'before:bg-warn-solid',
  info: 'before:bg-info-solid',
};

function ValueBox({ label, value, docId }: { label: string; value: string | null; docId: string | null }) {
  const { t } = useLanguage();
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-2/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-medium text-ink-3" title={label}>
          {label}
        </span>
        {docId && (
          <Link
            href={`/documents/${docId}/review`}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            {t('finding.open_document')}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        )}
      </div>
      <p
        className={cn(
          'mt-1.5 break-words text-sm font-semibold tabular-nums text-ink-1',
          hasBengali(value) && 'font-bengali leading-relaxed'
        )}
      >
        {value === null || value === '' ? <span className="font-normal text-ink-3">{t('finding.not_on_document')}</span> : value}
      </p>
    </div>
  );
}

/**
 * One discrepancy finding (IMPLEMENTATION.md §12.7): rule id, title, detail, both values side by side
 * with their source documents, and Acknowledge (note required) / Mark resolved / Re-open.
 */
export default function FindingCard({
  finding,
  onStatusUpdated,
}: {
  finding: DiscrepancyItem;
  onStatusUpdated: (updated: DiscrepancyItem) => void;
}) {
  const { t } = useLanguage();
  // Which decision the note form is open for; every dismissal needs a reason.
  const [noteFor, setNoteFor] = useState<'acknowledged' | 'resolved' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ackInputRef = useRef<HTMLInputElement | null>(null);
  const resolved = finding.status === 'resolved';
  const help = ruleHelpKeys(finding.rule_id);

  function openNote(next: 'acknowledged' | 'resolved') {
    setErr(null);
    setNoteFor(next);
    requestAnimationFrame(() => ackInputRef.current?.focus());
  }

  async function changeStatus(nextStatus: 'open' | 'acknowledged' | 'resolved') {
    setErr(null);
    if (nextStatus !== 'open' && note.trim().length < 3) {
      setErr(t('finding.note_required'));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/discrepancies/${encodeURIComponent(finding.id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, note: nextStatus !== 'open' ? note.trim() : undefined }),
      });
      const json = (await res.json()) as { discrepancy?: DiscrepancyItem; error?: { message?: string } };
      if (!res.ok || !json.discrepancy) {
        setErr(json.error?.message ?? t('finding.update_failed'));
        return;
      }
      setNoteFor(null);
      setNote('');
      onStatusUpdated(json.discrepancy);
    } catch {
      setErr(t('finding.network_error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={cn(
        'relative overflow-hidden rounded-xl border border-line bg-surface-1 p-4 pl-5 sm:p-5 sm:pl-6',
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-['']",
        resolved ? 'before:bg-line-strong' : SEV_RAIL[finding.severity]
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <SeverityChip severity={finding.severity} prefix={finding.rule_id} />
        {finding.status === 'acknowledged' && (
          <Badge tone="neutral" icon={MessageSquare} size="sm">
            {t('finding.status.acknowledged')}
          </Badge>
        )}
        {resolved && (
          <Badge tone="ok" icon={CheckCircle2} size="sm">
            {t('finding.status.resolved')}
          </Badge>
        )}
      </div>
      <h3
        className={cn(
          'mt-2 font-sans text-[15px] font-semibold tracking-normal',
          resolved ? 'text-ink-2' : 'text-ink-1',
          hasBengali(finding.title) && 'font-bengali leading-relaxed'
        )}
      >
        {finding.title}
      </h3>
      {finding.detail && (
        <p className={cn('mt-1 text-sm leading-relaxed text-ink-2', hasBengali(finding.detail) && 'font-bengali')}>
          {finding.detail}
        </p>
      )}

      {help && (
        <details className="group mt-3 rounded-lg border border-line bg-surface-2/50 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-2 font-medium text-brand marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 [&::-webkit-details-marker]:hidden">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            {t('rulehelp.toggle')}
            <ChevronDown className="ml-auto h-4 w-4 text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <dl className="space-y-2 border-t border-line px-3 py-2.5">
            <div>
              <dt className="text-xs font-semibold text-ink-3">{t('rulehelp.why')}</dt>
              <dd className="mt-0.5 leading-relaxed text-ink-2">{t(help.why)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-ink-3">{t('rulehelp.fix')}</dt>
              <dd className="mt-0.5 leading-relaxed text-ink-1">{t(help.fix)}</dd>
            </div>
            <Link href={`/help#${finding.rule_id}`} className="inline-block text-xs font-medium text-brand hover:underline">
              {t('rulehelp.more')}
            </Link>
          </dl>
        </details>
      )}

      {(finding.value_a !== null || finding.value_b !== null) && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ValueBox label={humanizeFindingField(finding.field_a, t('finding.document_a'))} value={finding.value_a} docId={finding.doc_a} />
          <ValueBox label={humanizeFindingField(finding.field_b, t('finding.document_b'))} value={finding.value_b} docId={finding.doc_b} />
        </div>
      )}

      {err && (
        <Banner tone="err" className="mt-3">
          {err}
        </Banner>
      )}

      {noteFor && (
        <form
          className="mt-4 space-y-2 rounded-lg border border-line bg-surface-2/50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void changeStatus(noteFor);
          }}
        >
          <label htmlFor={`ack-${finding.id}`} className="block text-sm font-medium text-ink-1">
            {t(noteFor === 'resolved' ? 'finding.what_fixed' : 'finding.why_acceptable')} <span className="font-normal text-ink-3">{t('finding.required')}</span>
          </label>
          {noteFor === 'acknowledged' && finding.severity === 'error' && (
            <p className="text-xs leading-relaxed text-ink-2">{t('gate.error_hint')}</p>
          )}
          <Input
            ref={ackInputRef}
            id={`ack-${finding.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t(noteFor === 'resolved' ? 'finding.fixed_placeholder' : 'finding.ack_placeholder')}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="primary" loading={busy}>
              {t(noteFor === 'resolved' ? 'finding.mark_resolved' : 'finding.acknowledge')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setNoteFor(null)}>
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {finding.status === 'open' ? (
          <>
            {noteFor !== 'resolved' && (
              <Button size="sm" disabled={busy} onClick={() => openNote('resolved')}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {t('finding.mark_resolved')}
              </Button>
            )}
            {noteFor !== 'acknowledged' && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => openNote('acknowledged')}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                {t('finding.acknowledge_more')}
              </Button>
            )}
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void changeStatus('open')}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t('finding.reopen')}
          </Button>
        )}
      </div>
    </article>
  );
}
