'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { formatDhakaDate } from '@/lib/format';

export interface AdminCompanyRow {
  id: string;
  name: string;
  plan: string;
  plan_expires_at: string | null;
  created_at: string;
  members_count: number;
  docs_this_month: number;
  shipments_this_month: number;
}

export interface AdminPlanRequestRow {
  id: string;
  company_name: string;
  requested_plan: string;
  message: string | null;
  status: string;
  created_at: string;
}

export interface AdminMetrics {
  totalDocsProcessed: number;
  failedDocs: number;
  failureRatePct: number;
  avgCostUsd: number;
  monthCostUsd: number;
  avgHumanEditedFields: number;
  activeCompanies7d: number;
}

export default function AdminConsoleClient({
  companies,
  planRequests,
  metrics,
  showFreeTierWarning,
}: {
  companies: AdminCompanyRow[];
  planRequests: AdminPlanRequestRow[];
  metrics: AdminMetrics;
  showFreeTierWarning: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function updatePlan(companyId: string, plan: string, extendDays?: number) {
    setBusyId(companyId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(companyId)}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, extend_days: extendDays }),
      });
      if (res.ok) {
        setFeedback('Company plan updated.');
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function updateRequestStatus(reqId: string, status: string) {
    setBusyId(reqId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/plan-requests/${encodeURIComponent(reqId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setFeedback('Request status updated.');
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-1 flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <span>Platform Admin Console</span>
        </h1>
        <p className="mt-1 text-sm text-ink-3">
          Internal metrics, company plans, and upgrade request queue.
        </p>
      </div>

      {showFreeTierWarning && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-200"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>Free-tier AI key in use: do not process real customer documents.</span>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Platform metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Docs processed', value: String(metrics.totalDocsProcessed) },
          { label: 'Failure rate', value: `${metrics.failureRatePct.toFixed(1)}%` },
          { label: 'Avg cost / doc', value: `$${metrics.avgCostUsd.toFixed(4)}` },
          { label: 'Month AI spend', value: `$${metrics.monthCostUsd.toFixed(2)}` },
          { label: 'Avg fields edited', value: metrics.avgHumanEditedFields.toFixed(1) },
          { label: 'Active cos (7d)', value: String(metrics.activeCompanies7d) },
        ].map((m) => (
          <div key={m.label} className="rounded-xl bg-surface-1 border border-line p-3.5">
            <div className="text-[11px] text-ink-3">{m.label}</div>
            <div className="mt-1.5 text-lg font-bold font-mono text-ink-1">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Companies table */}
      <section className="rounded-2xl bg-surface-1 border border-line overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="text-sm font-semibold text-ink-1">Companies ({companies.length})</h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2/80 text-ink-3 uppercase border-b border-line">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Seats</th>
              <th className="px-4 py-3">Month Ship / Docs</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {companies.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-ink-1">
                  {c.name}
                  <div className="text-[11px] text-ink-3">Created {formatDhakaDate(c.created_at)}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Plan for ${c.name}`}
                    value={c.plan}
                    disabled={busyId === c.id}
                    onChange={(e) => void updatePlan(c.id, e.target.value)}
                    className="rounded bg-surface-2 border border-line-strong px-2 py-1 text-xs text-ink-1 capitalize"
                  >
                    <option value="pilot">pilot</option>
                    <option value="starter">starter</option>
                    <option value="growth">growth</option>
                    <option value="enterprise">enterprise</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-ink-2">{formatDhakaDate(c.plan_expires_at)}</td>
                <td className="px-4 py-3 font-mono">{c.members_count}</td>
                <td className="px-4 py-3 font-mono">
                  {c.shipments_this_month} / {c.docs_this_month}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void updatePlan(c.id, c.plan, 30)}
                    className="rounded border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-2.5 py-1 text-ink-1"
                  >
                    +30 days
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Upgrade requests */}
      <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="text-sm font-semibold text-ink-1">
            Upgrade Requests ({planRequests.length})
          </h2>
        </div>
        {planRequests.length === 0 ? (
          <div className="p-5 text-xs text-ink-3">No upgrade requests yet.</div>
        ) : (
          <div className="divide-y divide-line">
            {planRequests.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium text-ink-1">
                    {r.company_name} → <span className="capitalize text-emerald-400">{r.requested_plan}</span>
                  </div>
                  {r.message && <p className="mt-0.5 text-ink-3">{r.message}</p>}
                  <div className="text-[11px] text-ink-3">{formatDhakaDate(r.created_at)}</div>
                </div>
                <select
                  aria-label={`Status for request ${r.id}`}
                  value={r.status}
                  disabled={busyId === r.id}
                  onChange={(e) => void updateRequestStatus(r.id, e.target.value)}
                  className="rounded bg-surface-2 border border-line-strong px-2.5 py-1 text-ink-1 capitalize"
                >
                  <option value="new">new</option>
                  <option value="contacted">contacted</option>
                  <option value="done">done</option>
                  <option value="declined">declined</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
