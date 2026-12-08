'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertOctagon,
  Building2,
  Calendar,
  Compass,
  Hash,
  PackagePlus,
  Plus,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import { useToast } from '@/components/domain/ToastContext';
import PortCombobox from '@/components/workspace/PortCombobox';
import { buildMaritimeCorridor, getPortByLocode, resolveWorldPort } from '@/lib/ports';

function NewShipmentFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [reference, setReference] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [poInput, setPoInput] = useState('');
  const [poNumbers, setPoNumbers] = useState<string[]>([]);
  const [portOfLoading, setPortOfLoading] = useState('Chattogram, Bangladesh');
  const [portOfDischarge, setPortOfDischarge] = useState('');
  const [plannedShipDate, setPlannedShipDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Support pre-filling route from /ports explorer (?pol=BDCGP&pod=DEHAM)
  useEffect(() => {
    const pol = searchParams.get('pol');
    const pod = searchParams.get('pod');
    if (pol) {
      const p = getPortByLocode(pol);
      setPortOfLoading(p ? `${p.city}, ${p.country}` : pol);
    }
    if (pod) {
      const p = getPortByLocode(pod);
      setPortOfDischarge(p ? `${p.city}, ${p.country}` : pod);
    }
  }, [searchParams]);

  const seaLanePreview = useMemo(() => {
    if (!portOfLoading.trim() || !portOfDischarge.trim()) return null;
    const origin = resolveWorldPort(portOfLoading, true);
    const dest = resolveWorldPort(portOfDischarge, false);
    if (origin.locode === dest.locode) return null;
    const corridor = buildMaritimeCorridor(origin, dest);
    return { origin, dest, corridor };
  }, [portOfLoading, portOfDischarge]);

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

      notify(`Shipment ${reference.trim()} created — upload your documents now.`, 'success');
      router.push(`/shipments/${json.shipment.id}?focus=upload`);
      router.refresh();
    } catch {
      setError('Network error while creating shipment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Shipments', href: '/shipments' },
          { label: 'New shipment' },
        ]}
      />

      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-[#D2E3AA]/60 dark:bg-[#165144]/40 border border-[#165144]/20 flex items-center justify-center text-[#165144] dark:text-[#D2E3AA] shrink-0">
          <PackagePlus className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-ink-1">New shipment</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            Create a shipment workspace with UN/LOCODE port routing, then upload your invoice, packing list, B/L, or UD.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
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
              <Hash className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
              <span>
                Shipment reference <span className="text-[#DD5555]">*</span>
              </span>
            </label>
            <input
              id="reference"
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. EXP-2026-045"
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-[#165144]/40"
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
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-[#165144]/40"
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
              className="flex-1 rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-[#165144]/40"
            />
            <button
              type="button"
              onClick={addPoNumber}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-3.5 py-2 text-xs font-semibold text-ink-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
              <span>Add</span>
            </button>
          </div>
          {poNumbers.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {poNumbers.map((po) => (
                <span
                  key={po}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D2E3AA]/60 dark:bg-[#165144]/45 border border-[#165144]/25 text-xs font-mono text-[#165144] dark:text-[#D2E3AA]"
                >
                  <Tag className="w-3 h-3" />
                  <span>{po}</span>
                  <button
                    type="button"
                    aria-label={`Remove PO ${po}`}
                    onClick={() => setPoNumbers((prev) => prev.filter((item) => item !== po))}
                    className="hover:opacity-70"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* UN/LOCODE World Port Selectors + Planned Ship Date */}
        <div className="space-y-3 pt-4 border-t border-line">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <PortCombobox
              id="portOfLoading"
              label="Port of loading (POL)"
              value={portOfLoading}
              onChange={setPortOfLoading}
              placeholder="Search Chattogram, Mongla..."
              isOrigin
            />

            <PortCombobox
              id="portOfDischarge"
              label="Port of discharge (POD)"
              value={portOfDischarge}
              onChange={setPortOfDischarge}
              placeholder="Search Hamburg, Felixstowe, NYC..."
            />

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
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/40"
              />
            </div>
          </div>

          {seaLanePreview && (
            <div className="rounded-xl bg-[#D2E3AA]/35 dark:bg-[#165144]/35 border border-[#165144]/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-2 text-ink-1 font-medium">
                <Compass className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
                <span className="font-mono font-bold">
                  {seaLanePreview.origin.locode} → {seaLanePreview.dest.locode}
                </span>
                <span className="text-ink-3">·</span>
                <span>{seaLanePreview.corridor.corridorName}</span>
              </div>
              <div className="font-mono text-[11px] text-[#165144] dark:text-[#D2E3AA] font-semibold">
                {seaLanePreview.corridor.seaDistanceNm.toLocaleString()} nm ·{' '}
                {seaLanePreview.dest.transitFromCgp}
              </div>
            </div>
          )}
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
            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-[#165144]/40"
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] disabled:opacity-50 text-white dark:text-[#0b1612] font-semibold text-sm px-5 py-2.5 transition-colors shadow-sm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{submitting ? 'Creating...' : 'Create shipment'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function NewShipmentPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3 p-6">Loading shipment form...</div>}>
      <NewShipmentFormInner />
    </Suspense>
  );
}
