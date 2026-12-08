'use client';

import React, { useState } from 'react';

interface RuleCard {
  id: string;
  title: string;
  severity: 'error' | 'warning';
  detail: string;
}

const RULE_GROUPS: Record<string, { label: string; rules: RuleCard[] }> = {
  lc: {
    label: 'Invoice vs LC (12)',
    rules: [
      { id: 'R01', title: 'Currency mismatch', severity: 'error', detail: 'Invoice currency must match LC ISO currency.' },
      { id: 'R02', title: 'Amount above LC limit', severity: 'error', detail: 'Checks invoice total vs LC amount + upper tolerance.' },
      { id: 'R03', title: 'Cumulative LC balance', severity: 'error', detail: 'Sums all confirmed invoices across shipments linked to the LC.' },
      { id: 'R04', title: 'Invoice after LC expiry', severity: 'error', detail: 'Catches invoices dated past LC expiry.' },
      { id: 'R05', title: 'After latest shipment date', severity: 'error', detail: 'Compares invoice date and planned ship date against LC deadline.' },
      { id: 'R06', title: 'Invoice before LC issue', severity: 'error', detail: 'Flags invoices predating LC issue date.' },
      { id: 'R07', title: 'Beneficiary vs seller', severity: 'error', detail: 'Fuzzy legal-suffix & Bengali-aware party matching.' },
      { id: 'R08', title: 'Applicant vs buyer', severity: 'error', detail: 'Compares LC applicant against invoice buyer name.' },
      { id: 'R09', title: 'LC number quoted', severity: 'warning', detail: 'Verifies normalized LC number or warns if omitted.' },
      { id: 'R10', title: 'Incoterm agreement', severity: 'warning', detail: 'Compares FOB, CIF, CFR base terms.' },
      { id: 'R11', title: 'Port of loading & discharge', severity: 'warning', detail: 'Normalizes ports and checks alignment with LC.' },
      { id: 'R23', title: 'Partial shipment check', severity: 'warning', detail: 'Flags short invoices when LC prohibits partial shipments.' },
    ],
  },
  bl_ud: {
    label: 'B/L & UD Compliance (5)',
    rules: [
      { id: 'R24', title: 'Late B/L on-board date', severity: 'error', detail: 'Flags when B/L shipped on-board date exceeds LC latest shipment date.' },
      { id: 'R25', title: 'B/L port mismatch', severity: 'error', detail: 'Compares B/L port of loading and discharge against LC ports.' },
      { id: 'R26', title: 'B/L vs Packing List totals', severity: 'error', detail: 'Verifies B/L total cartons and gross weight (±2%) against Packing List.' },
      { id: 'R27', title: 'Clean on-board & LC ref', severity: 'warning', detail: 'Flags claused/unclean B/Ls (UCP 600 Art. 27) and LC number mismatches.' },
      { id: 'R28', title: 'UD validity & LC match', severity: 'warning', detail: 'Checks BGMEA/BKMEA UD expiry against ship date and linked LC.' },
    ],
  },
  cross: {
    label: 'Invoice vs Packing List (4)',
    rules: [
      { id: 'R12', title: 'Invoice number match', severity: 'error', detail: 'Packing list must reference the exact commercial invoice number.' },
      { id: 'R13', title: 'Quantity agreement', severity: 'error', detail: 'Normalizes PCS & DOZ (×12) to catch piece mismatches.' },
      { id: 'R14', title: 'PO numbers set diff', severity: 'warning', detail: 'Lists PO numbers appearing on only one document.' },
      { id: 'R15', title: 'Consignee vs buyer', severity: 'warning', detail: 'Compares packing list consignee with invoice consignee/buyer.' },
    ],
  },
  internal: {
    label: 'Internal Math (5)',
    rules: [
      { id: 'R16', title: 'Line amounts sum to total', severity: 'error', detail: 'Verifies sum of line items equals invoice grand total (±0.05).' },
      { id: 'R17', title: 'Line arithmetic check', severity: 'warning', detail: 'Checks quantity × unit price against each line amount.' },
      { id: 'R18', title: 'Line quantities sum', severity: 'error', detail: 'Ensures line item quantities add up to header total.' },
      { id: 'R19', title: 'Carton totals & weights', severity: 'error', detail: 'Sums carton quantities and gross/net weights vs packing totals.' },
      { id: 'R20', title: 'Gross vs net weight', severity: 'error', detail: 'Catches impossible packing lists where gross weight < net weight.' },
    ],
  },
  completeness: {
    label: 'Completeness & Dates (2)',
    rules: [
      { id: 'R21', title: 'Missing required docs', severity: 'error', detail: 'Escalates from warning to error within 7 days of ship date.' },
      { id: 'R22', title: 'Date sanity & expired LC', severity: 'error', detail: 'Flags future/stale invoice dates and expired open LCs.' },
    ],
  },
};

export default function RuleCatalogueExplorer() {
  const [groupKey, setGroupKey] = useState<string>('lc');
  const activeGroup = RULE_GROUPS[groupKey];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {Object.entries(RULE_GROUPS).map(([key, grp]) => (
          <button
            key={key}
            type="button"
            onClick={() => setGroupKey(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border ${
              groupKey === key
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500 shadow-sm'
                : 'bg-surface-1 text-ink-2 border-line hover:text-ink-1 hover:border-line-strong'
            }`}
          >
            {grp.label}
          </button>
        ))}
      </div>

      <div key={groupKey} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {activeGroup.rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-xl bg-surface-1 border border-line hover:border-line-strong p-4 space-y-1.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {rule.id}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase border ${
                  rule.severity === 'error'
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                }`}
              >
                {rule.severity}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-ink-1">{rule.title}</h3>
            <p className="text-xs text-ink-2 leading-relaxed">{rule.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
