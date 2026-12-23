'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  Download,
  FileUp,
  Landmark,
  Loader2,
  Plus,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import { LcBondStatusChip } from '@/components/domain/StatusChip';
import { Banner, Button, Card, Checkbox, EmptyState, Field, Input, PageHeader, Select, StatCard, Table, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { TONE_TEXT } from '@/components/ui/badge';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { hasBengali } from '@/lib/discrepancies/labels';
import {
  computeBondBalance,
  computeLcBalance,
  daysUntilDhaka,
  deadlineTone,
  formatDaysLeft,
  formatDhakaDate,
  formatMoney,
  todayDhakaIso,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { MAX_UPLOAD_BYTES, isAllowedMime } from '@/lib/documents/constants';
import { sanitizeCsvCell } from '@/lib/security/csv';

export interface LcRowItem {
  id: string;
  lc_number: string;
  applicant_name: string | null;
  currency: string | null;
  amount: number;
  tol_plus: number;
  used: number;
  remaining: number;
  remaining_with_tolerance: number;
  expiry_date: string | null;
  latest_shipment_date: string | null;
  status: string;
}

export interface BondRowItem {
  id: string;
  kind: 'ud' | 'back_to_back_lc' | 'bond_licence';
  reference_no: string;
  issuer: string | null;
  allowed_qty: number;
  unit: string;
  used: number;
  remaining: number;
  expiry_date: string | null;
  status: string;
}

export default function BondsClient({
  lcs,
  bonds,
  shipments,
  initialTab = 'lcs',
  initialUseId = null,
}: {
  lcs: LcRowItem[];
  bonds: BondRowItem[];
  shipments: { id: string; reference: string }[];
  initialTab?: 'lcs' | 'bonds';
  initialUseId?: string | null;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const [tab, setTab] = useState<'lcs' | 'bonds'>(initialTab);
  const [uploadingLc, setUploadingLc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Bond entry form state
  const [showBondForm, setShowBondForm] = useState(false);
  const [bondKind, setBondKind] = useState<BondRowItem['kind']>('ud');
  const [bondRef, setBondRef] = useState('');
  const [bondIssuer, setBondIssuer] = useState('');
  const [bondMaterial, setBondMaterial] = useState('');
  const [bondQty, setBondQty] = useState('');
  const [bondUnit, setBondUnit] = useState('KG');
  const [bondExpiry, setBondExpiry] = useState('');
  const [savingBond, setSavingBond] = useState(false);

  // Utilization dialog state
  const [utilTarget, setUtilTarget] = useState<BondRowItem | null>(
    () => bonds.find((b) => b.id === initialUseId && b.status === 'open') ?? null
  );
  const [utilQty, setUtilQty] = useState('');
  const [utilDate, setUtilDate] = useState(() => todayDhakaIso());
  const [utilShipmentId, setUtilShipmentId] = useState('');
  const [utilNote, setUtilNote] = useState('');
  const [overridePrompt, setOverridePrompt] = useState<{ overBy: number } | null>(null);
  const [overrideChecked, setOverrideChecked] = useState(false);
  const [savingUtil, setSavingUtil] = useState(false);

  const summary = useMemo(() => {
    const openLcs = lcs.filter((l) => l.status === 'open');
    const expiringSoon =
      openLcs.filter((l) => {
        const d = daysUntilDhaka(l.expiry_date);
        return d !== null && d <= 14;
      }).length +
      bonds.filter((b) => {
        if (b.status !== 'open') return false;
        const d = daysUntilDhaka(b.expiry_date);
        return d !== null && d <= 14;
      }).length;
    const lowBalanceBonds = bonds.filter(
      (b) => b.status === 'open' && b.allowed_qty > 0 && b.remaining / b.allowed_qty <= 0.1
    ).length;
    return {
      openLcs: openLcs.length,
      activeBonds: bonds.filter((b) => b.status === 'open').length,
      expiringSoon,
      lowBalanceBonds,
    };
  }, [lcs, bonds]);

  async function handleUploadLc(file: File) {
    setError(null);
    setNotice(null);
    if (!isAllowedMime(file.type) || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setError(
        t('upload.failed')
      );
      return;
    }

    setUploadingLc(true);
    try {
      const initRes = await fetch('/api/documents/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipment_id: null,
          doc_type: 'letter_of_credit',
          filename: file.name,
          mime_type: file.type,
          size_bytes: file.size,
        }),
      });
      const initJson = (await initRes.json()) as {
        document_id?: string;
        upload_url?: string;
        error?: { message?: string };
      };
      if (!initRes.ok || !initJson.document_id || !initJson.upload_url) {
        setError(initJson.error?.message ?? t('bonds.lc_upload_start_failed'));
        return;
      }

      if (!initJson.upload_url.startsWith('demo://')) {
        const putRes = await fetch(initJson.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          setError(t('bonds.lc_storage_failed'));
          return;
        }
      }

      await fetch(`/api/documents/${encodeURIComponent(initJson.document_id)}/process`, {
        method: 'POST',
      });
      router.push(`/documents/${initJson.document_id}/review`);
    } catch {
      setError(t('bonds.lc_network'));
    } finally {
      setUploadingLc(false);
    }
  }

  async function handleCreateBond(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const qty = Number.parseFloat(bondQty);
    if (!bondRef.trim() || !Number.isFinite(qty) || qty <= 0) {
      setError(t('bonds.ref_qty_required'));
      return;
    }

    setSavingBond(true);
    try {
      const res = await fetch('/api/bonds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: bondKind,
          reference_no: bondRef.trim(),
          issuer: bondIssuer.trim() || null,
          material_description: bondMaterial.trim() || null,
          allowed_qty: qty,
          unit: bondUnit.trim() || 'KG',
          expiry_date: bondExpiry || null,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('bonds.create_failed'));
        return;
      }
      setShowBondForm(false);
      setBondRef('');
      setBondIssuer('');
      setBondMaterial('');
      setBondQty('');
      setBondExpiry('');
      setNotice(t('bonds.entry_added'));
      router.refresh();
    } finally {
      setSavingBond(false);
    }
  }

  async function handleAddUtilization(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!utilTarget) return;
    setError(null);
    const qty = Number.parseFloat(utilQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(t('bonds.qty_positive'));
      return;
    }
    if (overridePrompt && !overrideChecked) {
      setError(t('bonds.confirm_override'));
      return;
    }

    setSavingUtil(true);
    try {
      const res = await fetch(`/api/bonds/${encodeURIComponent(utilTarget.id)}/utilizations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qty_used: qty,
          used_on: utilDate,
          shipment_id: utilShipmentId || null,
          note: utilNote.trim() || null,
          override: Boolean(overridePrompt && overrideChecked),
        }),
      });
      const json = (await res.json()) as {
        code?: string;
        over_by?: number;
        error?: { code?: string; message?: string; over_by?: number };
      };
      if (
        res.status === 409 &&
        (json.code === 'exceeds_balance' || json.error?.code === 'exceeds_balance')
      ) {
        setOverridePrompt({ overBy: Number(json.over_by ?? json.error?.over_by ?? 0) });
        setOverrideChecked(false);
        return;
      }
      if (!res.ok) {
        setError(json.error?.message ?? t('bonds.util_failed'));
        return;
      }
      setUtilTarget(null);
      setUtilQty('');
      setUtilNote('');
      setOverridePrompt(null);
      setOverrideChecked(false);
      setNotice(t('bonds.util_recorded'));
      router.refresh();
    } finally {
      setSavingUtil(false);
    }
  }

  function handleExportCsv() {
    const lines =
      tab === 'lcs'
        ? [
            ['LC Number', 'Buyer', 'Currency', 'Amount', 'Used', 'Remaining', 'Rem Incl Tol', 'Expiry', 'Latest Ship', 'Status']
              .map(sanitizeCsvCell)
              .join(','),
            ...lcs.map((l) =>
              [
                l.lc_number,
                l.applicant_name ?? '',
                l.currency ?? 'USD',
                l.amount,
                l.used,
                l.remaining,
                l.remaining_with_tolerance,
                l.expiry_date ?? '',
                l.latest_shipment_date ?? '',
                l.status,
              ]
                .map(sanitizeCsvCell)
                .join(',')
            ),
          ]
        : [
            ['Kind', 'Reference', 'Issuer', 'Allowed', 'Unit', 'Used', 'Remaining', 'Expiry', 'Status']
              .map(sanitizeCsvCell)
              .join(','),
            ...bonds.map((b) =>
              [
                b.kind,
                b.reference_no,
                b.issuer ?? '',
                b.allowed_qty,
                b.unit,
                b.used,
                b.remaining,
                b.expiry_date ?? '',
                b.status,
              ]
                .map(sanitizeCsvCell)
                .join(',')
            ),
          ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exportops-${tab}-${todayDhakaIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function changeTab(next: string) {
    const value = next === 'bonds' ? 'bonds' : 'lcs';
    setTab(value);
    const url = new URL(window.location.href);
    if (value === 'bonds') url.searchParams.set('tab', 'bonds');
    else url.searchParams.delete('tab');
    window.history.replaceState(null, '', url.toString());
  }

  function openUtilization(b: BondRowItem) {
    setUtilTarget(b);
    setUtilQty('');
    setUtilNote('');
    setOverridePrompt(null);
    setOverrideChecked(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('bonds.title')}
        description={t('bonds.desc')}
        actions={
          <>
            <Button onClick={handleExportCsv}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('action.export_csv')}
            </Button>
            <Button
              onClick={() => {
                changeTab('bonds');
                setShowBondForm(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('bonds.add_bond')}
            </Button>
            <Button variant="primary" asChild>
              <label className={cn('cursor-pointer focus-within:ring-2 focus-within:ring-focus/40', uploadingLc && 'pointer-events-none opacity-60')}>
                {uploadingLc ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <FileUp className="h-4 w-4" aria-hidden="true" />}
                {uploadingLc ? t('upload.uploading') : t('bonds.upload_lc')}
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  disabled={uploadingLc}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadLc(f);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('bonds.stat_open_lcs')} value={summary.openLcs} icon={Landmark} />
        <StatCard label={t('bonds.stat_open_bonds')} value={summary.activeBonds} icon={Scale} />
        <StatCard
          label={t('bonds.stat_expiring')}
          hint={t('bonds.stat_expiring_hint')}
          value={summary.expiringSoon}
          icon={CalendarClock}
          tone={summary.expiringSoon > 0 ? 'warn' : 'neutral'}
        />
        <StatCard
          label={t('bonds.stat_low')}
          hint={t('bonds.stat_low_hint')}
          value={summary.lowBalanceBonds}
          icon={AlertTriangle}
          tone={summary.lowBalanceBonds > 0 ? 'err' : 'neutral'}
        />
      </div>

      {error && !showBondForm && !utilTarget && <Banner tone="err">{error}</Banner>}
      {notice && <Banner tone="ok">{notice}</Banner>}

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList aria-label={t('bonds.tabs')}>
          <TabsTrigger value="lcs">
            {t('bonds.tab_lcs')} <TabCount>{lcs.length}</TabCount>
          </TabsTrigger>
          <TabsTrigger value="bonds">
            {t('bonds.tab_bonds')} <TabCount>{bonds.length}</TabCount>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lcs" className="pt-4">
          {lcs.length === 0 ? (
            <Card>
              <EmptyState
                icon={Landmark}
                title={t('bonds.lcs_empty')}
                description={t('bonds.lcs_empty_desc')}
                action={
                  <Button variant="primary" asChild>
                    <label className={cn('cursor-pointer focus-within:ring-2 focus-within:ring-focus/40', uploadingLc && 'pointer-events-none opacity-60')}>
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      {t('bonds.upload_lc')}
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        disabled={uploadingLc}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadLc(f);
                          e.currentTarget.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <Card className="hidden overflow-hidden lg:block">
                <Table className="[&_td]:px-3 [&_th]:px-3">
                  <THead>
                    <tr>
                      <Th>{t('bonds.col_lc_number')}</Th>
                      <Th>{t('dash.col_buyer')}</Th>
                      <Th numeric>{t('bonds.col_amount')}</Th>
                      <Th numeric>{t('bonds.col_used')}</Th>
                      <Th numeric>{t('bonds.col_remaining')}</Th>
                      <Th numeric>{t('bonds.col_incl_tol')}</Th>
                      <Th numeric>{t('bonds.col_expiry_days')}</Th>
                      <Th numeric>{t('bonds.col_latest_ship')}</Th>
                      <Th>{t('dash.col_status')}</Th>
                    </tr>
                  </THead>
                  <TBody>
                    {lcs.map((lc) => {
                      const expDays = daysUntilDhaka(lc.expiry_date);
                      const calc = computeLcBalance({
                        amount: lc.amount,
                        tolPlus: lc.tol_plus,
                        used: lc.used,
                        expiryDaysLeft: expDays,
                        latestShipmentDaysLeft: daysUntilDhaka(lc.latest_shipment_date),
                        status: lc.status,
                      });
                      return (
                        <Tr key={lc.id} className={ROW_TINT[calc.rowTone]}>
                          <Td className="whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <RowToneIcon tone={calc.rowTone} />
                              <Link href={`/bonds/lc/${lc.id}`} className="font-mono font-semibold text-brand hover:underline">
                                {lc.lc_number}
                              </Link>
                            </span>
                          </Td>
                          <Td className={cn('max-w-[150px] truncate text-ink-1', hasBengali(lc.applicant_name) && 'font-bengali leading-relaxed')} title={lc.applicant_name ?? undefined}>
                            {lc.applicant_name || '—'}
                          </Td>
                          <Td numeric className="text-ink-1">
                            <span className="mr-1 font-mono text-[11px] text-ink-3">{lc.currency ?? 'USD'}</span>
                            {formatMoney(lc.amount)}
                          </Td>
                          <Td numeric>{formatMoney(lc.used)}</Td>
                          <Td numeric className={lc.remaining < 0 ? 'font-semibold text-err' : 'text-ink-1'}>{formatMoney(lc.remaining)}</Td>
                          <Td numeric className={lc.remaining_with_tolerance < 0 ? 'font-semibold text-err' : 'text-ink-1'}>
                            {formatMoney(lc.remaining_with_tolerance)}
                          </Td>
                          <Td numeric className="whitespace-nowrap">
                            <div className="text-ink-1">{formatDhakaDate(lc.expiry_date)}</div>
                            <div className="text-xs">
                              <DaysLeft days={lc.status === 'open' ? expDays : null} />
                            </div>
                          </Td>
                          <Td numeric className="whitespace-nowrap">{formatDhakaDate(lc.latest_shipment_date)}</Td>
                          <Td>
                            <LcBondStatusChip status={lc.status} />
                          </Td>
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              </Card>

              <ul className="space-y-3 lg:hidden">
                {lcs.map((lc) => {
                  const expDays = daysUntilDhaka(lc.expiry_date);
                  return (
                    <li key={lc.id}>
                      <Link href={`/bonds/lc/${lc.id}`} className="block space-y-3 rounded-xl border border-line bg-surface-1 p-4 hover:border-line-strong">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-brand">{lc.lc_number}</span>
                          <LcBondStatusChip status={lc.status} />
                        </div>
                        <p className={cn('text-sm text-ink-2', hasBengali(lc.applicant_name) && 'font-bengali leading-relaxed')}>
                          {lc.applicant_name || t('bonds.applicant_not_set')}
                        </p>
                        <BalanceBar
                          used={lc.used}
                          limit={lc.amount}
                          toleranceLimit={lc.amount * (1 + lc.tol_plus / 100)}
                          size="sm"
                          label={
                            lc.remaining_with_tolerance < 0
                              ? t('bonds.over_incl_tol', { amount: formatMoney(-lc.remaining_with_tolerance, lc.currency) })
                              : t('bonds.left_incl_tol', { amount: formatMoney(lc.remaining_with_tolerance, lc.currency) })
                          }
                        />
                        <div className="flex items-center justify-between text-xs text-ink-3">
                          <span>{t('bonds.expires_on', { date: formatDhakaDate(lc.expiry_date) })}</span>
                          <DaysLeft days={lc.status === 'open' ? expDays : null} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </TabsContent>

        <TabsContent value="bonds" className="space-y-4 pt-4">
          <Banner tone="info">{t('bonds.ud_coming')}</Banner>

          {bonds.length === 0 ? (
            <Card>
              <EmptyState
                icon={Scale}
                title={t('bonds.bonds_empty')}
                description={t('bonds.bonds_empty_desc')}
                action={
                  <Button variant="primary" onClick={() => setShowBondForm(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t('bonds.add_bond')}
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <Card className="hidden overflow-hidden lg:block">
                <Table>
                  <THead>
                    <tr>
                      <Th>{t('dash.col_reference')}</Th>
                      <Th>{t('bonds.col_kind')}</Th>
                      <Th>{t('bonds.col_issuer')}</Th>
                      <Th numeric>{t('bonds.col_allowed')}</Th>
                      <Th numeric>{t('bonds.col_used')}</Th>
                      <Th numeric>{t('bonds.col_remaining')}</Th>
                      <Th className="w-[160px]">{t('bonds.col_balance')}</Th>
                      <Th numeric>{t('bonds.col_expiry')}</Th>
                      <Th numeric>{t('dash.col_days_left')}</Th>
                      <Th>{t('dash.col_status')}</Th>
                      <Th>
                        <span className="sr-only">{t('hub.col_actions')}</span>
                      </Th>
                    </tr>
                  </THead>
                  <TBody>
                    {bonds.map((b) => {
                      const calc = computeBondBalance(b.allowed_qty, b.used);
                      const daysLeft = daysUntilDhaka(b.expiry_date);
                      return (
                        <Tr key={b.id}>
                          <Td className="whitespace-nowrap">
                            <Link href={`/bonds/entry/${b.id}`} className="font-mono font-semibold text-brand hover:underline">
                              {b.reference_no}
                            </Link>
                          </Td>
                          <Td className="whitespace-nowrap">{t(`kind.${b.kind}`)}</Td>
                          <Td className="max-w-[160px] truncate">{b.issuer || '—'}</Td>
                          <Td numeric className="text-ink-1">{formatQty(b.allowed_qty, b.unit)}</Td>
                          <Td numeric>{formatQty(calc.used, b.unit)}</Td>
                          <Td numeric className={calc.remaining < 0 ? 'font-semibold text-err' : 'text-ink-1'}>{formatQty(calc.remaining, b.unit)}</Td>
                          <Td>
                            <BalanceBar used={b.used} limit={b.allowed_qty} size="sm" showPercent={false} />
                          </Td>
                          <Td numeric className="whitespace-nowrap">{formatDhakaDate(b.expiry_date)}</Td>
                          <Td numeric>
                            <DaysLeft days={b.status === 'open' ? daysLeft : null} />
                          </Td>
                          <Td>
                            <LcBondStatusChip status={b.status} />
                          </Td>
                          <Td className="text-right">
                            {b.status === 'open' && (
                              <Button size="sm" variant="ghost" onClick={() => openUtilization(b)}>
                                {t('bonds.add_use')}
                              </Button>
                            )}
                          </Td>
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              </Card>

              <ul className="space-y-3 lg:hidden">
                {bonds.map((b) => {
                  const calc = computeBondBalance(b.allowed_qty, b.used);
                  const daysLeft = daysUntilDhaka(b.expiry_date);
                  return (
                    <li key={b.id} className="space-y-3 rounded-xl border border-line bg-surface-1 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/bonds/entry/${b.id}`} className="font-mono font-semibold text-brand hover:underline">
                          {b.reference_no}
                        </Link>
                        <LcBondStatusChip status={b.status} />
                      </div>
                      <p className="text-xs text-ink-3">
                        {t(`kind.${b.kind}`)}
                        {b.issuer ? ` · ${b.issuer}` : ''}
                      </p>
                      <BalanceBar used={b.used} limit={b.allowed_qty} size="sm" label={t('bonds.left_of', { remaining: formatQty(calc.remaining, b.unit), allowed: formatQty(b.allowed_qty, b.unit) })} />
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-3">
                        <span>
                          {t('bonds.expires_on', { date: formatDhakaDate(b.expiry_date) })} · <DaysLeft days={b.status === 'open' ? daysLeft : null} />
                        </span>
                        {b.status === 'open' && (
                          <Button size="sm" onClick={() => openUtilization(b)}>
                            {t('bonds.add_use')}
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={showBondForm} onOpenChange={setShowBondForm}>
        <DialogContent
          title={t('bonds.form_title')}
          description={t('bonds.form_desc')}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="ghost">{t('action.cancel')}</Button>
              </DialogClose>
              <Button type="submit" form="bond-form" variant="primary" loading={savingBond}>
                {t('bonds.save_entry')}
              </Button>
            </>
          }
        >
          <form id="bond-form" onSubmit={handleCreateBond} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('bonds.col_kind')} htmlFor="bond-kind" required>
              <Select id="bond-kind" value={bondKind} onChange={(e) => setBondKind(e.target.value as BondRowItem['kind'])}>
                <option value="ud">UD</option>
                <option value="back_to_back_lc">{t('kind.back_to_back_lc')}</option>
                <option value="bond_licence">{t('kind.bond_licence')}</option>
              </Select>
            </Field>
            <Field label={t('bonds.f_reference')} htmlFor="bond-ref" required>
              <Input id="bond-ref" required className="font-mono" placeholder="UD-2026-001" value={bondRef} onChange={(e) => setBondRef(e.target.value)} />
            </Field>
            <Field label={t('bonds.col_issuer')} htmlFor="bond-issuer">
              <Input id="bond-issuer" placeholder="BGMEA" value={bondIssuer} onChange={(e) => setBondIssuer(e.target.value)} />
            </Field>
            <Field label={t('bonds.f_expiry')} htmlFor="bond-expiry">
              <Input id="bond-expiry" type="date" value={bondExpiry} onChange={(e) => setBondExpiry(e.target.value)} />
            </Field>
            <Field label={t('bonds.f_allowed_qty')} htmlFor="bond-qty" required>
              <Input id="bond-qty" required type="number" step="any" min="0" inputMode="decimal" className="tabular-nums" value={bondQty} onChange={(e) => setBondQty(e.target.value)} />
            </Field>
            <Field label={t('bonds.f_unit')} htmlFor="bond-unit" hint={t('bonds.f_unit_hint')}>
              <Input id="bond-unit" className="uppercase" value={bondUnit} onChange={(e) => setBondUnit(e.target.value)} />
            </Field>
            <Field label={t('bonds.f_material')} htmlFor="bond-material" className="sm:col-span-2">
              <Input id="bond-material" placeholder={t('bonds.f_material_ph')} value={bondMaterial} onChange={(e) => setBondMaterial(e.target.value)} />
            </Field>
            {error && (
              <Banner tone="err" className="sm:col-span-2">
                {error}
              </Banner>
            )}
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={utilTarget !== null}
        onOpenChange={(open) => {
          if (open) return;
          setUtilTarget(null);
          const url = new URL(window.location.href);
          if (url.searchParams.has('use')) {
            url.searchParams.delete('use');
            window.history.replaceState(null, '', url.toString());
          }
        }}
      >
        <DialogContent
          title={utilTarget ? t('bonds.record_use_of', { ref: utilTarget.reference_no }) : t('bonds.record_use')}
          description={
            utilTarget
              ? t('bonds.remaining_desc', {
                  amount: formatQty(computeBondBalance(utilTarget.allowed_qty, utilTarget.used).remaining, utilTarget.unit),
                })
              : undefined
          }
          footer={
            <>
              <DialogClose asChild>
                <Button variant="ghost">{t('action.cancel')}</Button>
              </DialogClose>
              <Button type="submit" form="util-form" variant="primary" loading={savingUtil} disabled={Boolean(overridePrompt && !overrideChecked)}>
                {t('action.save')}
              </Button>
            </>
          }
        >
          {utilTarget && (
            <form id="util-form" onSubmit={handleAddUtilization} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t('bonds.f_qty_used', { unit: utilTarget.unit })} htmlFor="util-qty" required>
                  <Input
                    id="util-qty"
                    type="number"
                    step="any"
                    min="0"
                    inputMode="decimal"
                    required
                    className="text-right tabular-nums"
                    value={utilQty}
                    onChange={(e) => {
                      setUtilQty(e.target.value);
                      setOverridePrompt(null);
                      setOverrideChecked(false);
                    }}
                  />
                </Field>
                <Field label={t('bonds.f_date')} htmlFor="util-date" required>
                  <Input id="util-date" type="date" required value={utilDate} onChange={(e) => setUtilDate(e.target.value)} />
                </Field>
              </div>
              <Field label={t('hub.col_shipment')} htmlFor="util-ship" hint={t('bonds.optional')}>
                <Select id="util-ship" value={utilShipmentId} onChange={(e) => setUtilShipmentId(e.target.value)}>
                  <option value="">{t('state.none')}</option>
                  {shipments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.reference}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('bonds.f_note')} htmlFor="util-note" hint={t('bonds.f_note_hint')}>
                <Input id="util-note" value={utilNote} onChange={(e) => setUtilNote(e.target.value)} />
              </Field>
              {error && <Banner tone="err">{error}</Banner>}
              {overridePrompt && (
                <Banner tone="warn" icon={ShieldAlert}>
                  <p>
                    {t('bonds.over_prompt', { amount: formatQty(overridePrompt.overBy, utilTarget.unit) })}
                  </p>
                  <label className="mt-2 flex items-center gap-2 text-ink-1">
                    <Checkbox checked={overrideChecked} onChange={(e) => setOverrideChecked(e.target.checked)} />
                    {t('bonds.override_confirm')}
                  </label>
                </Banner>
              )}
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const ROW_TINT: Record<'red' | 'amber' | 'neutral', string> = {
  red: 'bg-err-solid/5 hover:bg-err-solid/10',
  amber: 'bg-warn-solid/10 hover:bg-warn-solid/15',
  neutral: '',
};

function RowToneIcon({ tone }: { tone: 'red' | 'amber' | 'neutral' }) {
  const { t } = useLanguage();
  if (tone === 'red') {
    return (
      <span className="inline-flex shrink-0 items-center">
        <AlertOctagon className="h-3.5 w-3.5 text-err" aria-hidden="true" />
        <span className="sr-only">{t('bonds.tone_red')}</span>
      </span>
    );
  }
  if (tone === 'amber') {
    return (
      <span className="inline-flex shrink-0 items-center">
        <AlertTriangle className="h-3.5 w-3.5 text-warn" aria-hidden="true" />
        <span className="sr-only">{t('bonds.tone_amber')}</span>
      </span>
    );
  }
  return <span className="inline-block w-3.5" aria-hidden="true" />;
}

function DaysLeft({ days }: { days: number | null }) {
  const { locale } = useLanguage();
  if (days === null) return <span className="text-ink-3">—</span>;
  const tone = deadlineTone(days);
  return (
    <span className={cn('whitespace-nowrap tabular-nums', tone === 'neutral' ? 'text-ink-2' : `font-semibold ${TONE_TEXT[tone]}`)}>
      {formatDaysLeft(days, locale)}
    </span>
  );
}

function formatQty(n: number, unit: string): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)} ${unit}`;
}
