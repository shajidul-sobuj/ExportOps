import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import MembersSection from '@/components/workspace/MembersSection';

export default async function SettingsPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany || !ctx.role) {
    redirect('/login');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-1">Settings</h1>
        <p className="mt-1 text-sm text-ink-3">
          Manage your workspace profile, team members, and plan limits.
        </p>
      </div>

      <section className="rounded-2xl bg-surface-1 border border-line p-6 space-y-3">
        <h2 className="text-base font-semibold text-ink-1">Company</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-xs text-ink-3">Company name</dt>
            <dd className="mt-1 font-medium text-ink-1">{ctx.activeCompany.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Plan</dt>
            <dd className="mt-1 font-medium text-ink-1 capitalize">{ctx.activeCompany.plan}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Interface language</dt>
            <dd className="mt-1 text-xs text-ink-3">
              English <span className="text-amber-300">(Bengali interface coming soon)</span>
            </dd>
          </div>
        </dl>
      </section>

      <MembersSection currentUserId={ctx.user.id} currentRole={ctx.role} />
    </div>
  );
}
