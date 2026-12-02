'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  Building2,
  CheckCircle2,
  FolderPlus,
  Rocket,
  Sparkles,
} from 'lucide-react';
import BrandLogo from '@/components/domain/BrandLogo';

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [companyName, setCompanyName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [createdName, setCreatedName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateCompany(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (companyName.trim().length < 2) {
      setError('Enter your company name (at least 2 characters).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: companyName.trim(),
          legal_name: legalName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        company_id?: string;
        name?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not create company. Please try again.');
        return;
      }

      setCreatedName(data.name ?? companyName.trim());
      setStep(2);
    } catch {
      setError('Network error while creating your company.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-canvas text-ink-1 flex flex-col justify-center px-4 py-12 overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 bg-dot-grid opacity-35" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-emerald-500/[0.08] blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-lg w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" />
          <div className="flex items-center gap-2 text-xs font-mono text-ink-3">
            <span
              className={`px-2 py-0.5 rounded-full border ${
                step === 1
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
              }`}
            >
              1. Company
            </span>
            <span>→</span>
            <span
              className={`px-2 py-0.5 rounded-full border ${
                step === 2
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-surface-2 border-line text-ink-3'
              }`}
            >
              2. Launch
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-1/95 backdrop-blur border border-line-strong p-6 sm:p-8 shadow-2xl">
          {step === 1 ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <Building2 className="w-4 h-4" />
                <span>Step 1 of 2 &middot; Company workspace</span>
              </div>

              <div>
                <h1 className="text-2xl font-bold font-display text-ink-1">Set up your company</h1>
                <p className="mt-1.5 text-sm text-ink-3">
                  Your documents, LCs, and shipments stay strictly isolated inside your company workspace.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200 flex items-center gap-2"
                >
                  <AlertOctagon className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleCreateCompany} className="space-y-4">
                <div>
                  <label htmlFor="companyName" className="block text-xs font-medium text-ink-2 mb-1.5">
                    Company name <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="companyName"
                      name="companyName"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Sample Garments Ltd"
                      className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="legalName" className="block text-xs font-medium text-ink-2 mb-1.5">
                    Legal / registered name <span className="text-ink-3">(optional)</span>
                  </label>
                  <input
                    id="legalName"
                    name="legalName"
                    type="text"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="e.g. Sample Garments Limited (Bangladesh)"
                    className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                >
                  <span>{loading ? 'Creating workspace...' : 'Create company'}</span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Step 2 of 2 &middot; Workspace ready</span>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                  <Rocket className="w-5 h-5" />
                </span>
                <div>
                  <h1 className="text-2xl font-bold font-display text-ink-1">
                    Welcome to {createdName}
                  </h1>
                  <p className="mt-1 text-sm text-ink-3">
                    Start with sample data or a blank workspace?
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    try {
                      await fetch('/api/sample-data', { method: 'POST' });
                    } finally {
                      router.push('/dashboard');
                      router.refresh();
                    }
                  }}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 p-4 text-left transition-all hover-card-lift"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300 mb-3">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-sm font-semibold text-emerald-300">
                    Start with sample data
                  </div>
                  <p className="mt-1.5 text-xs text-ink-3 leading-relaxed">
                    Explore a sample LC, a clean shipment, and a shipment with discrepancies.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    router.push('/dashboard');
                    router.refresh();
                  }}
                  className="rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] p-4 text-left transition-all hover-card-lift"
                >
                  <div className="w-8 h-8 rounded-lg bg-surface-1 border border-line flex items-center justify-center text-ink-2 mb-3">
                    <FolderPlus className="w-4 h-4" />
                  </div>
                  <div className="text-sm font-semibold text-ink-1">
                    Start with a blank workspace
                  </div>
                  <p className="mt-1.5 text-xs text-ink-3 leading-relaxed">
                    Go straight to your control tower and upload your first LC or shipment.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
