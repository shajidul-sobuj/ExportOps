'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileText,
  Globe,
  Mail,
  MessageCircle,
  Phone,
  Receipt,
  Save,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import { useLanguage } from '@/components/domain/LanguageContext';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import {
  DEFAULT_PLAN_PRICES,
  formatPlanPrice,
  type BillingCurrency,
  type PaidPlan,
  type PaymentMethod,
} from '@/lib/billing/plan-prices';
import type { MemberRole } from '@/lib/auth/roles';
import type { PlanNotice } from '@/lib/plans';
import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent } from '@/components/ui/dialog';

export interface BillingInvoiceRow {
  id: string;
  invoice_number: string;
  plan: string;
  currency: string;
  amount: number;
  payment_method: string;
  status: string;
  issued_at: string;
  paid_at: string | null;
}

export default function SettingsWorkspaceClient({
  profile,
  company,
  role,
  usage,
  limits,
  seatsUsed,
  planExpiryNotice = null,
  initialInvoices = [],
  sslcommerzEnabled = false,
  teamSection,
}: {
  profile: { full_name: string; phone: string };
  company: {
    id: string;
    name: string;
    legal_name: string;
    plan: string;
    plan_expires_at: string | null;
    preferred_locale?: 'en' | 'bn';
    whatsapp_phone?: string;
    whatsapp_alerts_enabled?: boolean;
    email_digest_enabled?: boolean;
    billing_email?: string;
    bin_vat_number?: string;
  };
  role: MemberRole;
  usage: { docs_processed: number; shipments_created: number };
  limits: { shipmentsPerMonth: number | null; docsPerMonth: number | null; seats: number | null };
  seatsUsed: number;
  planExpiryNotice?: PlanNotice | null;
  initialInvoices?: BillingInvoiceRow[];
  sslcommerzEnabled?: boolean;
  /** Rendered after Plan & usage so the page reads profile → alerts → plan → team → data. */
  teamSection?: React.ReactNode;
}) {
  const router = useRouter();
  const { t, locale, setLocale } = useLanguage();
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone);
  const [companyName, setCompanyName] = useState(company.name);
  const [legalName, setLegalName] = useState(company.legal_name);
  const [billingEmail, setBillingEmail] = useState(company.billing_email ?? '');
  const [binVatNumber, setBinVatNumber] = useState(company.bin_vat_number ?? '');
  const [preferredLocale, setPreferredLocale] = useState<'en' | 'bn'>(
    company.preferred_locale === 'bn' ? 'bn' : 'en'
  );
  const [emailDigestEnabled, setEmailDigestEnabled] = useState(
    company.email_digest_enabled !== false
  );
  const [whatsappEnabled, setWhatsappEnabled] = useState(Boolean(company.whatsapp_alerts_enabled));
  const [whatsappPhone, setWhatsappPhone] = useState(company.whatsapp_phone ?? '');
  const [testingWa, setTestingWa] = useState(false);
  const [saving, setSaving] = useState(false);

  const [invoices, setInvoices] = useState<BillingInvoiceRow[]>(initialInvoices);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [reqPlan, setReqPlan] = useState<PaidPlan>('starter');
  const [reqCurrency, setReqCurrency] = useState<BillingCurrency>('BDT');
  const [reqMethod, setReqMethod] = useState<PaymentMethod>(
    sslcommerzEnabled ? 'sslcommerz' : 'bank_transfer'
  );
  const [reqRef, setReqRef] = useState('');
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
        payload.billing_email = billingEmail.trim() || null;
        payload.bin_vat_number = binVatNumber.trim() || null;
        payload.preferred_locale = preferredLocale;
        payload.email_digest_enabled = emailDigestEnabled;
        payload.whatsapp_alerts_enabled = whatsappEnabled;
        payload.whatsapp_phone = whatsappPhone.trim() || null;
      }
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? t('set.save_failed'));
        return;
      }
      setFeedback(t('set.saved'));
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWhatsApp() {
    if (!whatsappPhone.trim()) {
      setError(t('set.wa_enter'));
      return;
    }
    setTestingWa(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/alerts/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: whatsappPhone.trim(), locale: preferredLocale }),
      });
      const json = (await res.json()) as { message?: string; error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('set.wa_failed'));
        return;
      }
      setFeedback(json.message ?? t('set.wa_done'));
    } finally {
      setTestingWa(false);
    }
  }

  async function handleUpgradeRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmittingReq(true);
    setError(null);
    setFeedback(null);
    try {
      if (reqPlan === 'enterprise') {
        const res = await fetch('/api/plan-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requested_plan: 'enterprise', message: reqMsg.trim() || undefined }),
        });
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
          setError(json.error?.message ?? t('set.quote_failed'));
          return;
        }
        setUpgradeOpen(false);
        setReqMsg('');
        setFeedback(t('set.quote_sent'));
        router.refresh();
        return;
      }
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: reqPlan,
          currency: reqCurrency,
          payment_method: reqMethod,
          payment_reference: reqRef.trim() || undefined,
          notes: reqMsg.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        invoice?: BillingInvoiceRow;
        gateway_url?: string | null;
        notice?: string | null;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? t('set.upgrade_failed'));
        return;
      }
      if (json.invoice) {
        setInvoices((prev) => [json.invoice!, ...prev]);
      }
      setUpgradeOpen(false);
      setReqMsg('');
      setReqRef('');
      if (json.gateway_url) {
        window.location.href = json.gateway_url;
        return;
      }
      setFeedback(
        json.notice ??
          t('set.proforma_created', { number: json.invoice?.invoice_number ?? '' })
      );
      router.refresh();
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
        setError(json.error?.message ?? t('set.sample_failed'));
        return;
      }
      setFeedback(method === 'POST' ? t('set.sample_loaded') : t('set.sample_removed'));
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
        setError(json.error?.message ?? t('set.delete_failed'));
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
      {planExpiryNotice &&
        (planExpiryNotice.kind === 'pilot_ended' ||
          planExpiryNotice.kind === 'plan_expired' ||
          planExpiryNotice.kind === 'plan_grace') && (
          <Banner
            tone={planExpiryNotice.kind === 'plan_grace' ? 'warn' : 'err'}
            action={
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-fg transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <span>
                  {planExpiryNotice.kind === 'pilot_ended'
                    ? t('shell.request_upgrade')
                    : t('shell.renew_plan')}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          >
            <span className="text-ink-1">
              {planExpiryNotice.kind === 'pilot_ended'
                ? t('set.pilot_ended')
                : planExpiryNotice.kind === 'plan_expired'
                  ? t('set.plan_expired', { plan: planExpiryNotice.planLabel })
                  : t('set.plan_grace', {
                      plan: planExpiryNotice.planLabel,
                      days: String(planExpiryNotice.graceDaysRemaining ?? 1),
                    })}
            </span>
          </Banner>
        )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-err-solid/30 bg-err-solid/10 px-4 py-3 text-sm text-ink-1 flex items-center gap-2.5"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-4 py-3 text-sm text-ink-1 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-brand" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Profile & Company */}
      <form
        id="profile"
        onSubmit={handleSaveSettings}
        className="scroll-mt-20 rounded-xl bg-surface-1 border border-line p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2">
            <Building2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="text-base font-semibold text-ink-1">{t('set.profile_company')}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="fullName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.full_name')}</span>
            </label>
            <input
              id="fullName"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label
              htmlFor="phone"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.phone')}</span>
            </label>
            <input
              id="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm tabular-nums text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label
              htmlFor="compName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.company_name')}</span>
            </label>
            <input
              id="compName"
              disabled={!canEditCompany}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-bengali leading-relaxed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label
              htmlFor="legalName"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.legal_name')}</span>
            </label>
            <input
              id="legalName"
              disabled={!canEditCompany}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-bengali leading-relaxed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label
              htmlFor="binVat"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.bin')}</span>
            </label>
            <input
              id="binVat"
              disabled={!canEditCompany}
              spellCheck={false}
              placeholder="e.g. 001234567-0101"
              value={binVatNumber}
              onChange={(e) => setBinVatNumber(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm font-mono tabular-nums text-ink-1 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label
              htmlFor="billingEmail"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.billing_email')}</span>
            </label>
            <input
              id="billingEmail"
              type="email"
              spellCheck={false}
              autoComplete="email"
              disabled={!canEditCompany}
              placeholder="accounts@yourfactory.com"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
        </div>

        {/* Multi-Channel Daily Alert Preferences */}
        <div id="alerts" className="scroll-mt-20 pt-4 border-t border-line space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-3">
            <BellRing className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>{t('set.alerts_heading')}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-surface-2/60 border border-line p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-ink-1">{t('set.email_digest')}</span>
                <input
                  type="checkbox"
                  disabled={!canEditCompany}
                  checked={emailDigestEnabled}
                  onChange={(e) => setEmailDigestEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong accent-brand"
                />
              </label>
              <div className="flex items-center justify-between gap-2 text-xs text-ink-3">
                <span>{t('set.digest_language')}</span>
                <select
                  aria-label={t('set.digest_language')}
                  disabled={!canEditCompany}
                  value={preferredLocale}
                  onChange={(e) => setPreferredLocale(e.target.value as 'en' | 'bn')}
                  className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1 text-xs text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <option value="en">English</option>
                  <option value="bn">{t('set.bengali_option')}</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/60 border border-line p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-1">
                  <MessageCircle className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>{t('set.whatsapp_alerts')}</span>
                </span>
                <input
                  type="checkbox"
                  disabled={!canEditCompany}
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong accent-brand"
                />
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  aria-label={t('set.whatsapp_phone_label')}
                  disabled={!canEditCompany}
                  placeholder="+88017XXXXXXXX"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="flex-1 rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                />
                {canEditCompany && (
                  <button
                    type="button"
                    disabled={testingWa}
                    onClick={() => void handleTestWhatsApp()}
                    className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-brand transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                  >
                    <Send className="w-3 h-3" aria-hidden="true" />
                    <span>{testingWa ? t('set.testing') : t('set.test')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="text-xs text-ink-3 inline-flex items-center gap-2 flex-wrap">
            <Globe className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
            <span>{t('set.interface_language')}</span>
            <div className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5">
              <button
                type="button"
                aria-pressed={locale === 'en'}
                onClick={() => setLocale('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                  locale === 'en'
                    ? 'bg-brand text-brand-fg font-semibold'
                    : 'text-ink-3 hover:text-ink-1'
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={locale === 'bn'}
                onClick={() => setLocale('bn')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium font-bengali leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                  locale === 'bn'
                    ? 'bg-brand text-brand-fg font-semibold'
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs px-4 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? t('set.saving') : t('action.save_changes')}</span>
          </button>
        </div>
      </form>

      {/* Plan & Usage */}
      <section id="plan" className="scroll-mt-20 rounded-xl bg-surface-1 border border-line p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
              <CreditCard className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-ink-1">{t('set.plan_usage')}</h2>
                <span className="px-2 py-0.5 rounded-full bg-ok-solid/10 border border-brand/30 text-brand text-xs font-mono uppercase">
                  {company.plan}
                </span>
              </div>
              {company.plan_expires_at && (
                <p className="text-xs tabular-nums text-ink-3 mt-0.5">
                  {t('set.period_expires', { date: formatDhakaDate(company.plan_expires_at) })}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs px-4 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('shell.request_upgrade')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.shipments_created}
              limit={limits.shipmentsPerMonth ?? Math.max(usage.shipments_created, 1)}
              unlimited={limits.shipmentsPerMonth === null}
              label={t('set.usage_shipments', { used: usage.shipments_created, limit: limits.shipmentsPerMonth ?? '∞' })}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.docs_processed}
              limit={limits.docsPerMonth ?? Math.max(usage.docs_processed, 1)}
              unlimited={limits.docsPerMonth === null}
              label={t('set.usage_documents', { used: usage.docs_processed, limit: limits.docsPerMonth ?? '∞' })}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={seatsUsed}
              limit={limits.seats ?? Math.max(seatsUsed, 1)}
              unlimited={limits.seats === null}
              label={t('set.usage_seats', { used: seatsUsed, limit: limits.seats ?? '∞' })}
            />
          </div>
        </div>

        {/* Billing & Proforma Invoices */}
        <div className="pt-4 border-t border-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span className="tabular-nums">{t('set.invoices_heading', { count: invoices.length })}</span>
            </h3>
            <span className="text-[11px] text-ink-3">
              {sslcommerzEnabled ? t('set.pay_online') : t('set.pay_offline')}
            </span>
          </div>
          {invoices.length === 0 ? (
            <p className="text-xs text-ink-3">
              {t('set.no_invoices')}
            </p>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-surface-2 text-ink-3 border-b border-line">
                    <tr>
                      <th scope="col" className="text-left px-3 py-2 font-medium">{t('set.col_invoice')}</th>
                      <th scope="col" className="text-left px-3 py-2 font-medium">{t('set.col_plan')}</th>
                      <th scope="col" className="text-right px-3 py-2 font-medium">{t('set.col_amount')}</th>
                      <th scope="col" className="text-left px-3 py-2 font-medium">{t('set.col_method')}</th>
                      <th scope="col" className="text-left px-3 py-2 font-medium">{t('dash.col_status')}</th>
                      <th scope="col" className="text-right px-3 py-2 font-medium">{t('set.col_issued')}</th>
                      <th scope="col" className="text-right px-3 py-2 font-medium">{t('set.col_receipt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-surface-2/50">
                        <td className="px-3 py-2.5 font-mono font-semibold text-ink-1 whitespace-nowrap">
                          {inv.invoice_number}
                        </td>
                        <td className="px-3 py-2.5 capitalize text-ink-2">{inv.plan}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-1 whitespace-nowrap">
                          {formatMoney(Number(inv.amount), inv.currency)}
                        </td>
                        <td className="px-3 py-2.5 text-ink-3 text-[11px]">
                          {inv.payment_method === 'bank_transfer'
                            ? t('set.method_bank')
                            : inv.payment_method === 'bkash'
                              ? t('set.method_bkash')
                              : inv.payment_method.replace('_', ' ')}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              inv.status === 'paid'
                                ? 'bg-ok-solid/10 text-brand border-brand/30'
                                : 'bg-warn-solid/15 text-warn border-warn-solid/40'
                            }`}
                          >
                            {inv.status === 'paid'
                              ? t('set.inv_paid')
                              : inv.status === 'cancelled'
                                ? t('set.inv_cancelled')
                                : t('set.inv_pending')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-3 whitespace-nowrap">{formatDhakaDate(inv.issued_at)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <Link
                            href={`/settings/invoices/${inv.id}`}
                            className="inline-flex items-center gap-1 text-brand hover:underline font-medium"
                          >
                            <span>{t('set.print_pdf')}</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-line rounded-xl border border-line md:hidden">
                {invoices.map((inv) => (
                  <li key={inv.id} className="space-y-2 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-ink-1">{inv.invoice_number}</span>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          inv.status === 'paid'
                            ? 'bg-ok-solid/10 text-brand border-brand/30'
                            : 'bg-warn-solid/15 text-warn border-warn-solid/40'
                        }`}
                      >
                        {inv.status === 'paid'
                          ? t('set.inv_paid')
                          : inv.status === 'cancelled'
                            ? t('set.inv_cancelled')
                            : t('set.inv_pending')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="capitalize text-ink-2">
                        {inv.plan} · {formatDhakaDate(inv.issued_at)}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-ink-1">
                        {formatMoney(Number(inv.amount), inv.currency)}
                      </span>
                    </div>
                    <div className="flex justify-end">
                      <Link
                        href={`/settings/invoices/${inv.id}`}
                        className="inline-flex items-center gap-1 text-brand hover:underline font-medium"
                      >
                        <span>{t('set.print_pdf')}</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      {teamSection && (
        <div id="team" className="scroll-mt-20">
          {teamSection}
        </div>
      )}

      {/* Sample data */}
      <section id="data" className="scroll-mt-20 rounded-xl bg-surface-1 border border-line p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
            <Database className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink-1">{t('set.sample_data')}</h2>
            <p className="text-xs text-ink-3">
              {t('set.sample_desc')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sampleBusy}
            onClick={() => void handleSampleData('POST')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 px-4 py-2 text-xs font-medium text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('set.load_sample')}</span>
          </button>
          {canEditCompany && (
            <button
              type="button"
              disabled={sampleBusy}
              onClick={() => void handleSampleData('DELETE')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-4 py-2 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('set.remove_sample')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Export Company Data (Owner / Admin) */}
      {canEditCompany && (
        <section className="rounded-xl bg-surface-1 border border-line p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
              <Download className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink-1">{t('set.export_title')}</h2>
              <p className="text-xs text-ink-3">
                {t('set.export_desc')}
              </p>
            </div>
          </div>
          <a
            href="/api/company/export"
            download
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-4 py-2 text-xs font-medium text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <Download className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>{t('set.export_json')}</span>
          </a>
        </section>
      )}

      {/* Data & Privacy (Owner only delete) */}
      {isOwner && (
        <section className="rounded-xl bg-surface-1 border border-err-solid/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-err-solid/10 border border-err-solid/30 flex items-center justify-center text-err shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-err">
                {t('set.delete_title')}
              </h2>
              <p className="mt-1 text-xs text-ink-3 leading-relaxed">
                {t('set.delete_desc', { company: company.name })}
              </p>
            </div>
          </div>

          <form onSubmit={handleDeleteCompany} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              aria-label={t('set.delete_confirm_label')}
              value={confirmDeleteName}
              onChange={(e) => setConfirmDeleteName(e.target.value)}
              placeholder={t('set.delete_confirm_ph', { company: company.name })}
              className="flex-1 rounded-xl bg-surface-2 border border-err-solid/30 px-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-err-solid/40"
            />
            <button
              type="submit"
              disabled={deletingCompany || confirmDeleteName.trim() !== company.name}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-err-solid hover:bg-err-solid/90 disabled:opacity-40 text-white font-semibold text-xs px-4 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-err-solid/40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{deletingCompany ? t('set.deleting') : t('set.delete_all')}</span>
            </button>
          </form>
        </section>
      )}

      {/* Upgrade dialog */}
      <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <DialogContent
          size="md"
          title={t('set.upgrade_title')}
          description={
            reqPlan === 'enterprise'
              ? t('set.upgrade_enterprise_desc')
              : t('set.upgrade_desc')
          }
          footer={
            <>
              <Button type="button" variant="secondary" onClick={() => setUpgradeOpen(false)}>
                {t('action.cancel')}
              </Button>
              <Button type="submit" form="upgrade-form" variant="primary" loading={submittingReq}>
                {reqPlan === 'enterprise'
                  ? t('set.request_quote')
                  : reqMethod === 'sslcommerz' && sslcommerzEnabled
                    ? t('set.pay_sslcommerz')
                    : t('set.create_proforma')}
              </Button>
            </>
          }
        >
          <form id="upgrade-form" onSubmit={handleUpgradeRequest} className="space-y-4">
            <Field label={t('set.col_plan')} htmlFor="upgrade-plan">
              <Select id="upgrade-plan" value={reqPlan} onChange={(e) => setReqPlan(e.target.value as PaidPlan)}>
                <option value="starter">
                  Starter — {formatPlanPrice('starter', reqCurrency, '/mo')} ({DEFAULT_PLAN_PRICES.starter.summary})
                </option>
                <option value="growth">
                  Growth — {formatPlanPrice('growth', reqCurrency, '/mo')} ({DEFAULT_PLAN_PRICES.growth.summary})
                </option>
                <option value="enterprise">{t('set.enterprise_option')}</option>
              </Select>
            </Field>
            {reqPlan !== 'enterprise' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('set.currency')} htmlFor="upgrade-currency">
                  <Select
                    id="upgrade-currency"
                    value={reqCurrency}
                    onChange={(e) => setReqCurrency(e.target.value as BillingCurrency)}
                  >
                    <option value="BDT">BDT (৳)</option>
                    <option value="USD">USD ($)</option>
                  </Select>
                </Field>
                <Field label={t('set.payment_method')} htmlFor="upgrade-method">
                  <Select
                    id="upgrade-method"
                    value={reqMethod}
                    onChange={(e) => setReqMethod(e.target.value as PaymentMethod)}
                  >
                    {sslcommerzEnabled && <option value="sslcommerz">{t('set.method_sslcommerz')}</option>}
                    <option value="bkash">{t('set.method_bkash')}</option>
                    <option value="bank_transfer">{t('set.method_bank')}</option>
                  </Select>
                </Field>
              </div>
            )}
            {reqPlan !== 'enterprise' && reqMethod !== 'sslcommerz' && (
              <Field label={t('set.payment_ref')} htmlFor="upgrade-ref" hint={t('set.payment_ref_hint')}>
                <Input
                  id="upgrade-ref"
                  value={reqRef}
                  onChange={(e) => setReqRef(e.target.value)}
                  placeholder={t('set.payment_ref_ph')}
                  className="font-mono"
                />
              </Field>
            )}
            <Field label={t('ship.notes')} htmlFor="upgrade-notes" hint={t('set.notes_hint')}>
              <Textarea id="upgrade-notes" rows={2} value={reqMsg} onChange={(e) => setReqMsg(e.target.value)} />
            </Field>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
