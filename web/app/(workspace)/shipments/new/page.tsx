'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  Anchor,
  ArrowLeft,
  Building2,
  Calendar,
  Hash,
  MapPin,
  PackagePlus,
  Plus,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';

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
        className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-1 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to shipments</span>
      </Link>

      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
          <PackagePlus className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-ink-1">New shipment</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            Create a shipment workspace, then upload your invoice and packing list.
          </p>
        </div>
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

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="reference"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
            >
              <Hash className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Shipment reference <span className="text-rose-400">*</span>
              </span>
            </label>
            <input
              id="reference"
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. EXP-2026-045"
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <div>
            <label
              htmlFor="buyerName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5 text-ink-3" />
              <span>Buyer name</span>
            </label>
            <input
              id="buyerName"
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="e.g. Northwind Retail GmbH"
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-line">
          <label
            htmlFor="poInput"
            className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
          >
            <Tag className="w-3.5 h-3.5 text-ink-3" />
            <span>PO numbers</span>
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
              placeholder="Add PO number (e.g. 4471) and press Enter"
              className="flex-1 rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
            <button
              type="button"
              onClick={addPoNumber}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2 text-xs font-medium text-ink-1 hover:bg-white/[0.06] transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add</span>
            </button>
          </div>
          {poNumbers.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {poNumbers.map((po) => (
                <span
                  key={po}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-mono text-emerald-300"
                >
                  <Tag className="w-3 h-3" />
                  <span>{po}</span>
                  <button
                    type="button"
                    aria-label={`Remove PO ${po}`}
                    onClick={() => setPoNumbers((prev) => prev.filter((item) => item !== po))}
                    className="hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-line">
          <div>
            <label
              htmlFor="portOfLoading"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
            >
              <Anchor className="w-3.5 h-3.5 text-ink-3" />
              <span>Port of loading</span>
            </label>
            <input
              id="portOfLoading"
              type="text"
              value={portOfLoading}
              onChange={(e) => setPortOfLoading(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <div>
            <label
              htmlFor="portOfDischarge"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-ink-3" />
              <span>Port of discharge</span>
            </label>
            <input
              id="portOfDischarge"
              type="text"
              value={portOfDischarge}
              onChange={(e) => setPortOfDischarge(e.target.value)}
              placeholder="e.g. Hamburg"
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <div>
            <label
              htmlFor="plannedShipDate"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-ink-3" />
              <span>Planned ship date</span>
            </label>
            <input
              id="plannedShipDate"
              type="date"
              value={plannedShipDate}
              onChange={(e) => setPlannedShipDate(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-line">
          <label
            htmlFor="notes"
            className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
          >
            <StickyNote className="w-3.5 h-3.5 text-ink-3" />
            <span>Notes</span>
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional vessel cut-off or C&F notes"
            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
          <Link
            href="/shipments"
            className="rounded-xl border border-line-strong px-4 py-2.5 text-sm text-ink-2 hover:text-ink-1 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{submitting ? 'Creating...' : 'Create shipment'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
