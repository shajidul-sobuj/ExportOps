'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertOctagon, Pencil, Save, X } from 'lucide-react';

export interface LcEditableFields {
  id: string;
  lc_number: string;
  currency: string;
  amount: number;
  tol_plus: number;
  tol_minus: number;
  expiry_date: string | null;
  latest_shipment_date: string | null;
  presentation_days: number | null;
  incoterm: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
}

export default function LcEditModalButton({ lc }: { lc: LcEditableFields }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(lc.amount));
  const [tolPlus, setTolPlus] = useState(String(lc.tol_plus));
  const [tolMinus, setTolMinus] = useState(String(lc.tol_minus));
  const [expiryDate, setExpiryDate] = useState(lc.expiry_date ?? '');
  const [latestShipDate, setLatestShipDate] = useState(lc.latest_shipment_date ?? '');
  const [presentationDays, setPresentationDays] = useState(
    lc.presentation_days !== null ? String(lc.presentation_days) : ''
  );
  const [incoterm, setIncoterm] = useState(lc.incoterm ?? '');
  const [pol, setPol] = useState(lc.port_of_loading ?? '');
  const [pod, setPod] = useState(lc.port_of_discharge ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/lcs/${encodeURIComponent(lc.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number.parseFloat(amount),
          tol_plus: Number.parseFloat(tolPlus) || 0,
          tol_minus: Number.parseFloat(tolMinus) || 0,
          expiry_date: expiryDate || null,
          latest_shipment_date: latestShipDate || null,
          presentation_days: presentationDays ? Number.parseInt(presentationDays, 10) : null,
          incoterm: incoterm.trim() || null,
          port_of_loading: pol.trim() || null,
          port_of_discharge: pod.trim() || null,
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Could not update LC terms.');
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError('Network error while updating LC terms.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-1 transition-colors"
      >
        <Pencil className="w-3.5 h-3.5 text-emerald-500" />
        <span>Edit terms</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit LC terms"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl animate-scale-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-1">
                Edit LC Terms — <span className="font-mono">{lc.lc_number}</span>
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close modal"
                className="p-1 text-ink-3 hover:text-ink-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2"
              >
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-ink-2 mb-1">Amount ({lc.currency})</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Tolerance + (%)</label>
                <input
                  type="number"
                  step="any"
                  value={tolPlus}
                  onChange={(e) => setTolPlus(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Tolerance - (%)</label>
                <input
                  type="number"
                  step="any"
                  value={tolMinus}
                  onChange={(e) => setTolMinus(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Expiry date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Latest shipment</label>
                <input
                  type="date"
                  value={latestShipDate}
                  onChange={(e) => setLatestShipDate(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Presentation (days)</label>
                <input
                  type="number"
                  value={presentationDays}
                  onChange={(e) => setPresentationDays(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Incoterm</label>
                <input
                  type="text"
                  value={incoterm}
                  onChange={(e) => setIncoterm(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Port of loading</label>
                <input
                  type="text"
                  value={pol}
                  onChange={(e) => setPol(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-2 mb-1">Port of discharge</label>
                <input
                  type="text"
                  value={pod}
                  onChange={(e) => setPod(e.target.value)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-line-strong px-4 py-2 text-xs text-ink-2 hover:text-ink-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save terms'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
