'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Link2,
  Mail,
  MailPlus,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { canChangeRole, canManageMembers, type MemberRole } from '@/lib/auth/roles';
import { formatDhakaDate } from '@/lib/format';

interface MemberItem {
  user_id: string;
  role: MemberRole;
  full_name: string | null;
  email?: string | null;
  created_at: string;
}

interface InviteItem {
  id: string;
  email: string;
  role: MemberRole;
  invite_url?: string;
  expires_at: string;
  created_at: string;
}

interface MembersResponse {
  members: MemberItem[];
  invites: InviteItem[];
  seats: {
    used: number;
    limit: number | null;
    plan: string;
  };
}

function RoleIcon({ role }: { role: MemberRole }) {
  if (role === 'owner') return <Crown className="w-3.5 h-3.5 text-warn" aria-hidden="true" />;
  if (role === 'admin') return <Shield className="w-3.5 h-3.5 text-brand" aria-hidden="true" />;
  return <UserCheck className="w-3.5 h-3.5 text-info" aria-hidden="true" />;
}

export default function MembersSection({
  currentUserId,
  currentRole,
}: {
  currentUserId: string;
  currentRole: MemberRole;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const [data, setData] = useState<MembersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canInvite = canManageMembers(currentRole);
  const canEditRoles = canChangeRole(currentRole);

  async function copyInviteLink(inviteUrl: string, key: string) {
    const fullUrl =
      typeof window !== 'undefined' && inviteUrl.startsWith('/')
        ? `${window.location.origin}${inviteUrl}`
        : inviteUrl;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      setError(t('team.copy_failed', { url: fullUrl }));
    }
  }

  async function loadMembers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/members', { cache: 'no-store' });
      const json = (await res.json()) as MembersResponse & { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('team.load_failed'));
        return;
      }
      setData(json);
    } catch {
      setError(t('team.load_network'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMembers();
  }, []);

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setLastInviteUrl(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/members/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const json = (await res.json()) as {
        invite?: InviteItem;
        email_sent?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? t('team.invite_failed'));
        return;
      }

      setInviteEmail('');
      setLastInviteUrl(json.invite?.invite_url ?? null);
      setFeedback(
        json.email_sent
          ? t('team.invite_sent', { email: json.invite?.email ?? '' })
          : t('team.invite_created', { email: json.invite?.email ?? '' })
      );
      await loadMembers();
      router.refresh();
    } catch {
      setError(t('team.invite_network'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevokeInvite(inviteId: string, email: string) {
    setError(null);
    setFeedback(null);
    setLastInviteUrl(null);
    setBusyId(inviteId);
    try {
      const res = await fetch(`/api/members/invites/${encodeURIComponent(inviteId)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('team.revoke_failed'));
        return;
      }
      setFeedback(t('team.revoked', { email }));
      await loadMembers();
      router.refresh();
    } catch {
      setError(t('team.revoke_network'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(userId: string, nextRole: MemberRole) {
    setError(null);
    setFeedback(null);
    setLastInviteUrl(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/members/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('team.role_failed'));
        return;
      }
      setFeedback(t('team.role_updated'));
      await loadMembers();
      router.refresh();
    } catch {
      setError(t('team.role_network'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(userId: string) {
    setError(null);
    setFeedback(null);
    setLastInviteUrl(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/members/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? t('team.remove_failed'));
        return;
      }
      setFeedback(t('team.removed'));
      await loadMembers();
      router.refresh();
    } catch {
      setError(t('team.remove_network'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl bg-surface-1 border border-line p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-xl bg-surface-2 flex items-center justify-center text-ink-2 shrink-0 mt-0.5">
            <Users className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink-1">{t('team.title')}</h2>
            <p className="mt-0.5 text-xs text-ink-3">
              {t('team.desc')}
            </p>
          </div>
        </div>

        {data && (
          <div className="text-xs px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-ink-2 font-mono tabular-nums">
            {t('team.seats', { used: data.seats.used, limit: data.seats.limit ?? '∞', plan: data.seats.plan })}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-err-solid/30 bg-err-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-ok-solid/30 bg-ok-solid/10 px-3.5 py-2.5 text-sm text-ink-1 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-brand" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
          {lastInviteUrl && (
            <button
              type="button"
              onClick={() => void copyInviteLink(lastInviteUrl, 'banner')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-medium text-xs px-3 py-1.5 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              {copiedKey === 'banner' ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('team.copied_link')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('team.copy_invite_link')}</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {canInvite && (
        <form
          onSubmit={handleInvite}
          className="rounded-xl bg-surface-2/80 border border-line p-4 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Mail className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <label htmlFor="inviteEmail" className="sr-only">
              {t('team.email_label')}
            </label>
            <input
              id="inviteEmail"
              type="email"
              required
              autoComplete="email"
              spellCheck={false}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="w-full rounded-xl bg-surface-1 border border-line-strong pl-9 pr-3 py-2 text-sm text-ink-1 placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            />
          </div>
          <div>
            <label htmlFor="inviteRole" className="sr-only">
              {t('team.role')}
            </label>
            <select
              id="inviteRole"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
              className="w-full sm:w-32 rounded-xl bg-surface-1 border border-line-strong px-3 py-2 text-sm text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              <option value="member">{t('role.member')}</option>
              <option value="admin">{t('role.admin')}</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm px-4 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <MailPlus className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? t('team.sending') : t('team.send_invite')}</span>
          </button>
        </form>
      )}

      {loading ? (
        <div className="space-y-2 animate-pulse motion-reduce:animate-none" role="status" aria-label={t('state.loading')}>
          <div className="h-14 rounded-xl bg-surface-2" />
          <div className="h-14 rounded-xl bg-surface-2" />
        </div>
      ) : !data ? (
        <div className="text-sm text-ink-3">
          {t('team.unavailable')}{' '}
          <button
            type="button"
            onClick={() => void loadMembers()}
            className="text-brand hover:underline font-medium"
          >
            {t('action.retry')}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 tabular-nums">
              {t('team.active_members', { count: data.members.length })}
            </h3>
            <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
              {data.members.map((member) => {
                const isSelf = member.user_id === currentUserId;
                const displayName = member.full_name || member.email || t('team.unnamed');
                const initials = displayName
                  .split(/[\s@]+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')
                  .toUpperCase();
                return (
                  <div
                    key={member.user_id}
                    className="p-3.5 bg-surface-2/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-brand-soft/60 dark:bg-brand-soft/30 text-brand text-xs font-semibold flex items-center justify-center shrink-0">
                        {initials || 'M'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate">
                          {member.full_name || t('team.unnamed')}{' '}
                          {isSelf && (
                            <span className="text-xs font-medium text-brand">
                              {t('team.you')}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-xs text-ink-3 truncate ${
                            member.email ? '' : 'font-mono'
                          }`}
                        >
                          {member.email || member.user_id}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {canEditRoles && !isSelf ? (
                        <select
                          aria-label={t('team.role_for', { name: member.full_name || member.email || member.user_id })}
                          value={member.role}
                          disabled={busyId === member.user_id}
                          onChange={(e) =>
                            void handleRoleChange(member.user_id, e.target.value as MemberRole)
                          }
                          className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1 capitalize"
                        >
                          <option value="member">{t('role.member')}</option>
                          <option value="admin">{t('role.admin')}</option>
                          <option value="owner">{t('role.owner')}</option>
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-1 border border-line text-xs text-ink-2 capitalize">
                          <RoleIcon role={member.role} />
                          <span>{t(`role.${member.role}`)}</span>
                        </span>
                      )}

                      {canInvite && !isSelf && (
                        <button
                          type="button"
                          disabled={busyId === member.user_id}
                          onClick={() => void handleRemove(member.user_id)}
                          aria-label={t('team.remove_named', { name: member.full_name || member.email || member.user_id })}
                          className="p-1.5 rounded-lg text-ink-3 hover:text-err hover:bg-err-solid/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {canInvite && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 tabular-nums">
                {t('team.pending_invites', { count: data.invites.length })}
              </h3>
              {data.invites.length === 0 ? (
                <p className="text-xs text-ink-3">{t('team.no_pending')}</p>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                  {data.invites.map((invite) => (
                    <div
                      key={invite.id}
                      className="p-3.5 bg-surface-2/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-ink-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{invite.email}</span>
                        </div>
                        <div className="text-xs text-ink-3 mt-0.5 tabular-nums">
                          {t('team.role_expires', {
                            role: t(`role.${invite.role}`),
                            date: formatDhakaDate(invite.expires_at),
                          })}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-warn-solid/15 text-warn border border-warn-solid/40">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>{t('team.pending')}</span>
                        </span>
                        {invite.invite_url && (
                          <button
                            type="button"
                            onClick={() => void copyInviteLink(invite.invite_url!, invite.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-surface-1 border border-line-strong text-ink-2 hover:text-ink-1 hover:border-brand/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                          >
                            {copiedKey === invite.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                                <span>{t('team.copied')}</span>
                              </>
                            ) : (
                              <>
                                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('team.copy_link')}</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === invite.id}
                          onClick={() => void handleRevokeInvite(invite.id, invite.email)}
                          aria-label={t('team.revoke_named', { email: invite.email })}
                          className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg text-ink-3 hover:text-err hover:bg-err-solid/10 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t('team.revoke')}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
