'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Anchor, Building2, CheckCircle2, Sparkles } from 'lucide-react';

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
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col justify-center px-4 py-12">
      <div className="max-w-lg w-full mx-auto space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Anchor className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-base font-bold tracking-tight font-display">ExportOps</span>
        </div>

        <div className="rounded-2xl bg-surface-1 border border-line-strong p-6 sm:p-8 shadow-2xl">
          {step === 1 ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <Building2 className="w-4 h-4" />
                <span>Step 1 of 2 &middot; Company workspace</span>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-ink-1">Set up your company</h1>
                <p className="mt-1.5 text-sm text-ink-3">
                  Your documents, LCs, and shipments stay strictly isolated inside your company workspace.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleCreateCompany} className="space-y-4">
                <div>
                  <label htmlFor="companyName" className="block text-xs font-medium text-ink-2 mb-1.5">
                    Company name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="companyName"
                    name="companyName"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Sample Garments Ltd"
                    className="w-full rounded-lg bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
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
                    className="w-full rounded-lg bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors"
                >
                  {loading ? 'Creating workspace...' : 'Create company'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Step 2 of 2 &middot; Workspace ready</span>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-ink-1">
                  Welcome to {createdName}
                </h1>
                <p className="mt-1.5 text-sm text-ink-3">
                  Start with sample data or a blank workspace?
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 p-4 text-left transition-colors"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <Sparkles className="w-4 h-4" />
                    <span>Start with sample data</span>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-3">
                    Explore a sample LC, a clean shipment, and a shipment with discrepancies.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    router.push('/dashboard');
                    router.refresh();
                  }}
                  className="rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] p-4 text-left transition-colors"
                >
                  <div className="text-sm font-semibold text-ink-1">
                    Start with a blank workspace
                  </div>
                  <p className="mt-1.5 text-xs text-ink-3">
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
