'use client';

import React, { useEffect, useState } from 'react';
import {
  Ban,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  MailCheck,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatDhakaDate } from '@/lib/format';
import { useToast } from '@/components/domain/ToastContext';
import type { AdminCompanyRow, AdminUserRow } from './AdminConsoleClient';

const PLANS = ['pilot', 'starter', 'growth', 'enterprise'] as const;
const ROLES = ['owner', 'admin', 'member'] as const;

/* ========================================================================= */
/* 1. CREATE COMPANY MODAL                                                   */
/* ========================================================================= */

export function CreateCompanyModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [country, setCountry] = useState('BD');
  const [plan, setPlan] = useState<(typeof PLANS)[number]>('pilot');
  const [binVat, setBinVat] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setLegalName('');
    setCountry('BD');
    setPlan('pilot');
    setBinVat('');
    setBillingEmail('');
    setOwnerEmail('');
    setErr(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch('/api/admin/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          legal_name: legalName.trim() || null,
          country: country.trim() || 'BD',
          plan,
          bin_vat_number: binVat.trim() || null,
          billing_email: billingEmail.trim() || null,
          owner_email: ownerEmail.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        company?: { id: string; name: string };
        attached_owner?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.company) {
        setErr(json.error?.message ?? 'Could not create company.');
        return;
      }
      notify(
        json.attached_owner
          ? `Created "${json.company.name}" and assigned owner`
          : `Created "${json.company.name}"`,
        'success'
      );
      onCreated();
      onClose();
    } catch {
      setErr('Network error creating company.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create customer company"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line bg-surface-2/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#165144] dark:text-[#41B784]" />
            <h2 className="text-sm font-semibold text-ink-1">Provision New Company</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 text-xs">
          {err && (
            <div className="rounded-lg border border-[#DD5555]/40 bg-[#DD5555]/10 px-3 py-2 text-[#b83232] dark:text-[#FCA5A5]">
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-ink-2">Company Name *</span>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dhaka Knitwear Exports Ltd."
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-ink-2">Registered Legal Name</span>
              <input
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="Optional full legal name for invoices & bank packs"
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-ink-2">Country Code</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                maxLength={10}
                placeholder="BD"
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono uppercase text-ink-1"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-ink-2">Subscription Plan</span>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as (typeof PLANS)[number])}
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1 capitalize"
              >
                {PLANS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-ink-2">BIN / VAT Number</span>
              <input
                value={binVat}
                onChange={(e) => setBinVat(e.target.value)}
                placeholder="001234567-0101"
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono text-ink-1"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-ink-2">Billing Email</span>
              <input
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                placeholder="accounts@factory.com"
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-ink-2">Assign Existing User as Owner (optional)</span>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="Must match an already-registered Supabase Auth email"
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-line-strong text-ink-2 hover:text-ink-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Creating...' : 'Create Company'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 2. COMPANY EDITOR SLIDE-OVER DRAWER                                       */
/* ========================================================================= */

export function CompanyEditorDrawer({
  company,
  allUsers,
  onClose,
  onUpdated,
  onDeleted,
}: {
  company: AdminCompanyRow | null;
  allUsers: AdminUserRow[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: (companyId: string) => void;
}) {
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [country, setCountry] = useState('BD');
  const [plan, setPlan] = useState<(typeof PLANS)[number]>('pilot');
  const [expiresDate, setExpiresDate] = useState('');
  const [preferredLocale, setPreferredLocale] = useState<'en' | 'bn'>('en');
  const [billingEmail, setBillingEmail] = useState('');
  const [binVat, setBinVat] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [digestEnabled, setDigestEnabled] = useState(true);

  const [addUserId, setAddUserId] = useState('');
  const [addUserRole, setAddUserRole] = useState<(typeof ROLES)[number]>('member');

  const [saving, setSaving] = useState(false);
  const [memberBusyId, setMemberBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setName(company.name);
    setLegalName(company.legal_name ?? '');
    setCountry(company.country);
    setPlan((company.plan as (typeof PLANS)[number]) || 'pilot');
    setExpiresDate(company.plan_expires_at ? company.plan_expires_at.slice(0, 10) : '');
    setPreferredLocale(company.preferred_locale);
    setBillingEmail(company.billing_email ?? '');
    setBinVat(company.bin_vat_number ?? '');
    setWhatsappPhone(company.whatsapp_phone ?? '');
    setWhatsappEnabled(company.whatsapp_alerts_enabled);
    setDigestEnabled(company.email_digest_enabled);
    setAddUserId('');
    setAddUserRole('member');
    setConfirmDelete(false);
    setErr(null);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [company, onClose]);

  if (!company) return null;
  const activeCompany = company;

  const existingMemberIds = new Set(activeCompany.members.map((m) => m.userId));
  const assignableUsers = allUsers.filter((u) => !existingMemberIds.has(u.id));

  function addThirtyDays() {
    const baseMs = expiresDate ? Date.parse(`${expiresDate}T00:00:00Z`) : Date.now();
    const start = Number.isFinite(baseMs) && baseMs > Date.now() ? baseMs : Date.now();
    setExpiresDate(new Date(start + 30 * 86_400_000).toISOString().slice(0, 10));
  }

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(activeCompany.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          legal_name: legalName.trim() || null,
          country: country.trim() || 'BD',
          plan,
          plan_expires_at: expiresDate ? `${expiresDate}T23:59:59.000Z` : null,
          preferred_locale: preferredLocale,
          billing_email: billingEmail.trim() || null,
          bin_vat_number: binVat.trim() || null,
          whatsapp_phone: whatsappPhone.trim() || null,
          whatsapp_alerts_enabled: whatsappEnabled,
          email_digest_enabled: digestEnabled,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(json.error?.message ?? 'Could not save company settings.');
        return;
      }
      notify(`Saved changes for ${name.trim()}`, 'success');
      onUpdated();
    } catch {
      setErr('Network error saving company.');
    } finally {
      setSaving(false);
    }
  }

  async function setMemberRole(userId: string, role: (typeof ROLES)[number]) {
    setMemberBusyId(userId);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membership_action: { type: 'upsert', company_id: activeCompany.id, role },
        }),
      });
      if (!res.ok) {
        setErr('Could not update member role.');
        return;
      }
      notify(`Updated role to ${role.toUpperCase()}`, 'success');
      onUpdated();
    } finally {
      setMemberBusyId(null);
    }
  }

  async function revokeMember(userId: string) {
    setMemberBusyId(userId);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membership_action: { type: 'remove', company_id: activeCompany.id },
        }),
      });
      if (!res.ok) {
        setErr('Could not revoke member access.');
        return;
      }
      notify('Revoked workspace access', 'success');
      onUpdated();
    } finally {
      setMemberBusyId(null);
    }
  }

  async function handleAddMember() {
    if (!addUserId) return;
    await setMemberRole(addUserId, addUserRole);
    setAddUserId('');
  }

  async function handleDelete() {
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(activeCompany.id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(json.error?.message ?? 'Could not delete company.');
        return;
      }
      notify(`Deleted company "${activeCompany.name}"`, 'success');
      onDeleted(activeCompany.id);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Manage ${activeCompany.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/55"
    >
      <div className="w-full max-w-xl h-full bg-surface-1 border-l border-line flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-line bg-surface-2/50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
              <h2 className="text-sm font-semibold text-ink-1 truncate">{activeCompany.name}</h2>
            </div>
            <div className="text-[11px] font-mono text-ink-3 mt-0.5">
              ID: {activeCompany.id} · Created {formatDhakaDate(activeCompany.created_at)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs">
          {err && (
            <div className="rounded-lg border border-[#DD5555]/40 bg-[#DD5555]/10 px-3 py-2 text-[#b83232] dark:text-[#FCA5A5]">
              {err}
            </div>
          )}

          {/* Company Fields Form */}
          <form onSubmit={(e) => void saveCompany(e)} className="space-y-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              Profile, Subscription &amp; Compliance
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-ink-2">Company Name</span>
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-ink-2">Legal Name</span>
                <input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="Registered entity name"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">Plan</span>
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as (typeof PLANS)[number])}
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1 capitalize"
                >
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">Plan Expiry Date</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={expiresDate}
                    onChange={(e) => setExpiresDate(e.target.value)}
                    className="flex-1 rounded-lg bg-surface-2 border border-line-strong px-2.5 py-2 font-mono text-ink-1"
                  />
                  <button
                    type="button"
                    onClick={addThirtyDays}
                    title="Extend +30 days"
                    className="inline-flex items-center gap-1 px-2 py-2 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                    <span>+30d</span>
                  </button>
                </div>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">Country</span>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono uppercase text-ink-1"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">Default Language</span>
                <select
                  value={preferredLocale}
                  onChange={(e) => setPreferredLocale(e.target.value as 'en' | 'bn')}
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
                >
                  <option value="en">English (EN)</option>
                  <option value="bn">বাংলা (BN)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">BIN / VAT Number</span>
                <input
                  value={binVat}
                  onChange={(e) => setBinVat(e.target.value)}
                  placeholder="001234567-0101"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono text-ink-1"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-ink-2">Billing Email</span>
                <input
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="billing@company.com"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-ink-2">WhatsApp Alert Number (E.164)</span>
                <input
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="+8801XXXXXXXXX"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono text-ink-1"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 cursor-pointer">
                <span className="font-medium text-ink-1">WhatsApp Alerts</span>
                <input
                  type="checkbox"
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  className="accent-[#165144]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 cursor-pointer">
                <span className="font-medium text-ink-1">Daily Email Digest</span>
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(e) => setDigestEnabled(e.target.checked)}
                  className="accent-[#165144]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Company Changes'}</span>
              </button>
            </div>
          </form>

          {/* Members & Access Control */}
          <div className="pt-5 border-t border-line space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                <Users className="w-3.5 h-3.5" />
                <span>Workspace Members ({activeCompany.members.length})</span>
              </div>
            </div>

            {activeCompany.members.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface-2/40 p-3 text-ink-3">
                No users assigned to this company yet.
              </div>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                {activeCompany.members.map((m) => (
                  <div
                    key={m.userId}
                    className="px-3 py-2.5 bg-surface-2/30 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-ink-1 truncate">{m.email}</div>
                      {m.fullName && (
                        <div className="text-[11px] text-ink-3 font-bengali">{m.fullName}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label={`Role for ${m.email}`}
                        disabled={memberBusyId === m.userId}
                        value={m.role}
                        onChange={(e) =>
                          void setMemberRole(m.userId, e.target.value as (typeof ROLES)[number])
                        }
                        className="rounded-lg bg-surface-1 border border-line-strong px-2 py-1 text-[11px] text-ink-1 capitalize"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={memberBusyId === m.userId}
                        onClick={() => void revokeMember(m.userId)}
                        className="px-2 py-1 rounded-lg border border-[#DD5555]/35 bg-[#DD5555]/10 text-[#DD5555] hover:bg-[#DD5555]/20 text-[11px] font-medium"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add registered user to this company */}
            {assignableUsers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  aria-label="Select user to assign"
                  value={addUserId}
                  onChange={(e) => setAddUserId(e.target.value)}
                  className="flex-1 min-w-[180px] rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-ink-1"
                >
                  <option value="">Assign registered user...</option>
                  {assignableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="New member role"
                  value={addUserRole}
                  onChange={(e) => setAddUserRole(e.target.value as (typeof ROLES)[number])}
                  className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-ink-1 capitalize"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addUserId || Boolean(memberBusyId)}
                  onClick={() => void handleAddMember()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 font-semibold text-ink-1 disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                  <span>Assign</span>
                </button>
              </div>
            )}
          </div>

          {/* Danger Zone */}
          <div className="pt-5 border-t border-line space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b83232] dark:text-[#FCA5A5]">
              Danger Zone
            </div>
            <div className="rounded-xl border border-[#DD5555]/35 bg-[#DD5555]/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-semibold text-ink-1">Delete Company Permanently</div>
                <div className="text-[11px] text-ink-3">
                  Removes all shipments, documents, L/Cs, invoices, and stored files for this tenant.
                </div>
              </div>
              {confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete()}
                    className="px-3 py-1.5 rounded-lg bg-[#DD5555] hover:bg-rose-600 text-white font-semibold"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-lg border border-line text-ink-3 hover:text-ink-1"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DD5555]/40 bg-[#DD5555]/10 hover:bg-[#DD5555]/20 text-[#DD5555] font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Company</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 3. USER ACCESS & GOVERNANCE SLIDE-OVER DRAWER                             */
/* ========================================================================= */

export function UserAccessDrawer({
  user,
  adminUserId,
  allCompanies,
  onClose,
  onUpdated,
  onDeleted,
}: {
  user: AdminUserRow | null;
  adminUserId: string;
  allCompanies: AdminCompanyRow[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: (userId: string) => void;
}) {
  const { notify } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [assignCompanyId, setAssignCompanyId] = useState('');
  const [assignRole, setAssignRole] = useState<(typeof ROLES)[number]>('member');
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name ?? '');
    setPhone(user.phone ?? '');
    setAssignCompanyId('');
    setAssignRole('member');
    setRecoveryLink(null);
    setCopied(false);
    setConfirmDelete(false);
    setErr(null);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, onClose]);

  if (!user) return null;
  const activeUser = user;
  const isSelf = activeUser.id === adminUserId;

  const assignedCompanyIds = new Set(activeUser.memberships.map((m) => m.companyId));
  const unassignedCompanies = allCompanies.filter((c) => !assignedCompanyIds.has(c.id));

  async function patchUser(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(activeUser.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        recovery_link?: string | null;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(json.error?.message ?? 'Action failed.');
        return null;
      }
      notify(successMsg, 'success');
      onUpdated();
      return json;
    } catch {
      setErr('Network error updating user.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    await patchUser(
      { full_name: fullName.trim() || null, phone: phone.trim() || null },
      'User profile saved'
    );
  }

  async function handleGenerateResetLink() {
    const res = await patchUser(
      { generate_recovery_link: true },
      'Password recovery link generated'
    );
    if (res?.recovery_link) {
      setRecoveryLink(res.recovery_link);
      setCopied(false);
    }
  }

  async function handleCopyLink() {
    if (!recoveryLink) return;
    try {
      await navigator.clipboard.writeText(recoveryLink);
      setCopied(true);
      notify('Recovery link copied to clipboard', 'success');
    } catch {
      notify('Copy failed — select and copy manually', 'error');
    }
  }

  async function handleAssignCompany() {
    if (!assignCompanyId) return;
    await patchUser(
      {
        membership_action: {
          type: 'upsert',
          company_id: assignCompanyId,
          role: assignRole,
        },
      },
      `Assigned ${assignRole.toUpperCase()} access`
    );
    setAssignCompanyId('');
  }

  async function handleDeleteUser() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(activeUser.id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(json.error?.message ?? 'Could not delete user.');
        return;
      }
      notify(`Deleted account ${activeUser.email}`, 'success');
      onDeleted(activeUser.id);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Manage ${activeUser.email}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/55"
    >
      <div className="w-full max-w-xl h-full bg-surface-1 border-l border-line flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-line bg-surface-2/50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-ink-1 truncate">{activeUser.email}</h2>
              {activeUser.is_platform_admin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#165144]/15 text-[#165144] dark:bg-[#41B784]/15 dark:text-[#41B784] text-[10px] font-semibold uppercase">
                  <ShieldCheck className="w-3 h-3" />
                  Super Admin
                </span>
              )}
              {activeUser.suspended && (
                <span className="px-2 py-0.5 rounded-md bg-[#DD5555]/15 text-[#DD5555] text-[10px] font-semibold uppercase">
                  Suspended
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-ink-3 mt-0.5">
              UID: {activeUser.id} · Joined {formatDhakaDate(activeUser.created_at)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-surface-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs">
          {err && (
            <div className="rounded-lg border border-[#DD5555]/40 bg-[#DD5555]/10 px-3 py-2 text-[#b83232] dark:text-[#FCA5A5]">
              {err}
            </div>
          )}

          {/* Profile Editor */}
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              Account Profile
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-ink-2">Full Name</span>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-ink-1 font-bengali"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-ink-2">Phone Number</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+8801XXXXXXXXX"
                  className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 font-mono text-ink-1"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] font-semibold disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>

          {/* Auth & Verification Controls */}
          <div className="pt-5 border-t border-line space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              Authentication &amp; Recovery
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!activeUser.email_confirmed ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void patchUser({ confirm_email: true }, 'Email verified manually')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#41B784]/40 bg-[#41B784]/10 text-[#165144] dark:text-[#41B784] font-semibold"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  <span>Verify Email Now</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-2 border border-line text-ink-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784]" />
                  <span>Email Verified</span>
                </span>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerateResetLink()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 text-ink-1 font-semibold"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                <span>Generate Password Reset Link</span>
              </button>
            </div>

            {recoveryLink && (
              <div className="rounded-xl border border-line bg-surface-2/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-ink-2">
                    One-Time Recovery Link (share securely)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line-strong bg-surface-1 text-[11px] text-ink-1"
                  >
                    {copied ? <Check className="w-3 h-3 text-[#41B784]" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <input
                  readOnly
                  value={recoveryLink}
                  className="w-full rounded-lg bg-surface-1 border border-line px-2.5 py-1.5 font-mono text-[11px] text-ink-2"
                />
              </div>
            )}
          </div>

          {/* Workspace Access & Role Matrix */}
          <div className="pt-5 border-t border-line space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              Workspace Access &amp; Roles ({activeUser.memberships.length})
            </div>

            {activeUser.memberships.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface-2/40 p-3 text-ink-3">
                No workspace memberships assigned.
              </div>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                {activeUser.memberships.map((m) => (
                  <div
                    key={m.companyId}
                    className="px-3 py-2.5 bg-surface-2/30 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-medium text-ink-1">{m.companyName}</span>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label={`Role in ${m.companyName}`}
                        disabled={busy}
                        value={m.role}
                        onChange={(e) =>
                          void patchUser(
                            {
                              membership_action: {
                                type: 'upsert',
                                company_id: m.companyId,
                                role: e.target.value,
                              },
                            },
                            `Updated ${m.companyName} role`
                          )
                        }
                        className="rounded-lg bg-surface-1 border border-line-strong px-2 py-1 text-[11px] text-ink-1 capitalize"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void patchUser(
                            {
                              membership_action: {
                                type: 'remove',
                                company_id: m.companyId,
                              },
                            },
                            `Removed from ${m.companyName}`
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-[#DD5555]/35 bg-[#DD5555]/10 text-[#DD5555] hover:bg-[#DD5555]/20 text-[11px] font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {unassignedCompanies.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  aria-label="Grant company access"
                  value={assignCompanyId}
                  onChange={(e) => setAssignCompanyId(e.target.value)}
                  className="flex-1 min-w-[180px] rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-ink-1"
                >
                  <option value="">Grant access to company...</option>
                  {unassignedCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Role for new company access"
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as (typeof ROLES)[number])}
                  className="rounded-lg bg-surface-2 border border-line-strong px-2.5 py-1.5 text-ink-1 capitalize"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignCompanyId || busy}
                  onClick={() => void handleAssignCompany()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong bg-surface-2 hover:bg-surface-1 font-semibold text-ink-1 disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                  <span>Grant</span>
                </button>
              </div>
            )}
          </div>

          {/* Governance: Suspend / Delete */}
          <div className="pt-5 border-t border-line space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b83232] dark:text-[#FCA5A5]">
              Account Governance
            </div>
            {isSelf ? (
              <div className="rounded-xl border border-line bg-surface-2/50 p-3 text-ink-3">
                Self-protection active: you cannot suspend or delete your own Super Admin account.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="rounded-xl border border-line bg-surface-2/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-ink-1">
                      {activeUser.suspended ? 'Reactivate Account' : 'Suspend Account'}
                    </div>
                    <div className="text-[11px] text-ink-3">
                      {activeUser.suspended
                        ? 'Restore sign-in access immediately.'
                        : 'Block sign-in while preserving all workspace records.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void patchUser(
                        { suspended: !activeUser.suspended },
                        activeUser.suspended ? 'Account reactivated' : 'Account suspended'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border ${
                      activeUser.suspended
                        ? 'border-[#41B784]/40 bg-[#41B784]/10 text-[#165144] dark:text-[#41B784]'
                        : 'border-[#EFC352]/40 bg-[#EFC352]/15 text-amber-800 dark:text-[#EFC352]'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{activeUser.suspended ? 'Reactivate' : 'Suspend'}</span>
                  </button>
                </div>

                <div className="rounded-xl border border-[#DD5555]/35 bg-[#DD5555]/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-ink-1">Delete Auth Account</div>
                    <div className="text-[11px] text-ink-3">
                      Permanently deletes this user from Supabase Auth and removes all memberships.
                    </div>
                  </div>
                  {confirmDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteUser()}
                        className="px-3 py-1.5 rounded-lg bg-[#DD5555] hover:bg-rose-600 text-white font-semibold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-line text-ink-3 hover:text-ink-1"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DD5555]/40 bg-[#DD5555]/10 hover:bg-[#DD5555]/20 text-[#DD5555] font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete User</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
