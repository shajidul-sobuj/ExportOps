'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Banknote, Plus } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import {
  Badge, Banner, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Table, TBody, Td, Textarea, Th, THead, Tr, type Tone,
} from '@/components/ui';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { useSave } from '@/lib/hooks/use-save';
import type { MessageKey } from '@/lib/i18n/translations';
import { daysToPayment, isOverdue, MANUAL_MOVES, outstanding, totalsBy, type SubmissionRow, type SubmissionStatus } from '@/lib/payments/submission';

const STATUS_TONE: Record<SubmissionStatus, Tone> = {
  preparing: 'neutral',
  sent_to_bank: 'info',
  discrepancy: 'err',
  accepted: 'brand',
  part_paid: 'warn',
  paid: 'ok',
};

type Action = 'sent_to_bank' | 'discrepancy' | 'accepted' | 'payment' | 'details';
interface FormField {
  name: string;
  label: MessageKey;
  type: 'date' | 'text' | 'money' | 'long';
  optional?: boolean;
}
const FORMS: Record<Action, { title: MessageKey; fields: FormField[] }> = {
  sent_to_bank: {
    title: 'pay.mark_sent',
    fields: [
      { name: 'sent_on', label: 'pay.f_sent_on', type: 'date' },
      { name: 'bank_reference', label: 'pay.f_bank_reference', type: 'text' },
    ],
  },
  discrepancy: { title: 'pay.mark_discrepancy', fields: [{ name: 'discrepancy_reason', label: 'pay.f_reason', type: 'long' }] },
  accepted: {
    title: 'pay.mark_accepted',
    fields: [
      { name: 'accepted_on', label: 'pay.f_accepted_on', type: 'date' },
      { name: 'payment_due', label: 'pay.f_payment_due', type: 'date' },
    ],
  },
  payment: {
    title: 'pay.record_payment',
    fields: [
      { name: 'received_on', label: 'pay.f_received_on', type: 'date' },
      { name: 'amount', label: 'pay.f_amount', type: 'money' },
      { name: 'bank_charges', label: 'pay.f_charges', type: 'money', optional: true },
      { name: 'note', label: 'pay.f_note', type: 'text', optional: true },
    ],
  },
  details: {
    title: 'pay.details',
    fields: [
      { name: 'bank_name', label: 'pay.bank', type: 'text', optional: true },
      { name: 'exp_number', label: 'pay.f_exp', type: 'text', optional: true },
    ],
  },
};

function actionsFor(status: SubmissionStatus): Action[] {
  const moves = MANUAL_MOVES[status] as Action[];
  return status === 'accepted' || status === 'part_paid' ? ['payment'] : moves;
}

export default function PaymentsClient({
  rows,
  untracked,
  today,
  canOverride,
}: {
  rows: SubmissionRow[];
  untracked: { id: string; reference: string; hasLc: boolean }[];
  today: string;
  canOverride: boolean;
}) {
  const { t } = useLanguage();
  const { save, busy } = useSave(t('pay.failed'));
  const [form, setForm] = useState<{ action: Action; row: SubmissionRow } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [tracking, setTracking] = useState(false);
  const [draft, setDraft] = useState({ shipment_id: '', present_by: '', override_reason: '' });

  const totals = useMemo(() => totalsBy(rows, today, () => ''), [rows, today]);
  const byBuyer = useMemo(() => totalsBy(rows, today, (s) => s.buyer_name ?? ''), [rows, today]);
  const byBank = useMemo(() => totalsBy(rows, today, (s) => s.bank_name ?? ''), [rows, today]);
  const speed = useMemo(() => daysToPayment(rows), [rows]);
  const fieldsOf = (action: Action, row: SubmissionRow): FormField[] =>
    action === 'sent_to_bank' && canOverride && !row.override_reason
      ? [...FORMS[action].fields, { name: 'override_reason', label: 'pay.send_override', type: 'text', optional: true }]
      : FORMS[action].fields;
  const chosen = untracked.find((s) => s.id === draft.shipment_id);

  function openForm(action: Action, row: SubmissionRow) {
    const initial: Record<string, string> = {};
    for (const f of fieldsOf(action, row)) initial[f.name] = f.type === 'date' && f.name !== 'payment_due' ? today : '';
    if (action === 'details') Object.assign(initial, { bank_name: row.bank_name ?? '', exp_number: row.exp_number ?? '' });
    setValues(initial);
    setForm({ action, row });
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const body: Record<string, unknown> = {};
    for (const f of fieldsOf(form.action, form.row)) {
      const raw = (values[f.name] ?? '').trim();
      body[f.name] = f.type === 'money' ? Number(raw || 0) : raw || (f.optional ? null : '');
    }
    const url = `/api/submissions/${encodeURIComponent(form.row.id)}`;
    const ok =
      form.action === 'payment'
        ? await save(`${url}/payments`, 'POST', body, t('pay.saved'))
        : await save(url, 'PATCH', { to: form.action, ...body }, t('pay.saved'));
    if (ok) setForm(null);
  }

  function nextDate(s: SubmissionRow): string {
    if (s.status === 'preparing') return s.present_by ? t('pay.present_on', { date: formatDhakaDate(s.present_by) }) : '—';
    if (s.status === 'sent_to_bank' || s.status === 'discrepancy') return s.sent_on ? t('pay.sent_date', { date: formatDhakaDate(s.sent_on) }) : '—';
    return s.payment_due && s.status !== 'paid' ? t('pay.due_on', { date: formatDhakaDate(s.payment_due) }) : '—';
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('pay.title')}
        description={t('pay.desc')}
        actions={
          <Button variant="primary" onClick={() => setTracking(true)} disabled={untracked.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('pay.track')}
          </Button>
        }
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={Banknote} title={t('pay.empty')} description={t('pay.track_desc')} />
        </Card>
      ) : (
        <>
          {totals.map((m) => (
            <dl key={m.currency} className="grid gap-3 sm:grid-cols-3">
              {(['waiting', 'overdue', 'received'] as const).map((k) => (
                <Card key={k} className="p-4">
                  <dt className="text-xs font-medium text-ink-3">{t(`pay.${k}`)}</dt>
                  <dd className={`mt-1 text-lg font-semibold tabular-nums ${k === 'overdue' && m.overdue > 0 ? 'text-err' : 'text-ink-1'}`}>
                    {formatMoney(m[k], m.currency)}
                  </dd>
                </Card>
              ))}
            </dl>
          ))}

          <Card>
            <Table>
              <THead>
                <Tr>
                  <Th>{t('pay.shipment')}</Th>
                  <Th>{t('pay.status')}</Th>
                  <Th numeric>{t('pay.amount')}</Th>
                  <Th numeric>{t('pay.outstanding')}</Th>
                  <Th>{t('pay.next_date')}</Th>
                  <Th aria-label={t('pay.details')} />
                </Tr>
              </THead>
              <TBody>
                {rows.map((s) => (
                  <Tr key={s.id}>
                    <Td>
                      <Link href={`/shipments/${s.shipment_id}`} className="whitespace-nowrap rounded font-mono font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                        {s.reference}
                      </Link>
                      <span className="block text-xs text-ink-3">{[s.buyer_name, s.bank_name].filter(Boolean).join(' · ')}</span>
                    </Td>
                    <Td><Badge tone={STATUS_TONE[s.status]}>{t(`pay.st_${s.status}`)}</Badge></Td>
                    <Td numeric>{formatMoney(s.invoice_amount, s.currency)}</Td>
                    <Td numeric>{formatMoney(outstanding(s), s.currency)}</Td>
                    <Td className={isOverdue(s, today) ? 'whitespace-nowrap tabular-nums text-err' : 'whitespace-nowrap tabular-nums'}>{nextDate(s)}</Td>
                    <Td>
                      <div className="flex justify-end gap-1.5">
                        {actionsFor(s.status).map((a) => (
                          <Button key={a} size="sm" onClick={() => openForm(a, s)}>{t(FORMS[a].title)}</Button>
                        ))}
                        <Button size="sm" variant="ghost" onClick={() => openForm('details', s)}>{t('pay.details')}</Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          {byBuyer.length > 0 && (
          <div className="grid gap-6">
            {([['pay.by_buyer', byBuyer, 'pay.buyer'], ['pay.by_bank', byBank, 'pay.bank']] as const).map(([title, list, head]) => (
              <Card key={title} className="min-w-0">
                <CardHeader title={t(title)} />
                <Table>
                  <THead>
                    <Tr>
                      <Th>{t(head)}</Th>
                      <Th>{t('pay.currency')}</Th>
                      <Th numeric>{t('pay.waiting')}</Th>
                      <Th numeric>{t('pay.overdue')}</Th>
                      <Th numeric>{t('pay.received')}</Th>
                      {head === 'pay.buyer' && <Th numeric>{t('pay.days_to_payment')}</Th>}
                    </Tr>
                  </THead>
                  <TBody>
                    {list.map((g) => {
                      const d = speed.get(g.group);
                      return (
                        <Tr key={`${g.group}-${g.currency}`}>
                          <Td>{g.group || t('pay.not_set')}</Td>
                          <Td>{g.currency}</Td>
                          <Td numeric>{formatMoney(g.waiting)}</Td>
                          <Td numeric>{formatMoney(g.overdue)}</Td>
                          <Td numeric>{formatMoney(g.received)}</Td>
                          {head === 'pay.buyer' && <Td numeric>{d ? t('pay.days_value', d) : '—'}</Td>}
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              </Card>
            ))}
          </div>
          )}
        </>
      )}

      <Dialog open={form !== null} onOpenChange={(open) => !open && !busy && setForm(null)}>
        {form && (
          <DialogContent size="sm" title={t(FORMS[form.action].title)} description={form.row.reference}>
            <form className="space-y-4" onSubmit={(e) => void submitForm(e)}>
              {fieldsOf(form.action, form.row).map((f) => (
                <Field key={f.name} label={t(f.label)} htmlFor={`pay-${f.name}`} required={!f.optional}>
                  {f.type === 'long' ? (
                    <Textarea id={`pay-${f.name}`} rows={3} required value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
                  ) : (
                    <Input
                      id={`pay-${f.name}`}
                      type={f.type === 'money' ? 'number' : f.type}
                      {...(f.type === 'money' ? { min: f.optional ? 0 : 0.01, step: 0.01, inputMode: 'decimal' as const, className: 'tabular-nums' } : {})}
                      required={!f.optional}
                      value={values[f.name] ?? ''}
                      onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                    />
                  )}
                </Field>
              ))}
              {form.action === 'details' && (
                <div className="space-y-3 text-sm text-ink-2">
                  {form.row.bank_reference && <p>{t('pay.f_bank_reference')}: <span className="font-mono text-ink-1">{form.row.bank_reference}</span></p>}
                  {form.row.discrepancy_reason && <p className="break-words">{t('pay.f_reason')}: {form.row.discrepancy_reason}</p>}
                  {form.row.override_reason && <Banner tone="warn">{t('pay.overridden', { reason: form.row.override_reason })}</Banner>}
                  <h3 className="font-semibold text-ink-1">{t('pay.receipts')}</h3>
                  {form.row.payments.length === 0 ? (
                    <p>{t('pay.no_receipts')}</p>
                  ) : (
                    <ul className="space-y-1.5 tabular-nums">
                      {form.row.payments.map((p) => (
                        <li key={p.id} className="flex flex-wrap justify-between gap-x-4">
                          <span>{formatDhakaDate(p.received_on)}{p.note ? ` · ${p.note}` : ''}</span>
                          <span className="text-ink-1">
                            {formatMoney(p.amount, form.row.currency)}
                            {p.bank_charges > 0 && ` (${t('pay.f_charges')}: ${formatMoney(p.bank_charges)})`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <Button type="submit" variant="primary" loading={busy}>{t('action.save')}</Button>
            </form>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={tracking} onOpenChange={(open) => !busy && setTracking(open)}>
        <DialogContent size="sm" title={t('pay.track')} description={t('pay.track_desc')}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await save('/api/submissions', 'POST', {
                shipment_id: draft.shipment_id,
                present_by: !chosen?.hasLc && draft.present_by ? draft.present_by : null,
                override_reason: chosen?.hasLc && draft.override_reason.trim() ? draft.override_reason : undefined,
              }, t('pay.saved'));
              if (ok) {
                setTracking(false);
                setDraft({ shipment_id: '', present_by: '', override_reason: '' });
              }
            }}
          >
            <Field label={t('pay.shipment')} htmlFor="track-shipment" required>
              <Select id="track-shipment" required value={draft.shipment_id} onChange={(e) => setDraft({ ...draft, shipment_id: e.target.value })}>
                <option value="">{t('pay.choose_shipment')}</option>
                {untracked.map((s) => (
                  <option key={s.id} value={s.id}>{s.reference}</option>
                ))}
              </Select>
            </Field>
            {chosen && !chosen.hasLc && (
              <Field label={t('pay.present_by')} htmlFor="track-by" hint={t('pay.present_by_hint')}>
                <Input id="track-by" type="date" value={draft.present_by} onChange={(e) => setDraft({ ...draft, present_by: e.target.value })} />
              </Field>
            )}
            {chosen?.hasLc && canOverride && (
              <Field label={t('pay.override')} htmlFor="track-override" hint={t('pay.override_hint')}>
                <Input id="track-override" value={draft.override_reason} onChange={(e) => setDraft({ ...draft, override_reason: e.target.value })} />
              </Field>
            )}
            <Button type="submit" variant="primary" loading={busy}>{t('pay.start')}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
