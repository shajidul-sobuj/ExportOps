'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, X } from 'lucide-react';

export default function NewShipmentPage() {
  const router = useRouter();
  const [reference, setReference] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [poInput, setPoInput] = useState('');
  const [poNumbers, setPoNumbers] = useState<string[]>([]);
  const [portOfLoading, setPortOfLoading] = useState('Chattogram');
  const [portOfDischarge, setPortOfDischarge] = useState('');
  const [plannedShipDate, setPlannedShipDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addPoNumber() {
    const cleaned = poInput.trim();
    if (!cleaned || poNumbers.includes(cleaned)) {
      setPoInput('');
      return;
    }
    setPoNumbers((prev) => [...prev, cleaned]);
    setPoInput('');
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!reference.trim()) {
      setError('Shipment reference is required.');
      return;
    }

    const finalPos = poInput.trim()
      ? Array.from(new Set([...poNumbers, poInput.trim()]))
      : poNumbers;

    setSubmitting(true);
    try {
      const res = await fetch('/api/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: reference.trim(),
          buyer_name: buyerName.trim() || null,
          po_numbers: finalPos,
          port_of_loading: portOfLoading.trim() || null,
          port_of_discharge: portOfDischarge.trim() || null,
          planned_ship_date: plannedShipDate || null,
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        shipment?: { id: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.shipment) {
        setError(json.error?.message ?? 'Could not create shipment.');
        return;
      }

      router.push(`/shipments/${json.shipment.id}?focus=upload`);
      router.refresh();
    } catch {
      setError('Network error while creating shipment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Link
        href="/shipments"
        className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to shipments</span>
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-ink-1">New shipment</h1>
        <p className="mt-1 text-sm text-ink-3">
          Create a shipment workspace, then upload your invoice and packing list.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reference" className="block text-xs font-medium text-ink-2 mb-1.5">
              Shipment reference <span className="text-rose-400">*</span>
            </label>
            <input
              id="reference"
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. EXP-2026-045"
              className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
            />
          </div>

          <div>
            <label htmlFor="buyerName" className="block text-xs font-medium text-ink-2 mb-1.5">
              Buyer name
            </label>
            <input
              id="buyerName"
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="e.g. Northwind Retail GmbH"
              className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
            />
          </div>
        </div>

        <div>
          <label htmlFor="poInput" className="block text-xs font-medium text-ink-2 mb-1.5">
            PO numbers
          </label>
          <div className="flex gap-2">
            <input
              id="poInput"
              type="text"
              value={poInput}
              onChange={(e) => setPoInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addPoNumber();
                }
              }}
              placeholder="Add PO number (e.g. 4471)"
              className="flex-1 rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 font-mono"
            />
            <button
              type="button"
              onClick={addPoNumber}
              className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-xs text-ink-1 hover:bg-white/[0.06]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
          {poNumbers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {poNumbers.map((po) => (
                <span
                  key={po}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-xs font-mono text-emerald-300"
                >
                  {po}
                  <button
                    type="button"
                    aria-label={`Remove PO ${po}`}
                    onClick={() => setPoNumbers((prev) => prev.filter((item) => item !== po))}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="portOfLoading" className="block text-xs font-medium text-ink-2 mb-1.5">
              Port of loading
            </label>
            <input
              id="portOfLoading"
              type="text"
              value={portOfLoading}
              onChange={(e) => setPortOfLoading(e.target.value)}
              className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
            />
          </div>

          <div>
            <label htmlFor="portOfDischarge" className="block text-xs font-medium text-ink-2 mb-1.5">
              Port of discharge
            </label>
            <input
              id="portOfDischarge"
              type="text"
              value={portOfDischarge}
              onChange={(e) => setPortOfDischarge(e.target.value)}
              placeholder="e.g. Hamburg"
              className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
            />
          </div>

          <div>
            <label htmlFor="plannedShipDate" className="block text-xs font-medium text-ink-2 mb-1.5">
              Planned ship date
            </label>
            <input
              id="plannedShipDate"
              type="date"
              value={plannedShipDate}
              onChange={(e) => setPlannedShipDate(e.target.value)}
              className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
            />
          </div>
        </div>

        <div>
          <label htmlFor="notes" className="block text-xs font-medium text-ink-2 mb-1.5">
            Notes
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional vessel cut-off or C&F notes"
            className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/shipments"
            className="rounded-lg border border-line-strong px-4 py-2 text-sm text-ink-2 hover:text-ink-1"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-5 py-2 transition-colors"
          >
            {submitting ? 'Creating...' : 'Create shipment'}
          </button>
        </div>
      </form>
    </div>
  );
}
