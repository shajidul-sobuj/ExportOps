'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Plus, Square, SquareCheck } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import { Badge, Button, Card, CardHeader, Field, Input, Select, Textarea } from '@/components/ui';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { hasBengali } from '@/lib/discrepancies/labels';
import { useSave } from '@/lib/hooks/use-save';
import type { RequirementRow } from '@/lib/shipments/required-docs';
import { cn } from '@/lib/utils';

export default function LcChecklistCard({
  shipmentId,
  hasLc,
  rows,
  otherFiles,
  canWaive,
}: {
  shipmentId: string;
  hasLc: boolean;
  rows: RequirementRow[];
  /** Confirmed files uploaded as "Other", offered for documents we cannot read. */
  otherFiles: { id: string; name: string }[];
  canWaive: boolean;
}) {
  const { t } = useLanguage();
  const { save, busy } = useSave(t('req.failed'));
  const [waiving, setWaiving] = useState<RequirementRow | null>(null);
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ kind: 'document', label: '', stage: 'bank' });

  const patch = (row: RequirementRow, body: Record<string, unknown>) =>
    save(`/api/requirements/${encodeURIComponent(row.id)}`, 'PATCH', body);

  return (
    <Card>
      <CardHeader
        title={t('req.title')}
        description={hasLc ? t('req.desc') : t('req.no_lc')}
        action={
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('req.add')}
          </Button>
        }
      />
      {(['ship', 'bank'] as const).map((stage) => {
        const group = rows.filter((r) => r.stage === stage);
        if (group.length === 0) return null;
        return (
          <section key={stage} aria-label={t(`req.${stage}_stage`)}>
            <h3 className="border-t border-line bg-surface-2/50 px-5 py-2 text-xs font-semibold text-ink-2">{t(`req.${stage}_stage`)}</h3>
            <ul className="divide-y divide-line border-t border-line">
              {group.map((r) => {
                const done = Boolean(r.done_at);
                const Icon = r.kind === 'condition' ? (done ? SquareCheck : Square) : done ? CheckCircle2 : Circle;
                const label = (
                  <>
                    <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', done ? 'text-ok' : 'text-ink-3')} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className={cn('block break-words font-medium text-ink-1', hasBengali(r.label) && 'font-bengali leading-relaxed')}>{r.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-3">
                        {r.waived_reason
                          ? t('req.waived', { reason: r.waived_reason })
                          : r.kind === 'condition'
                            ? t('req.condition')
                            : r.originals !== null || r.copies !== null
                              ? t('req.copies', { originals: r.originals ?? 0, copies: r.copies ?? 0 })
                              : null}
                      </span>
                      {done && r.kind === 'document' && !r.doc_type && <span className="mt-0.5 block text-xs text-ink-3">{t('req.file_only')}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
                    {r.kind === 'condition' ? (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        disabled={busy}
                        onClick={() => void patch(r, { action: done ? 'untick' : 'tick' })}
                        className="flex min-w-0 flex-1 basis-60 items-start gap-2.5 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                      >
                        {label}
                      </button>
                    ) : (
                      <div className="flex min-w-0 flex-1 basis-60 items-start gap-2.5">{label}</div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      {r.kind === 'document' && !r.doc_type && !done && (
                        <Select
                          inputSize="sm"
                          aria-label={t('req.attach_for', { label: r.label })}
                          value=""
                          disabled={busy || otherFiles.length === 0}
                          onChange={(e) => e.target.value && void patch(r, { action: 'attach', document_id: e.target.value })}
                        >
                          <option value="">{t(otherFiles.length > 0 ? 'req.attach' : 'req.no_files')}</option>
                          {otherFiles.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </Select>
                      )}
                      {r.kind === 'document' && !r.doc_type && done && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void patch(r, { action: 'detach' })}>
                          {t('req.detach')}
                        </Button>
                      )}
                      {r.document_id && (
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/documents/${r.document_id}/review`}>{t('action.open')}</Link>
                        </Button>
                      )}
                      {canWaive && !done && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            if (r.waived_reason) void patch(r, { action: 'unwaive' });
                            else {
                              setReason('');
                              setWaiving(r);
                            }
                          }}
                        >
                          {t(r.waived_reason ? 'req.unwaive' : 'req.waive')}
                        </Button>
                      )}
                      {canWaive && r.source === 'manual' && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void save(`/api/requirements/${encodeURIComponent(r.id)}`, 'DELETE')}>
                          {t('req.remove')}
                        </Button>
                      )}
                      <Badge tone={done ? 'ok' : r.waived_reason ? 'neutral' : 'warn'}>{t(done ? 'req.done' : 'req.open')}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <Dialog open={waiving !== null} onOpenChange={(open) => !open && !busy && setWaiving(null)}>
        <DialogContent size="sm" title={t('req.waive_title')} description={t('req.waive_desc')}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (waiving && (await patch(waiving, { action: 'waive', reason }))) setWaiving(null);
            }}
          >
            <Field label={t('req.reason')} htmlFor="waive-reason" required>
              <Input id="waive-reason" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} required />
            </Field>
            <Button type="submit" variant="primary" loading={busy}>{t('req.waive')}</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={(open) => !busy && setAdding(open)}>
        <DialogContent size="sm" title={t('req.add_title')}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await save(`/api/shipments/${encodeURIComponent(shipmentId)}/requirements`, 'POST', draft)) {
                setAdding(false);
                setDraft({ kind: 'document', label: '', stage: 'bank' });
              }
            }}
          >
            <Field label={t('req.kind')} htmlFor="req-kind">
              <Select id="req-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                <option value="document">{t('req.kind_document')}</option>
                <option value="condition">{t('req.kind_condition')}</option>
              </Select>
            </Field>
            <Field label={t('req.label')} htmlFor="req-label" required>
              <Textarea id="req-label" rows={3} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} required minLength={2} maxLength={500} />
            </Field>
            <Field label={t('req.stage')} htmlFor="req-stage">
              <Select id="req-stage" value={draft.stage} onChange={(e) => setDraft({ ...draft, stage: e.target.value })}>
                <option value="bank">{t('req.bank_stage')}</option>
                <option value="ship">{t('req.ship_stage')}</option>
              </Select>
            </Field>
            <Button type="submit" variant="primary" loading={busy}>{t('action.add')}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
