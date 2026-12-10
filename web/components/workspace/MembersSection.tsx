'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Crown,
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
  created_at: string;
}

interface InviteItem {
  id: string;
  email: string;
  role: MemberRole;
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
  const [data, setData] = useState<MembersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canInvite = canManageMembers(currentRole);
  const canEditRoles = canChangeRole(currentRole);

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
      setFeedback(
        json.email_sent
          ? `Invitation sent to ${json.invite?.email}.`
          : `Invitation created for ${json.invite?.email}. (Email delivery skipped: RESEND_API_KEY not configured.)`
      );
      await loadMembers();
    } catch {
      setError('Network error while sending invitation.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: MemberRole) {
    setError(null);
    setFeedback(null);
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
    } catch {
      setError('Network error while updating role.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(userId: string) {
    setError(null);
    setFeedback(null);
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
          <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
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
          <div className="text-xs px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-ink-2 font-mono">
            Seats: {data.seats.used} / {data.seats.limit ?? '∞'} ({data.seats.plan})
          </div>
        )}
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

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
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
              className="w-full rounded-xl bg-surface-1 border border-line-strong pl-9 pr-3 py-2 text-sm text-ink-1 placeholder:text-ink-3/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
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
              className="w-full sm:w-32 rounded-xl bg-surface-1 border border-line-strong px-3 py-2 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-4 py-2 transition-colors"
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
            className="text-emerald-400 hover:underline"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              Active members ({data.members.length})
            </h3>
            <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
              {data.members.map((member) => {
                const isSelf = member.user_id === currentUserId;
                const initials = (member.full_name || 'M')
                  .split(' ')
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
                      <span className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-xs font-semibold flex items-center justify-center shrink-0">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate">
                          {member.full_name || 'Unnamed member'}{' '}
                          {isSelf && <span className="text-xs text-emerald-400">(you)</span>}
                        </div>
                        <div className="text-xs text-ink-3 font-mono truncate">
                          {member.user_id}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {canEditRoles && !isSelf ? (
                        <select
                          aria-label={`Role for ${member.full_name || member.user_id}`}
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
                          aria-label={`Remove ${member.full_name || member.user_id}`}
                          className="p-1.5 rounded-lg text-ink-3 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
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
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                Pending invitations ({data.invites.length})
              </h3>
              {data.invites.length === 0 ? (
                <p className="text-xs text-ink-3">No pending invitations.</p>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line overflow-hidden">
                  {data.invites.map((invite) => (
                    <div
                      key={invite.id}
                      className="p-3.5 bg-surface-2/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-1 truncate flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                          <span className="truncate">{invite.email}</span>
                        </div>
                        <div className="text-xs text-ink-3 mt-0.5">
                          Role: <span className="capitalize">{invite.role}</span> &middot; Expires{' '}
                          {new Date(invite.expires_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'Asia/Dhaka',
                          })}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 self-start sm:self-center">
                        <Clock className="w-3 h-3" />
                        <span>Pending</span>
                      </span>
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
