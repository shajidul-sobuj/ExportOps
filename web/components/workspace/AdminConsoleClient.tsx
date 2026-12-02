'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Coins,
  DollarSign,
  FileCheck2,
  PenLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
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

  const metricCards = [
    {
      label: 'Docs processed',
      value: String(metrics.totalDocsProcessed),
      icon: FileCheck2,
      tone: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      label: 'Failure rate',
      value: `${metrics.failureRatePct.toFixed(1)}%`,
      icon: AlertOctagon,
      tone:
        metrics.failureRatePct > 5
          ? 'text-rose-400 bg-rose-500/15 border-rose-500/30'
          : 'text-ink-2 bg-surface-2 border-line',
    },
    {
      label: 'Avg cost / doc',
      value: `$${metrics.avgCostUsd.toFixed(4)}`,
      icon: Coins,
      tone: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    },
    {
      label: 'Month AI spend',
      value: `$${metrics.monthCostUsd.toFixed(2)}`,
      icon: DollarSign,
      tone: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    },
    {
      label: 'Avg fields edited',
      value: metrics.avgHumanEditedFields.toFixed(1),
      icon: PenLine,
      tone: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
    },
    {
      label: 'Active cos (7d)',
      value: String(metrics.activeCompanies7d),
      icon: Activity,
      tone: 'text-teal-400 bg-teal-500/10 border-teal-500/25',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-ink-1">Platform Admin Console</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            Internal metrics, company plans, and upgrade request queue.
          </p>
        </div>
      </div>

      {showFreeTierWarning && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3.5 flex items-center gap-3 text-sm text-rose-200"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
          <span>Free-tier AI key in use: do not process real customer documents.</span>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Platform metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {metricCards.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="rounded-2xl bg-surface-1 border border-line p-4 space-y-2.5">
              <span
                className={`w-8 h-8 rounded-lg border flex items-center justify-center ${m.tone}`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div>
                <div className="text-lg font-bold font-mono text-ink-1">{m.value}</div>
                <div className="text-[11px] text-ink-3">{m.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Companies table */}
      <section className="rounded-2xl bg-surface-1 border border-line overflow-x-auto">
        <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-ink-1">Companies ({companies.length})</h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2/80 text-[11px] text-ink-3 uppercase tracking-wider border-b border-line">
            <tr>
              <th className="px-4 py-3 font-semibold">Company</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Expiry</th>
              <th className="px-4 py-3 font-semibold">Seats</th>
              <th className="px-4 py-3 font-semibold">Month Ship / Docs</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {companies.map((c) => (
              <tr key={c.id} className="hover:bg-white/[0.02]">
                <td className="px-4 py-3.5 font-medium text-ink-1">
                  {c.name}
                  <div className="text-[11px] text-ink-3">
                    Created {formatDhakaDate(c.created_at)}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <select
                    aria-label={`Plan for ${c.name}`}
                    value={c.plan}
                    disabled={busyId === c.id}
                    onChange={(e) => void updatePlan(c.id, e.target.value)}
                    className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1 capitalize"
                  >
                    <option value="pilot">pilot</option>
                    <option value="starter">starter</option>
                    <option value="growth">growth</option>
                    <option value="enterprise">enterprise</option>
                  </select>
                </td>
                <td className="px-4 py-3.5 text-ink-2">{formatDhakaDate(c.plan_expires_at)}</td>
                <td className="px-4 py-3.5 font-mono">{c.members_count}</td>
                <td className="px-4 py-3.5 font-mono">
                  {c.shipments_this_month} / {c.docs_this_month}
                </td>
                <td className="px-4 py-3.5">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void updatePlan(c.id, c.plan, 30)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-2.5 py-1.5 text-ink-1 transition-colors"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>+30 days</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Upgrade requests */}
      <section className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line bg-surface-2/40 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-ink-1">
            Upgrade Requests ({planRequests.length})
          </h2>
        </div>
        {planRequests.length === 0 ? (
          <div className="p-6 text-xs text-ink-3">No upgrade requests yet.</div>
        ) : (
          <div className="divide-y divide-line">
            {planRequests.map((r) => (
              <div
                key={r.id}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
              >
                <div className="space-y-1">
                  <div className="font-medium text-ink-1 flex items-center gap-1.5">
                    <span>{r.company_name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-ink-3" />
                    <span className="capitalize text-emerald-400 font-semibold">
                      {r.requested_plan}
                    </span>
                  </div>
                  {r.message && <p className="text-ink-3">{r.message}</p>}
                  <div className="text-[11px] text-ink-3 font-mono">
                    {formatDhakaDate(r.created_at)}
                  </div>
                </div>
                <select
                  aria-label={`Status for request ${r.id}`}
                  value={r.status}
                  disabled={busyId === r.id}
                  onChange={(e) => void updateRequestStatus(r.id, e.target.value)}
                  className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-ink-1 capitalize"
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
