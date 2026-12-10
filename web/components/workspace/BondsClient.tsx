'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileBadge2,
  FileUp,
  Info,
  Landmark,
  Plus,
  PlusCircle,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import { LcBondStatusChip } from '@/components/domain/StatusChip';
import {
  computeBondBalance,
  computeLcBalance,
  daysUntilDhaka,
  formatDhakaDate,
  formatMoney,
} from '@/lib/format';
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

const KIND_LABELS: Record<BondRowItem['kind'], string> = {
  ud: 'UD',
  back_to_back_lc: 'Back-to-Back LC',
  bond_licence: 'Bond Licence',
};

export default function BondsClient({
  lcs,
  bonds,
  shipments,
}: {
  lcs: LcRowItem[];
  bonds: BondRowItem[];
  shipments: { id: string; reference: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'lcs' | 'bonds'>('lcs');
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
  const [utilTarget, setUtilTarget] = useState<BondRowItem | null>(null);
  const [utilQty, setUtilQty] = useState('');
  const [utilDate, setUtilDate] = useState(new Date().toISOString().slice(0, 10));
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
        "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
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
        setError(initJson.error?.message ?? 'Could not start LC upload.');
        return;
      }

      if (!initJson.upload_url.startsWith('demo://')) {
        const putRes = await fetch(initJson.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          setError('Could not upload LC file to storage.');
          return;
        }
      }

      await fetch(`/api/documents/${encodeURIComponent(initJson.document_id)}/process`, {
        method: 'POST',
      });
      router.push(`/documents/${initJson.document_id}/review`);
    } catch {
      setError('Network error while uploading LC.');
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
      setError('Reference number and a positive allowed quantity are required.');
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
        setError(json.error?.message ?? 'Could not create bond entry.');
        return;
      }
      setShowBondForm(false);
      setBondRef('');
      setBondIssuer('');
      setBondMaterial('');
      setBondQty('');
      setBondExpiry('');
      setNotice('Bond entry added.');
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
      setError('Enter a positive quantity used.');
      return;
    }
    if (overridePrompt && !overrideChecked) {
      setError('Confirm the override checkbox to record above remaining balance.');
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
        setError(json.error?.message ?? 'Could not record utilization.');
        return;
      }
      setUtilTarget(null);
      setUtilQty('');
      setUtilNote('');
      setOverridePrompt(null);
      setOverrideChecked(false);
      setNotice('Bond utilization recorded.');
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
    a.download = `exportops-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">
              BondIQ — LCs &amp; Bonds
            </h1>
            <p className="mt-0.5 text-sm text-ink-3">
              Track letter of credit balances with tolerance, expiry countdowns, and UD / bond utilization.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 text-sm font-medium px-3.5 py-2.5 transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            <span>Export CSV</span>
          </button>
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-sm px-4 py-2.5 transition-colors">
            <FileUp className="w-4 h-4" />
            <span>{uploadingLc ? 'Uploading LC...' : 'Upload LC'}</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              disabled={uploadingLc}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadLc(f);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setTab('bonds');
              setShowBondForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-1 text-sm font-medium px-4 py-2.5 transition-colors"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Add Bond / UD</span>
          </button>
        </div>
      </div>

      {/* KPI summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Open LCs',
            value: summary.openLcs,
            icon: Landmark,
            tone: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400',
          },
          {
            label: 'Active Bonds / UDs',
            value: summary.activeBonds,
            icon: Scale,
            tone: 'bg-teal-500/10 border-teal-500/25 text-teal-400',
          },
          {
            label: 'Expiring ≤ 14 days',
            value: summary.expiringSoon,
            icon: CalendarClock,
            tone:
              summary.expiringSoon > 0
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                : 'bg-surface-2 border-line text-ink-3',
          },
          {
            label: 'Low-balance bonds (≤10%)',
            value: summary.lowBalanceBonds,
            icon: AlertTriangle,
            tone:
              summary.lowBalanceBonds > 0
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                : 'bg-surface-2 border-line text-ink-3',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl bg-surface-1 border border-line p-3.5 flex items-center gap-3"
            >
              <span
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${item.tone}`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-lg font-bold font-mono text-ink-1 leading-tight">
                  {item.value}
                </div>
                <div className="text-[11px] text-ink-3 truncate">{item.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-line">
        <button
          type="button"
          onClick={() => setTab('lcs')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'lcs'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-ink-3 hover:text-ink-1'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>LCs</span>
          <span className="px-1.5 py-0.5 rounded-md bg-surface-2 text-[11px] font-mono text-ink-2">
            {lcs.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('bonds')}
          className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'bonds'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-ink-3 hover:text-ink-1'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>Bonds &amp; UDs</span>
          <span className="px-1.5 py-0.5 rounded-md bg-surface-2 text-[11px] font-mono text-ink-2">
            {bonds.length}
          </span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {tab === 'lcs' ? (
        lcs.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 border border-line-strong p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-base font-semibold text-ink-1">No letters of credit yet.</p>
            <p className="text-sm text-ink-3 max-w-md mx-auto">
              Upload a PDF or phone photo of an LC above to extract terms and track remaining balance with tolerance.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block rounded-2xl border border-line bg-surface-1 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/80 text-[11px] uppercase tracking-wider text-ink-3 border-b border-line">
                  <tr>
                    <th className="px-4 py-3.5 font-semibold">LC Number</th>
                    <th className="px-4 py-3.5 font-semibold">Buyer</th>
                    <th className="px-4 py-3.5 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3.5 font-semibold text-right">Used</th>
                    <th className="px-4 py-3.5 font-semibold text-right">Remaining</th>
                    <th className="px-4 py-3.5 font-semibold text-right">Rem. incl. tol.</th>
                    <th className="px-4 py-3.5 font-semibold">Expiry</th>
                    <th className="px-4 py-3.5 font-semibold">Days left</th>
                    <th className="px-4 py-3.5 font-semibold">Latest ship</th>
                    <th className="px-4 py-3.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lcs.map((lc) => {
                    const expDays = daysUntilDhaka(lc.expiry_date);
                    const shipDays = daysUntilDhaka(lc.latest_shipment_date);
                    const calc = computeLcBalance({
                      amount: lc.amount,
                      tolPlus: lc.tol_plus,
                      used: lc.used,
                      expiryDaysLeft: expDays,
                      latestShipmentDaysLeft: shipDays,
                      status: lc.status,
                    });
                    const toneBg =
                      calc.rowTone === 'red'
                        ? 'bg-rose-500/[0.07]'
                        : calc.rowTone === 'amber'
                          ? 'bg-amber-500/[0.06]'
                          : '';

                    return (
                      <tr key={lc.id} className={`${toneBg} hover:bg-surface-2/60 transition-colors`}>
                        <td className="px-4 py-3.5 font-mono font-medium">
                          <div className="flex items-center gap-2">
                            {calc.rowTone === 'red' ? (
                              <AlertOctagon
                                className="w-3.5 h-3.5 text-[#b83232] dark:text-[#FCA5A5] shrink-0"
                                aria-label="Critical risk"
                              />
                            ) : calc.rowTone === 'amber' ? (
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-amber-700 dark:text-[#EFC352] shrink-0"
                                aria-label="Attention needed"
                              />
                            ) : null}
                            <Link
                              href={`/bonds/lc/${lc.id}`}
                              className="text-[#165144] dark:text-[#41B784] hover:underline font-semibold"
                            >
                              {lc.lc_number}
                            </Link>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-ink-2 font-bengali">
                          {lc.applicant_name || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-1">
                          {formatMoney(lc.amount, lc.currency)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-2">
                          {formatMoney(lc.used, lc.currency)}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono tabular-nums ${
                            lc.remaining < 0 ? 'text-[#b83232] dark:text-[#FCA5A5] font-semibold' : 'text-ink-1'
                          }`}
                        >
                          {formatMoney(lc.remaining, lc.currency)}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono tabular-nums ${
                            lc.remaining_with_tolerance < 0
                              ? 'text-[#b83232] dark:text-[#FCA5A5] font-semibold'
                              : 'text-ink-1'
                          }`}
                        >
                          {formatMoney(lc.remaining_with_tolerance, lc.currency)}
                        </td>
                        <td className="px-4 py-3.5 text-ink-2 text-xs">
                          {formatDhakaDate(lc.expiry_date)}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-xs">
                          {expDays === null ? (
                            '—'
                          ) : expDays < 0 ? (
                            <span className="text-[#b83232] dark:text-[#FCA5A5] font-semibold">
                              {Math.abs(expDays)}d overdue
                            </span>
                          ) : (
                            <span className={expDays <= 14 ? 'text-amber-300' : 'text-ink-2'}>
                              {expDays}d
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-ink-2 text-xs">
                          {formatDhakaDate(lc.latest_shipment_date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <LcBondStatusChip status={lc.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & tablet cards */}
            <div className="lg:hidden space-y-3">
              {lcs.map((lc) => {
                const expDays = daysUntilDhaka(lc.expiry_date);
                return (
                  <Link
                    key={lc.id}
                    href={`/bonds/lc/${lc.id}`}
                    className="block rounded-2xl bg-surface-1 border border-line p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-emerald-400">
                        {lc.lc_number}
                      </span>
                      <LcBondStatusChip status={lc.status} />
                    </div>
                    <div className="text-xs text-ink-2 font-bengali">
                      {lc.applicant_name || 'Applicant not set'}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div>
                        <span className="text-ink-3 block font-sans">Remaining</span>
                        <span className={lc.remaining < 0 ? 'text-rose-400 font-semibold' : 'text-ink-1'}>
                          {formatMoney(lc.remaining, lc.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-3 block font-sans">Expiry</span>
                        <span className="text-ink-1">
                          {formatDhakaDate(lc.expiry_date)}
                          {expDays !== null ? ` (${expDays < 0 ? `${Math.abs(expDays)}d overdue` : `${expDays}d`})` : ''}
                        </span>
                      </div>
                    </div>
                    <BalanceBar
                      used={lc.used}
                      limit={lc.amount}
                      toleranceLimit={lc.amount * (1 + lc.tol_plus / 100)}
                    />
                  </Link>
                );
              })}
            </div>
          </>
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#165144]/20 dark:border-[#41B784]/30 bg-[#D2E3AA]/35 dark:bg-[#165144]/30 px-4 py-3 text-xs text-[#165144] dark:text-[#D2E3AA] flex items-center gap-2.5">
            <Info className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
            <span>
              Upload BGMEA Utilization Declarations (UD) in Document Hub for auto-extraction, or maintain UD, back-to-back LC, and bond licence balances directly here.
            </span>
          </div>

          {showBondForm && (
            <form
              onSubmit={handleCreateBond}
              className="rounded-2xl bg-surface-1 border border-line-strong p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink-1 flex items-center gap-2">
                  <Scale className="w-4 h-4 text-emerald-400" />
                  <span>New Bond / UD Entry</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBondForm(false)}
                  aria-label="Close form"
                  className="p-1 text-ink-3 hover:text-ink-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={bondKind}
                  onChange={(e) => setBondKind(e.target.value as BondRowItem['kind'])}
                  aria-label="Bond kind"
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                >
                  <option value="ud">UD</option>
                  <option value="back_to_back_lc">Back-to-Back LC</option>
                  <option value="bond_licence">Bond Licence</option>
                </select>
                <input
                  required
                  placeholder="Reference no. (e.g. UD-2026-001)"
                  value={bondRef}
                  onChange={(e) => setBondRef(e.target.value)}
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  placeholder="Issuer (e.g. BGMEA / BKMEA)"
                  value={bondIssuer}
                  onChange={(e) => setBondIssuer(e.target.value)}
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Allowed qty"
                  value={bondQty}
                  onChange={(e) => setBondQty(e.target.value)}
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  placeholder="Unit (e.g. KG, YDS)"
                  value={bondUnit}
                  onChange={(e) => setBondUnit(e.target.value)}
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  type="date"
                  value={bondExpiry}
                  onChange={(e) => setBondExpiry(e.target.value)}
                  aria-label="Expiry date"
                  className="rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <input
                placeholder="Material description (optional)"
                value={bondMaterial}
                onChange={(e) => setBondMaterial(e.target.value)}
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBondForm(false)}
                  className="rounded-xl border border-line-strong px-3.5 py-2 text-xs text-ink-2 hover:text-ink-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBond}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
                >
                  {savingBond ? 'Saving...' : 'Save entry'}
                </button>
              </div>
            </form>
          )}

          {bonds.length === 0 ? (
            <div className="rounded-2xl bg-surface-1 border border-line p-10 text-center space-y-2">
              <Scale className="w-7 h-7 text-ink-3/60 mx-auto" />
              <p className="text-sm text-ink-3">No bond or UD entries recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bonds.map((b) => {
                const calc = computeBondBalance(b.allowed_qty, b.used);
                const daysLeft = daysUntilDhaka(b.expiry_date);
                const KindIcon =
                  b.kind === 'back_to_back_lc'
                    ? Landmark
                    : b.kind === 'bond_licence'
                      ? FileBadge2
                      : Scale;
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-4 sm:p-5 space-y-3 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                          <KindIcon className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-medium">
                              {KIND_LABELS[b.kind]}
                            </span>
                            <Link
                              href={`/bonds/entry/${b.id}`}
                              className="font-mono font-semibold text-emerald-400 hover:underline"
                            >
                              {b.reference_no}
                            </Link>
                            <LcBondStatusChip status={b.status} />
                          </div>
                          <div className="mt-1.5 text-xs text-ink-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span>
                              Allowed: <strong className="font-mono text-ink-2">{b.allowed_qty} {b.unit}</strong>
                            </span>
                            <span>&middot;</span>
                            <span>
                              Used: <strong className="font-mono text-ink-2">{calc.used} {b.unit}</strong>
                            </span>
                            <span>&middot;</span>
                            <span>
                              Remaining:{' '}
                              <strong
                                className={`font-mono ${
                                  calc.remaining < 0 ? 'text-rose-400' : 'text-ink-1'
                                }`}
                              >
                                {calc.remaining} {b.unit}
                              </strong>
                            </span>
                            <span>&middot;</span>
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3" />
                              <span>
                                Expiry: {formatDhakaDate(b.expiry_date)}
                                {daysLeft !== null
                                  ? daysLeft < 0
                                    ? ` (${Math.abs(daysLeft)}d overdue)`
                                    : ` (${daysLeft}d)`
                                  : ''}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUtilTarget(b);
                          setOverridePrompt(null);
                          setOverrideChecked(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Add utilization</span>
                      </button>
                    </div>
                    <BalanceBar used={b.used} limit={b.allowed_qty} />
                  </div>
                );
              })}
            </div>
          )}

          {utilTarget && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <form
                onSubmit={handleAddUtilization}
                className="max-w-md w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl animate-scale-up"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink-1 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-emerald-400" />
                    <span>Record utilization — {utilTarget.reference_no}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setUtilTarget(null)}
                    aria-label="Close modal"
                    className="p-1 text-ink-3 hover:text-ink-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1">
                      Quantity used ({utilTarget.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={utilQty}
                      onChange={(e) => setUtilQty(e.target.value)}
                      className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={utilDate}
                      onChange={(e) => setUtilDate(e.target.value)}
                      className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1">
                      Shipment (optional)
                    </label>
                    <select
                      value={utilShipmentId}
                      onChange={(e) => setUtilShipmentId(e.target.value)}
                      className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                    >
                      <option value="">None</option>
                      {shipments.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.reference}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1">Note</label>
                    <input
                      type="text"
                      value={utilNote}
                      onChange={(e) => setUtilNote(e.target.value)}
                      placeholder="Optional challan or material reference"
                      className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                    />
                  </div>

                  {overridePrompt && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2 text-xs text-amber-200">
                      <p className="flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          This is {overridePrompt.overBy} {utilTarget.unit} above the remaining
                          balance. Record anyway?
                        </span>
                      </p>
                      <label className="flex items-center gap-2 cursor-pointer pl-6">
                        <input
                          type="checkbox"
                          checked={overrideChecked}
                          onChange={(e) => setOverrideChecked(e.target.checked)}
                        />
                        <span>Yes, record override (will be audited)</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-line">
                  <button
                    type="button"
                    onClick={() => setUtilTarget(null)}
                    className="rounded-xl border border-line-strong px-3.5 py-2 text-xs text-ink-2 hover:text-ink-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingUtil}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
                  >
                    {savingUtil ? 'Saving...' : 'Save utilization'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
