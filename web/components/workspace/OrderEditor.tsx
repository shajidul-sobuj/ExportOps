'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileUp, Lock, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import { Banner, Button, Card, CardBody, CardHeader, Field, Input, PageHeader, Select, Textarea } from '@/components/ui';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import { useSave } from '@/lib/hooks/use-save';
import type { MessageKey } from '@/lib/i18n/translations';
import { buildTotals, OrderDocsError, type LcTerms, type OrderLine } from '@/lib/orders/build-docs';
import { LINE_COLUMNS, parseOrderLines } from '@/lib/orders/parse-lines';

type LineDraft = Record<(typeof LINE_COLUMNS)[number], string>;

export interface EditableOrder {
  id: string;
  shipment_id: string;
  lc_id: string;
  po_number: string;
  buyer_name: string;
  buyer_address: string;
  goods_description: string;
  currency: string;
  unit_of_measure: string;
  lines: LineDraft[];
}
export interface IssuedVersion {
  id: string;
  kind: 'invoice' | 'packing_list';
  number: string;
  version: number;
  issued_on: string;
}

const EMPTY_LINE = Object.fromEntries(LINE_COLUMNS.map((c) => [c, ''])) as LineDraft;
const EMPTY_ORDER: Omit<EditableOrder, 'id'> = {
  shipment_id: '', lc_id: '', po_number: '', buyer_name: '', buyer_address: '', goods_description: '', currency: 'USD', unit_of_measure: 'PCS', lines: [EMPTY_LINE],
};
const COLUMN_LABEL: Record<(typeof LINE_COLUMNS)[number], MessageKey> = {
  style_number: 'order.style', color: 'order.color', size: 'order.size', hs_code: 'order.hs', quantity: 'order.qty', unit_price: 'order.price',
  pcs_per_carton: 'order.pcs_carton', net_kg_per_carton: 'order.net_kg', gross_kg_per_carton: 'order.gross_kg',
};
const TEXT_COLUMNS = new Set(['style_number', 'color', 'size', 'hs_code']);

const toLine = (d: LineDraft): OrderLine => {
  const num = (v: string) => (v.trim() === '' ? null : Number(v));
  return {
    style_number: d.style_number.trim(),
    color: d.color.trim() || null,
    size: d.size.trim() || null,
    hs_code: d.hs_code.trim() || null,
    quantity: num(d.quantity) ?? 0,
    unit_price: num(d.unit_price) ?? 0,
    pcs_per_carton: num(d.pcs_per_carton),
    net_kg_per_carton: num(d.net_kg_per_carton),
    gross_kg_per_carton: num(d.gross_kg_per_carton),
  };
};
const toDraft = (l: OrderLine): LineDraft =>
  Object.fromEntries(LINE_COLUMNS.map((c) => [c, l[c] === null ? '' : String(l[c])])) as LineDraft;

export default function OrderEditor({
  order,
  issued,
  lcs,
  shipments,
  today,
}: {
  order: EditableOrder | null;
  issued: IssuedVersion[];
  lcs: Record<string, LcTerms & { currency: string | null }>;
  shipments: { id: string; reference: string; lc_id: string | null }[];
  today: string;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const { save, busy } = useSave(t('order.save_failed'));
  const [form, setForm] = useState<Omit<EditableOrder, 'id'>>(order ?? EMPTY_ORDER);
  const [dirty, setDirty] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [issuing, setIssuing] = useState(false);
  const [issue, setIssue] = useState({ number: issued[0]?.number ?? '', issued_on: today });
  const fileRef = useRef<HTMLInputElement>(null);
  const lc = form.lc_id ? lcs[form.lc_id] : undefined;

  function set(patch: Partial<typeof form>) {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
  }
  function linkLc(lcId: string) {
    const terms = lcs[lcId];
    set({
      lc_id: lcId,
      ...(terms
        ? {
            buyer_name: terms.applicant_name ?? form.buyer_name,
            goods_description: terms.goods_description ?? form.goods_description,
            currency: terms.currency ?? form.currency,
          }
        : {}),
    });
  }
  function importText(text: string) {
    const { lines, errors } = parseOrderLines(text);
    setProblems(errors);
    // All or nothing: a half-imported order would silently lose quantity.
    if (errors.length === 0 && lines.length > 0) set({ lines: lines.map(toDraft) });
  }

  const lines = form.lines.map(toLine);
  let totals: string | null = null;
  let totalsProblem: string | null = null;
  if (lines.every((l) => l.style_number && l.quantity > 0)) {
    try {
      const x = buildTotals(lines);
      totals = t('order.totals', {
        quantity: x.total_quantity.toLocaleString('en-US'),
        cartons: x.total_cartons.toLocaleString('en-US'),
        amount: formatMoney(x.total_amount, form.currency),
      });
    } catch (err) {
      totalsProblem = err instanceof OrderDocsError ? err.message : t('order.save_failed');
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...form, shipment_id: form.shipment_id || null, lc_id: form.lc_id || null, lines };
    const res = await save<{ id: string }>(order ? `/api/orders/${order.id}` : '/api/orders', order ? 'PUT' : 'POST', body, t('pay.saved'));
    if (!res) return;
    setDirty(false);
    if (!order) router.replace(`/orders/${res.id}`);
  }

  const blocked = dirty ? t('order.issue_unsaved') : !form.shipment_id ? t('order.issue_needs_shipment') : totalsProblem;
  const locked = (value: string | null | undefined) => Boolean(lc && value);
  const lockHint = lc ? t('order.locked', { lc: lc.lc_number }) : undefined;

  return (
    <form className="space-y-6" onSubmit={(e) => void submit(e)}>
      <PageHeader
        eyebrow={<Link href="/orders" className="hover:underline">{t('order.title')}</Link>}
        title={order ? <span className="font-mono tracking-normal">{order.po_number}</span> : t('order.new')}
        actions={
          <>
            {order && (
              <Button onClick={() => setIssuing(true)} disabled={busy || Boolean(blocked)} title={blocked ?? undefined}>
                {t('order.issue')}
              </Button>
            )}
            <Button type="submit" variant="primary" loading={busy && !issuing} disabled={Boolean(order) && !dirty}>{t('action.save')}</Button>
          </>
        }
      />
      {order && blocked && <Banner tone="info">{blocked}</Banner>}

      <Card>
        <CardBody className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('order.po')} htmlFor="o-po" required>
            <Input id="o-po" required maxLength={60} value={form.po_number} onChange={(e) => set({ po_number: e.target.value })} />
          </Field>
          <Field label={t('order.shipment')} htmlFor="o-ship">
            <Select
              id="o-ship"
              value={form.shipment_id}
              onChange={(e) => {
                const ship = shipments.find((s) => s.id === e.target.value);
                set({ shipment_id: e.target.value });
                if (ship?.lc_id) linkLc(ship.lc_id);
              }}
            >
              <option value="">{t('order.none')}</option>
              {shipments.map((s) => <option key={s.id} value={s.id}>{s.reference}</option>)}
            </Select>
          </Field>
          <Field label={t('order.lc')} htmlFor="o-lc">
            <Select id="o-lc" value={form.lc_id} onChange={(e) => linkLc(e.target.value)}>
              <option value="">{t('order.none')}</option>
              {Object.entries(lcs).map(([id, l]) => <option key={id} value={id}>{l.lc_number}</option>)}
            </Select>
          </Field>
          <Field label={t('order.buyer')} htmlFor="o-buyer" required hint={locked(lc?.applicant_name) ? lockHint : undefined}>
            <Input id="o-buyer" required readOnly={locked(lc?.applicant_name)} value={form.buyer_name} onChange={(e) => set({ buyer_name: e.target.value })} />
          </Field>
          <Field label={t('order.buyer_address')} htmlFor="o-addr">
            <Input id="o-addr" value={form.buyer_address} onChange={(e) => set({ buyer_address: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('pay.currency')} htmlFor="o-cur" required hint={locked(lc?.currency) ? lockHint : undefined}>
              <Input id="o-cur" required minLength={3} maxLength={3} readOnly={locked(lc?.currency)} value={form.currency} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
            </Field>
            <Field label={t('order.unit')} htmlFor="o-unit" required>
              <Input id="o-unit" required value={form.unit_of_measure} onChange={(e) => set({ unit_of_measure: e.target.value })} />
            </Field>
          </div>
          <Field className="sm:col-span-2 lg:col-span-3" label={t('order.goods')} htmlFor="o-goods" required hint={locked(lc?.goods_description) ? lockHint : undefined}>
            <Textarea id="o-goods" rows={2} required readOnly={locked(lc?.goods_description)} value={form.goods_description} onChange={(e) => set({ goods_description: e.target.value })} />
          </Field>
          {lc && (
            <div className="rounded-lg border border-line bg-surface-2/50 p-4 text-sm sm:col-span-2 lg:col-span-3">
              <p className="flex items-center gap-2 font-medium text-ink-1">
                <Lock className="h-4 w-4 text-ink-3" aria-hidden="true" />
                {lockHint}
              </p>
              <p className="mt-1 text-ink-2">{t('order.locked_desc')}</p>
              <p className="mt-2 break-words text-ink-2">
                {[lc.beneficiary_name, lc.incoterm, [lc.port_of_loading, lc.port_of_discharge].filter(Boolean).join(' → ')].filter(Boolean).join(' · ')}
              </p>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={t('order.lines')}
          description={t('order.lines_desc')}
          action={
            <Button size="sm" onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {t('order.import_csv')}
            </Button>
          }
        />
        <CardBody className="space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) importText(await file.text());
            }}
          />
          <Field label={t('order.paste')} htmlFor="o-paste" hint={t('order.replace_note')}>
            <Textarea
              id="o-paste"
              rows={2}
              value=""
              onChange={() => {}}
              onPaste={(e) => {
                e.preventDefault();
                importText(e.clipboardData.getData('text/plain'));
              }}
            />
          </Field>
          {problems.length > 0 && (
            <Banner tone="err">
              <ul className="space-y-1">{problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul>
            </Banner>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr>
                  {LINE_COLUMNS.map((c) => (
                    <th key={c} scope="col" className={`px-1 pb-2 text-xs font-medium text-ink-3 ${TEXT_COLUMNS.has(c) ? 'text-left' : 'text-right'}`}>{t(COLUMN_LABEL[c])}</th>
                  ))}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {form.lines.map((line, i) => (
                  <tr key={i}>
                    {LINE_COLUMNS.map((c) => (
                      <td key={c} className="p-1">
                        <Input
                          inputSize="sm"
                          aria-label={`${t(COLUMN_LABEL[c])} ${i + 1}`}
                          className={TEXT_COLUMNS.has(c) ? undefined : 'text-right tabular-nums'}
                          type={TEXT_COLUMNS.has(c) ? 'text' : 'number'}
                          min={TEXT_COLUMNS.has(c) ? undefined : 0}
                          step={c === 'unit_price' ? 0.0001 : c.includes('_kg_') ? 0.001 : 1}
                          required={c === 'style_number' || c === 'quantity' || c === 'unit_price'}
                          value={line[c]}
                          onChange={(e) => set({ lines: form.lines.map((l, j) => (j === i ? { ...l, [c]: e.target.value } : l)) })}
                        />
                      </td>
                    ))}
                    <td className="p-1 text-right">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t('order.remove_line', { number: i + 1 })}
                        disabled={form.lines.length === 1}
                        onClick={() => set({ lines: form.lines.filter((_, j) => j !== i) })}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button size="sm" variant="ghost" onClick={() => set({ lines: [...form.lines, EMPTY_LINE] })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('order.add_line')}
            </Button>
            <p className={`text-sm font-medium tabular-nums ${totalsProblem ? 'text-warn' : 'text-ink-1'}`} aria-live="polite">{totalsProblem ?? totals}</p>
          </div>
        </CardBody>
      </Card>

      {order && (
        <Card>
          <CardHeader title={t('order.issued')} />
          {issued.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-ink-3">{t('order.issued_empty')}</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {issued.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <span className="font-medium text-ink-1">{t(d.kind === 'invoice' ? 'doctype.invoice' : 'doctype.packing_list')}</span>{' '}
                    <span className="font-mono text-ink-2">{d.number}</span>
                    <span className="block text-xs tabular-nums text-ink-3">{t('order.version', { number: d.version })} · {formatDhakaDate(d.issued_on)}</span>
                  </span>
                  <Button asChild size="sm"><Link href={`/orders/${order.id}/documents/${d.id}`}>{t('action.open')}</Link></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Dialog open={issuing} onOpenChange={(open) => !busy && setIssuing(open)}>
        <DialogContent
          size="sm"
          title={t('order.issue_title')}
          description={t('order.issue_desc')}
          footer={
            <Button
              variant="primary"
              loading={busy}
              disabled={!issue.number.trim() || !issue.issued_on}
              onClick={async () => {
                if (order && (await save(`/api/orders/${order.id}/issue`, 'POST', issue, t('order.issued_ok')))) setIssuing(false);
              }}
            >
              {t('order.issue')}
            </Button>
          }
        >
          <div className="space-y-4">
            <Field label={t('order.invoice_no')} htmlFor="i-no" required>
              <Input id="i-no" maxLength={60} value={issue.number} onChange={(e) => setIssue({ ...issue, number: e.target.value })} />
            </Field>
            <Field label={t('order.issue_date')} htmlFor="i-date" required>
              <Input id="i-date" type="date" value={issue.issued_on} onChange={(e) => setIssue({ ...issue, issued_on: e.target.value })} />
            </Field>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
