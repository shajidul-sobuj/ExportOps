'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileUp, Plus, ShieldCheck } from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import {
  computeBondBalance,
  computeLcBalance,
  daysUntilDhaka,
  formatDhakaDate,
  formatMoney,
} from '@/lib/format';
import { MAX_UPLOAD_BYTES, isAllowedMime } from '@/lib/documents/constants';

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

      const putRes = await fetch(initJson.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) {
        setError('Could not upload LC file to storage.');
        return;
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
      if (res.status === 409 && (json.code === 'exceeds_balance' || json.error?.code === 'exceeds_balance')) {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-1">BondIQ — LCs &amp; Bonds</h1>
          <p className="mt-1 text-sm text-ink-3">
            Track letter of credit balances with tolerance, expiry countdowns, and UD / bond utilization.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2 transition-colors">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 text-sm font-medium px-3.5 py-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Bond / UD</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-line">
        <button
          type="button"
          onClick={() => setTab('lcs')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            tab === 'lcs'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-ink-3 hover:text-ink-1'
          }`}
        >
          LCs ({lcs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bonds')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            tab === 'bonds'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-ink-3 hover:text-ink-1'
          }`}
        >
          Bonds &amp; UDs ({bonds.length})
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {tab === 'lcs' ? (
        lcs.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 border border-line-strong p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-base font-medium text-ink-1">No letters of credit yet.</p>
            <p className="text-sm text-ink-3">
              Upload a PDF or phone photo of an LC above to extract terms and track remaining balance.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-surface-1 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2/80 text-xs uppercase tracking-wider text-ink-3 border-b border-line">
                <tr>
                  <th className="px-4 py-3">LC Number</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Used</th>
                  <th className="px-4 py-3">Remaining</th>
                  <th className="px-4 py-3">Rem. incl. tol.</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Days left</th>
                  <th className="px-4 py-3">Latest ship</th>
                  <th className="px-4 py-3">Status</th>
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
                      ? 'bg-rose-500/[0.08]'
                      : calc.rowTone === 'amber'
                        ? 'bg-amber-500/[0.07]'
                        : '';

                  return (
                    <tr key={lc.id} className={`${toneBg} hover:bg-white/[0.03]`}>
                      <td className="px-4 py-3 font-mono font-medium">
                        <Link
                          href={`/bonds/lc/${lc.id}`}
                          className="text-emerald-400 hover:underline"
                        >
                          {lc.lc_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-ink-2 font-bengali">{lc.applicant_name || '—'}</td>
                      <td className="px-4 py-3 font-mono text-ink-1">
                        {formatMoney(lc.amount, lc.currency)}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-2">
                        {formatMoney(lc.used, lc.currency)}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-1">
                        {formatMoney(lc.remaining, lc.currency)}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-1">
                        {formatMoney(lc.remaining_with_tolerance, lc.currency)}
                      </td>
                      <td className="px-4 py-3 text-ink-2">{formatDhakaDate(lc.expiry_date)}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {expDays === null ? '—' : expDays < 0 ? `${Math.abs(expDays)}d overdue` : `${expDays}d`}
                      </td>
                      <td className="px-4 py-3 text-ink-2">
                        {formatDhakaDate(lc.latest_shipment_date)}
                      </td>
                      <td className="px-4 py-3 capitalize text-xs text-ink-2">{lc.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
            UD upload and reading is coming soon. In v1, maintain your UD, back-to-back LC, and bond licence balances here.
          </div>

          {showBondForm && (
            <form
              onSubmit={handleCreateBond}
              className="rounded-2xl bg-surface-1 border border-line-strong p-5 space-y-4"
            >
              <h2 className="text-sm font-semibold text-ink-1">New Bond / UD Entry</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={bondKind}
                  onChange={(e) => setBondKind(e.target.value as BondRowItem['kind'])}
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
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
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  placeholder="Issuer (e.g. BGMEA / BKMEA)"
                  value={bondIssuer}
                  onChange={(e) => setBondIssuer(e.target.value)}
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Allowed qty"
                  value={bondQty}
                  onChange={(e) => setBondQty(e.target.value)}
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  placeholder="Unit (e.g. KG, YDS)"
                  value={bondUnit}
                  onChange={(e) => setBondUnit(e.target.value)}
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
                <input
                  type="date"
                  value={bondExpiry}
                  onChange={(e) => setBondExpiry(e.target.value)}
                  className="rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <input
                placeholder="Material description (optional)"
                value={bondMaterial}
                onChange={(e) => setBondMaterial(e.target.value)}
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBondForm(false)}
                  className="rounded-lg border border-line-strong px-3 py-1.5 text-xs text-ink-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBond}
                  className="rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs px-4 py-1.5"
                >
                  {savingBond ? 'Saving...' : 'Save entry'}
                </button>
              </div>
            </form>
          )}

          {bonds.length === 0 ? (
            <div className="rounded-2xl bg-surface-1 border border-line p-8 text-center text-sm text-ink-3">
              No bond or UD entries recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {bonds.map((b) => {
                const calc = computeBondBalance(b.allowed_qty, b.used);
                const daysLeft = daysUntilDhaka(b.expiry_date);
                return (
                  <div
                    key={b.id}
                    className="rounded-xl bg-surface-1 border border-line p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] px-2 py-0.5 rounded bg-surface-2 border border-line text-ink-3">
                            {KIND_LABELS[b.kind]}
                          </span>
                          <Link
                            href={`/bonds/entry/${b.id}`}
                            className="font-mono font-semibold text-emerald-400 hover:underline"
                          >
                            {b.reference_no}
                          </Link>
                        </div>
                        <div className="mt-1 text-xs text-ink-3">
                          Allowed: {b.allowed_qty} {b.unit} &middot; Used: {calc.used} {b.unit} &middot; Remaining:{' '}
                          <span className={calc.remaining < 0 ? 'text-rose-400 font-semibold' : 'text-ink-1'}>
                            {calc.remaining} {b.unit}
                          </span>{' '}
                          &middot; Expiry: {formatDhakaDate(b.expiry_date)}
                          {daysLeft !== null ? ` (${daysLeft}d)` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUtilTarget(b);
                          setOverridePrompt(null);
                          setOverrideChecked(false);
                        }}
                        className="rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink-1"
                      >
                        Add utilization
                      </button>
                    </div>
                    <BalanceBar used={b.used} limit={b.allowed_qty} />
                  </div>
                );
              })}
            </div>
          )}

          {utilTarget && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <form
                onSubmit={handleAddUtilization}
                className="max-w-md w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl"
              >
                <h2 className="text-base font-semibold text-ink-1">
                  Record utilization for {utilTarget.reference_no}
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-ink-2 mb-1">
                      Quantity used ({utilTarget.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={utilQty}
                      onChange={(e) => setUtilQty(e.target.value)}
                      className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-ink-2 mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={utilDate}
                      onChange={(e) => setUtilDate(e.target.value)}
                      className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-ink-2 mb-1">Shipment (optional)</label>
                    <select
                      value={utilShipmentId}
                      onChange={(e) => setUtilShipmentId(e.target.value)}
                      className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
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
                    <label className="block text-xs text-ink-2 mb-1">Note</label>
                    <input
                      type="text"
                      value={utilNote}
                      onChange={(e) => setUtilNote(e.target.value)}
                      className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                    />
                  </div>

                  {overridePrompt && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 text-xs text-amber-200">
                      <p>
                        This is {overridePrompt.overBy} {utilTarget.unit} above the remaining
                        balance. Record anyway?
                      </p>
                      <label className="flex items-center gap-2 cursor-pointer">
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

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUtilTarget(null)}
                    className="rounded-lg border border-line-strong px-3.5 py-2 text-xs text-ink-2"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingUtil}
                    className="rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs px-4 py-2"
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
