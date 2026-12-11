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
  X,
} from 'lucide-react';
import BalanceBar from '@/components/domain/BalanceBar';
import { useLanguage } from '@/components/domain/LanguageContext';
import { formatDhakaDate, formatMoney } from '@/lib/format';
import {
  DEFAULT_PLAN_PRICES,
  type BillingCurrency,
  type PaidPlan,
  type PaymentMethod,
} from '@/lib/billing/sslcommerz';
import type { MemberRole } from '@/lib/auth/roles';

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
  pilotExpired,
  initialInvoices = [],
  sslcommerzEnabled = false,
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
  pilotExpired: boolean;
  initialInvoices?: BillingInvoiceRow[];
  sslcommerzEnabled?: boolean;
}) {
  const router = useRouter();
  const { locale, setLocale } = useLanguage();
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
        setError(json.error?.message ?? 'Could not save settings.');
        return;
      }
      setFeedback('Settings and alert preferences updated.');
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWhatsApp() {
    if (!whatsappPhone.trim()) {
      setError('Enter a WhatsApp number (e.g. +88017XXXXXXXX) before testing.');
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
        setError(json.error?.message ?? 'WhatsApp test failed.');
        return;
      }
      setFeedback(json.message ?? 'Test WhatsApp alert processed.');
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
        setError(json.error?.message ?? 'Could not submit upgrade request.');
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
          `Proforma invoice ${json.invoice?.invoice_number ?? ''} generated! We will confirm your upgrade within 1 business day.`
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
          <div>
            <label
              htmlFor="binVat"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>BIN / VAT Registration No. (for Tax Invoices)</span>
            </label>
            <input
              id="binVat"
              disabled={!canEditCompany}
              placeholder="e.g. 001234567-0101"
              value={binVatNumber}
              onChange={(e) => setBinVatNumber(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm font-mono text-ink-1 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
          <div>
            <label
              htmlFor="billingEmail"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-3 mb-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Billing &amp; Accounts Email</span>
            </label>
            <input
              id="billingEmail"
              type="email"
              disabled={!canEditCompany}
              placeholder="accounts@yourfactory.com"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>
        </div>

        {/* Multi-Channel Daily Alert Preferences */}
        <div className="pt-4 border-t border-line space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-3">
            <BellRing className="w-3.5 h-3.5 text-emerald-500" />
            <span>Alert Channels &amp; Daily 09:00 Asia/Dhaka Digest</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-surface-2/60 border border-line p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-ink-1">Daily Email Digest (Resend)</span>
                <input
                  type="checkbox"
                  disabled={!canEditCompany}
                  checked={emailDigestEnabled}
                  onChange={(e) => setEmailDigestEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong text-emerald-600 focus:ring-emerald-500"
                />
              </label>
              <div className="flex items-center justify-between gap-2 text-xs text-ink-3">
                <span>Digest &amp; alert language:</span>
                <select
                  disabled={!canEditCompany}
                  value={preferredLocale}
                  onChange={(e) => setPreferredLocale(e.target.value as 'en' | 'bn')}
                  className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1 text-xs text-ink-1"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bengali)</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/60 border border-line p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-1">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>WhatsApp Business Alerts (Meta Cloud API)</span>
                </span>
                <input
                  type="checkbox"
                  disabled={!canEditCompany}
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong text-emerald-600 focus:ring-emerald-500"
                />
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  disabled={!canEditCompany}
                  placeholder="+88017XXXXXXXX"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="flex-1 rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs font-mono text-ink-1"
                />
                {canEditCompany && (
                  <button
                    type="button"
                    disabled={testingWa}
                    onClick={() => void handleTestWhatsApp()}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    <span>{testingWa ? 'Testing...' : 'Test'}</span>
                  </button>
                )}
              </div>
            </div>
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold text-xs px-4 py-2.5 transition-colors"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Request upgrade</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.shipments_created}
              limit={limits.shipmentsPerMonth ?? Math.max(usage.shipments_created, 1)}
              unlimited={limits.shipmentsPerMonth === null}
              label={`Shipments: ${usage.shipments_created} / ${limits.shipmentsPerMonth ?? '∞'}`}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={usage.docs_processed}
              limit={limits.docsPerMonth ?? Math.max(usage.docs_processed, 1)}
              unlimited={limits.docsPerMonth === null}
              label={`Documents: ${usage.docs_processed} / ${limits.docsPerMonth ?? '∞'}`}
            />
          </div>
          <div className="rounded-xl bg-surface-2/60 border border-line p-4">
            <BalanceBar
              used={seatsUsed}
              limit={limits.seats ?? Math.max(seatsUsed, 1)}
              unlimited={limits.seats === null}
              label={`Seats: ${seatsUsed} / ${limits.seats ?? '∞'}`}
            />
          </div>
        </div>

        {/* Billing & Proforma Invoices */}
        <div className="pt-4 border-t border-line space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-500" />
              <span>Billing &amp; Proforma Invoices ({invoices.length})</span>
            </h3>
            <span className="text-[11px] text-ink-3">
              {sslcommerzEnabled ? 'SSLCommerz Online + Bank / bKash' : 'Bank Transfer / bKash Settlement'}
            </span>
          </div>
          {invoices.length === 0 ? (
            <p className="text-xs text-ink-3">
              No invoices issued yet. Click &ldquo;Request upgrade&rdquo; to generate a proforma invoice or pay online.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-xs">
                <thead className="bg-surface-2 text-ink-3 border-b border-line">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Invoice #</th>
                    <th className="text-left px-3 py-2 font-medium">Plan</th>
                    <th className="text-right px-3 py-2 font-medium">Amount</th>
                    <th className="text-left px-3 py-2 font-medium">Method</th>
                    <th className="text-left px-3 py-2 font-medium">Status</th>
                    <th className="text-left px-3 py-2 font-medium">Issued</th>
                    <th className="text-right px-3 py-2 font-medium">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-2/50">
                      <td className="px-3 py-2.5 font-mono font-semibold text-ink-1">
                        {inv.invoice_number}
                      </td>
                      <td className="px-3 py-2.5 capitalize text-ink-2">{inv.plan}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-ink-1">
                        {formatMoney(Number(inv.amount), inv.currency)}
                      </td>
                      <td className="px-3 py-2.5 text-ink-3 uppercase text-[11px]">
                        {inv.payment_method.replace('_', ' ')}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            inv.status === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-ink-3">{formatDhakaDate(inv.issued_at)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          href={`/settings/invoices/${inv.id}`}
                          className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                        >
                          <span>Print / PDF</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
            <Database className="w-3.5 h-3.5" />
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
                <ArrowUpRight className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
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
                onChange={(e) => setReqPlan(e.target.value as PaidPlan)}
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1"
              >
                <option value="starter">
                  Starter — {reqCurrency === 'BDT' ? `BDT ${DEFAULT_PLAN_PRICES.starter.monthlyBdt.toLocaleString()}` : `USD ${DEFAULT_PLAN_PRICES.starter.monthlyUsd}`}/mo (100 shipments · 500 docs)
                </option>
                <option value="growth">
                  Growth — {reqCurrency === 'BDT' ? `BDT ${DEFAULT_PLAN_PRICES.growth.monthlyBdt.toLocaleString()}` : `USD ${DEFAULT_PLAN_PRICES.growth.monthlyUsd}`}/mo (500 shipments · 2,500 docs)
                </option>
                <option value="enterprise">
                  Enterprise / C&amp;F Agents — {reqCurrency === 'BDT' ? `BDT ${DEFAULT_PLAN_PRICES.enterprise.monthlyBdt.toLocaleString()}` : `USD ${DEFAULT_PLAN_PRICES.enterprise.monthlyUsd}`}/mo (Unlimited)
                </option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink-3 mb-1.5">Currency</label>
                <select
                  value={reqCurrency}
                  onChange={(e) => setReqCurrency(e.target.value as BillingCurrency)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                >
                  <option value="BDT">BDT (৳)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-3 mb-1.5">Payment Method</label>
                <select
                  value={reqMethod}
                  onChange={(e) => setReqMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1"
                >
                  <option value="sslcommerz">SSLCommerz (Card / bKash / Nagad)</option>
                  <option value="bkash">bKash Merchant Transfer</option>
                  <option value="bank_transfer">Bank Wire / EFT Proforma</option>
                </select>
              </div>
            </div>
            {reqMethod !== 'sslcommerz' && (
              <div>
                <label className="block text-xs font-medium text-ink-3 mb-1.5">
                  bKash TrxID or Bank Reference (optional)
                </label>
                <input
                  value={reqRef}
                  onChange={(e) => setReqRef(e.target.value)}
                  placeholder="e.g. BKS849201 or EFT-2026-091"
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2 text-sm font-mono text-ink-1"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-3 mb-1.5">Notes (optional)</label>
              <textarea
                rows={2}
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
                {submittingReq
                  ? 'Processing...'
                  : reqMethod === 'sslcommerz' && sslcommerzEnabled
                    ? 'Pay via SSLCommerz'
                    : 'Generate Proforma Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
