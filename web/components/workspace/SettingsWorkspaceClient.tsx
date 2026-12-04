'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  Globe,
  Phone,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import { useLanguage } from '@/components/domain/LanguageContext';
import { formatDhakaDate } from '@/lib/format';
import type { MemberRole } from '@/lib/auth/roles';

export default function SettingsWorkspaceClient({
  profile,
  company,
  role,
  usage,
  limits,
  seatsUsed,
  pilotExpired,
}: {
  profile: { full_name: string; phone: string };
  company: {
    id: string;
    name: string;
    legal_name: string;
    plan: string;
    plan_expires_at: string | null;
  };
  role: MemberRole;
  usage: { docs_processed: number; shipments_created: number };
  limits: { shipmentsPerMonth: number | null; docsPerMonth: number | null; seats: number | null };
  seatsUsed: number;
  pilotExpired: boolean;
}) {
  const router = useRouter();
  const { locale, setLocale } = useLanguage();
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone);
  const [companyName, setCompanyName] = useState(company.name);
  const [legalName, setLegalName] = useState(company.legal_name);
  const [saving, setSaving] = useState(false);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [reqPlan, setReqPlan] = useState<'starter' | 'growth' | 'enterprise'>('starter');
  const [reqMsg, setReqMsg] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  const [sampleBusy, setSampleBusy] = useState(false);
  const [confirmDeleteName, setConfirmDeleteName] = useState('');
  const [deletingCompany, setDeletingCompany] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEditCompany = role === 'owner' || role === 'admin';
  const isOwner = role === 'owner';

  async function handleSaveSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = { full_name: fullName, phone };
      if (canEditCompany) {
        payload.company_name = companyName;
        payload.legal_name = legalName || null;
      }
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Could not save settings.');
        return;
      }
      setFeedback('Settings updated.');
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleUpgradeRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmittingReq(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/plan-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requested_plan: reqPlan, message: reqMsg.trim() || undefined }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Could not submit upgrade request.');
        return;
      }
      setUpgradeOpen(false);
      setReqMsg('');
      setFeedback('We received your request and will contact you within 1 business day.');
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleSampleData(method: 'POST' | 'DELETE') {
    setSampleBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/sample-data', { method });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? 'Sample data action failed.');
        return;
      }
      setFeedback(method === 'POST' ? 'Sample data loaded.' : 'Sample data removed.');
      router.refresh();
    } finally {
      setSampleBusy(false);
    }
  }

  async function handleDeleteCompany(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDeletingCompany(true);
    try {
      const res = await fetch('/api/company/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_name: confirmDeleteName.trim() }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not delete company.');
        return;
      }
      router.push('/onboarding');
      router.refresh();
    } finally {
      setDeletingCompany(false);
    }
  }

  return (
    <div className="space-y-6">
      {pilotExpired && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-200">
          <span className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Your free pilot has ended. Your data is safe and you can still view and export it.
              Request an upgrade to keep working.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
          >
            <span>Request upgrade</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Profile & Company */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-surface-1 border border-line p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Building2 className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-ink-1">Profile &amp; Company</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="fullName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <User className="w-3.5 h-3.5" />
              <span>Full name</span>
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
          <div>
            <label
              htmlFor="phone"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Phone</span>
            </label>
            <input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
          <div>
            <label
              htmlFor="compName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Company name</span>
            </label>
            <input
              id="compName"
              disabled={!canEditCompany}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
          <div>
            <label
              htmlFor="legalName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Legal name</span>
            </label>
            <input
              id="legalName"
              disabled={!canEditCompany}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="text-xs text-ink-3 inline-flex items-center gap-2 flex-wrap">
            <Globe className="w-3.5 h-3.5 text-ink-3" />
            <span>Interface language:</span>
            <div className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5">
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  locale === 'en'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLocale('bn')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium font-bengali transition-colors ${
                  locale === 'bn'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save changes'}</span>
          </button>
        </div>
      </form>

      {/* Plan & Usage */}
      <section className="rounded-2xl bg-surface-1 border border-line p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
              <CreditCard className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-ink-1">Plan &amp; Usage</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono uppercase">
                  {company.plan}
                </span>
              </div>
              {company.plan_expires_at && (
                <p className="text-xs text-ink-3 mt-0.5">
                  Current period expires {formatDhakaDate(company.plan_expires_at)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Request upgrade</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.shipments_created}
              limit={limits.shipmentsPerMonth ?? Math.max(usage.shipments_created, 1)}
              label={`Shipments: ${usage.shipments_created} / ${limits.shipmentsPerMonth ?? '∞'}`}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.docs_processed}
              limit={limits.docsPerMonth ?? Math.max(usage.docs_processed, 1)}
              label={`Documents: ${usage.docs_processed} / ${limits.docsPerMonth ?? '∞'}`}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={seatsUsed}
              limit={limits.seats ?? Math.max(seatsUsed, 1)}
              label={`Seats: ${seatsUsed} / ${limits.seats ?? '∞'}`}
            />
          </div>
        </div>
      </section>

      {/* Sample data */}
      <section className="rounded-2xl bg-surface-1 border border-line p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Database className="w-4 h-4" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink-1">Sample data</h2>
            <p className="text-xs text-ink-3">
              Load synthetic LC, clean &amp; discrepant shipments, and UD records (does not count toward plan limits).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sampleBusy}
            onClick={() => void handleSampleData('POST')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2 text-xs font-medium text-emerald-200 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Load sample data</span>
          </button>
          {canEditCompany && (
            <button
              type="button"
              disabled={sampleBusy}
              onClick={() => void handleSampleData('DELETE')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-4 py-2 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove sample data</span>
            </button>
          )}
        </div>
      </section>

      {/* Export Company Data (Owner / Admin) */}
      {canEditCompany && (
        <section className="rounded-2xl bg-surface-1 border border-line p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
              <Download className="w-4 h-4" />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink-1">Export company data</h2>
              <p className="text-xs text-ink-3">
                Download a full JSON archive of your shipments, LCs, bond entries, document metadata, discrepancies, and audit trail.
              </p>
            </div>
          </div>
          <a
            href="/api/company/export"
            download
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] px-4 py-2 text-xs font-medium text-ink-1 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-500" />
            <span>Export JSON archive</span>
          </a>
        </section>
      )}

      {/* Data & Privacy (Owner only delete) */}
      {isOwner && (
        <section className="rounded-2xl bg-surface-1 border border-rose-500/30 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-rose-300">
                Data &amp; Privacy — Delete all company data
              </h2>
              <p className="mt-1 text-xs text-ink-3 leading-relaxed">
                Permanently deletes all uploaded files in Storage and every shipment, LC, bond, and
                extraction record for <strong className="text-ink-1">{company.name}</strong>. This
                cannot be undone.
              </p>
            </div>
          </div>

          <form onSubmit={handleDeleteCompany} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={confirmDeleteName}
              onChange={(e) => setConfirmDeleteName(e.target.value)}
              placeholder={`Type "${company.name}" to confirm`}
              className="flex-1 rounded-xl bg-surface-2 border border-rose-500/30 px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-rose-500/50"
            />
            <button
              type="submit"
              disabled={deletingCompany || confirmDeleteName.trim() !== company.name}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-semibold text-xs px-4 py-2.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deletingCompany ? 'Deleting...' : 'Delete all company data'}</span>
            </button>
          </form>
        </section>
      )}

      {/* Upgrade modal */}
      {upgradeOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpgradeRequest}
            className="max-w-md w-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4 shadow-2xl animate-scale-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-1 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Request plan upgrade</span>
              </h2>
              <button
                type="button"
                onClick={() => setUpgradeOpen(false)}
                aria-label="Close upgrade modal"
                className="p-1 text-ink-3 hover:text-ink-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-3 mb-1.5">Plan</label>
              <select
                value={reqPlan}
                onChange={(e) => setReqPlan(e.target.value as 'starter' | 'growth' | 'enterprise')}
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1"
              >
                <option value="starter">Starter (100 shipments / 500 docs / 5 seats)</option>
                <option value="growth">Growth (500 shipments / 2,500 docs / 15 seats)</option>
                <option value="enterprise">Enterprise / C&amp;F Agents (Custom)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-3 mb-1.5">Notes (optional)</label>
              <textarea
                rows={3}
                value={reqMsg}
                onChange={(e) => setReqMsg(e.target.value)}
                placeholder="Preferred billing contact or phone number"
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setUpgradeOpen(false)}
                className="rounded-xl border border-line-strong px-4 py-2 text-xs text-ink-2 hover:text-ink-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReq}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors"
              >
                {submittingReq ? 'Sending...' : 'Submit request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
