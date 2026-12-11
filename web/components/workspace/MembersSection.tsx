'use client';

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
  if (role === 'owner') return <Crown className="w-3.5 h-3.5 text-amber-700 dark:text-[#EFC352]" aria-hidden="true" />;
  if (role === 'admin') return <Shield className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" aria-hidden="true" />;
  return <UserCheck className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />;
}

export default function MembersSection({
  currentUserId,
  currentRole,
}: {
  currentUserId: string;
  currentRole: MemberRole;
}) {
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
      setError(`Copy failed. Share this link manually: ${fullUrl}`);
    }
  }

  async function loadMembers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/members', { cache: 'no-store' });
      const json = (await res.json()) as MembersResponse & { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Could not load team members.');
        return;
      }
      setData(json);
    } catch {
      setError('Network error while loading team members.');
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
        setError(json.error?.message ?? 'Unable to send invitation.');
        return;
      }

      setInviteEmail('');
      setLastInviteUrl(json.invite?.invite_url ?? null);
      setFeedback(
        json.email_sent
          ? `Invitation sent to ${json.invite?.email}.`
          : `Invitation created for ${json.invite?.email}. Email delivery is not configured — copy the invite link below to share manually.`
      );
      await loadMembers();
      router.refresh();
    } catch {
      setError('Network error while sending invitation.');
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
        setError(json.error?.message ?? 'Unable to revoke invitation.');
        return;
      }
      setFeedback(`Invitation for ${email} revoked.`);
      await loadMembers();
      router.refresh();
    } catch {
      setError('Network error while revoking invitation.');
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
        setError(json.error?.message ?? 'Unable to update role.');
        return;
      }
      setFeedback('Member role updated.');
      await loadMembers();
      router.refresh();
    } catch {
      setError('Network error while updating role.');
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
        setError(json.error?.message ?? 'Unable to remove member.');
        return;
      }
      setFeedback('Member removed from workspace.');
      await loadMembers();
      router.refresh();
    } catch {
      setError('Network error while removing member.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-xl bg-[#165144]/10 dark:bg-[#41B784]/12 border border-[#165144]/25 dark:border-[#41B784]/30 flex items-center justify-center text-[#165144] dark:text-[#41B784] shrink-0 mt-0.5">
            <Users className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink-1">Members &amp; Invitations</h2>
            <p className="mt-0.5 text-xs text-ink-3">
              Manage who can upload documents, confirm extractions, and resolve discrepancies.
            </p>
          </div>
        </div>

        {data && (
          <div className="text-xs px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-ink-2 font-mono tabular-nums">
            Seats: {data.seats.used} / {data.seats.limit ?? '∞'} ({data.seats.plan})
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#b83232]/30 dark:border-rose-500/35 bg-[#b83232]/10 dark:bg-rose-500/12 px-3.5 py-2.5 text-sm text-[#991b1b] dark:text-rose-200 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0 text-[#b83232] dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-[#165144]/30 dark:border-[#41B784]/35 bg-[#165144]/8 dark:bg-[#41B784]/12 px-3.5 py-2.5 text-sm text-[#14473c] dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#165144] dark:text-[#41B784]" />
            <span>{feedback}</span>
          </div>
          {lastInviteUrl && (
            <button
              type="button"
              onClick={() => void copyInviteLink(lastInviteUrl, 'banner')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#165144] hover:bg-[#13463b] dark:bg-[#41B784] dark:hover:bg-[#35a474] text-white dark:text-slate-950 font-medium text-xs px-3 py-1.5 transition-colors shrink-0"
            >
              {copiedKey === 'banner' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied link</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy invite link</span>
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
            <Mail className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="inviteEmail" className="sr-only">
              Teammate email
            </label>
            <input
              id="inviteEmail"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="w-full rounded-xl bg-surface-1 border border-line-strong pl-9 pr-3 py-2 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-[#165144]/40 dark:focus:ring-[#41B784]/45"
            />
          </div>
          <div>
            <label htmlFor="inviteRole" className="sr-only">
              Role
            </label>
            <select
              id="inviteRole"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
              className="w-full sm:w-32 rounded-xl bg-surface-1 border border-line-strong px-3 py-2 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/40 dark:focus:ring-[#41B784]/45"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#165144] hover:bg-[#13463b] dark:bg-[#41B784] dark:hover:bg-[#35a474] disabled:opacity-50 text-white dark:text-slate-950 font-semibold text-sm px-4 py-2 transition-colors"
          >
            <MailPlus className="w-4 h-4" />
            <span>{submitting ? 'Sending...' : 'Send invite'}</span>
          </button>
        </form>
      )}

      {loading ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-14 rounded-xl bg-surface-2" />
          <div className="h-14 rounded-xl bg-surface-2" />
        </div>
      ) : !data ? (
        <div className="text-sm text-ink-3">
          Unable to display members right now.{' '}
          <button
            type="button"
            onClick={() => void loadMembers()}
            className="text-[#165144] dark:text-[#41B784] hover:underline font-medium"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 tabular-nums">
              Active members ({data.members.length})
            </h3>
            <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
              {data.members.map((member) => {
                const isSelf = member.user_id === currentUserId;
                const displayName = member.full_name || member.email || 'Unnamed member';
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
                      <span className="w-8 h-8 rounded-lg bg-[#165144]/10 dark:bg-[#41B784]/15 border border-[#165144]/25 dark:border-[#41B784]/30 text-[#165144] dark:text-[#41B784] text-xs font-semibold flex items-center justify-center shrink-0">
                        {initials || 'M'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate">
                          {member.full_name || 'Unnamed member'}{' '}
                          {isSelf && (
                            <span className="text-xs font-medium text-[#165144] dark:text-[#41B784]">
                              (you)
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
                          aria-label={`Role for ${member.full_name || member.email || member.user_id}`}
                          value={member.role}
                          disabled={busyId === member.user_id}
                          onChange={(e) =>
                            void handleRoleChange(member.user_id, e.target.value as MemberRole)
                          }
                          className="rounded-lg bg-surface-1 border border-line-strong px-2.5 py-1.5 text-xs text-ink-1 capitalize"
                        >
                          <option value="member">member</option>
                          <option value="admin">admin</option>
                          <option value="owner">owner</option>
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-1 border border-line text-xs text-ink-2 capitalize">
                          <RoleIcon role={member.role} />
                          <span>{member.role}</span>
                        </span>
                      )}

                      {canInvite && !isSelf && (
                        <button
                          type="button"
                          disabled={busyId === member.user_id}
                          onClick={() => void handleRemove(member.user_id)}
                          aria-label={`Remove ${member.full_name || member.email || member.user_id}`}
                          className="p-1.5 rounded-lg text-ink-3 hover:text-[#b83232] dark:hover:text-rose-400 hover:bg-[#b83232]/10 dark:hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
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
                Pending invitations ({data.invites.length})
              </h3>
              {data.invites.length === 0 ? (
                <p className="text-xs text-ink-3">No pending invitations.</p>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                  {data.invites.map((invite) => (
                    <div
                      key={invite.id}
                      className="p-3.5 bg-surface-2/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                          <span className="truncate">{invite.email}</span>
                        </div>
                        <div className="text-xs text-ink-3 mt-0.5 tabular-nums">
                          Role: <span className="capitalize">{invite.role}</span> &middot; Expires{' '}
                          {new Date(invite.expires_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'Asia/Dhaka',
                          })}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-[#EFC352] border border-amber-600/25 dark:border-amber-500/30">
                          <Clock className="w-3 h-3" />
                          <span>Pending</span>
                        </span>
                        {invite.invite_url && (
                          <button
                            type="button"
                            onClick={() => void copyInviteLink(invite.invite_url!, invite.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-surface-1 border border-line-strong text-ink-2 hover:text-ink-1 hover:border-[#165144]/40 dark:hover:border-[#41B784]/40 transition-colors"
                          >
                            {copiedKey === invite.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Link2 className="w-3.5 h-3.5" />
                                <span>Copy link</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === invite.id}
                          onClick={() => void handleRevokeInvite(invite.id, invite.email)}
                          aria-label={`Revoke invitation for ${invite.email}`}
                          className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg text-ink-3 hover:text-[#b83232] dark:hover:text-rose-400 hover:bg-[#b83232]/10 dark:hover:bg-rose-500/10 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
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
