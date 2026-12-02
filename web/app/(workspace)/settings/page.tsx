import { redirect } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { getPlanLimits, isPilotExpired } from '@/lib/plans';
import { getMonthlyUsage } from '@/lib/usage';
import MembersSection from '@/components/workspace/MembersSection';
import SettingsWorkspaceClient from '@/components/workspace/SettingsWorkspaceClient';

export default async function SettingsPage() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany || !ctx.role) {
    redirect('/login');
  }

  const supabase = await createClient();
  const companyId = ctx.activeCompany.id;

  const [{ data: profile }, usage, { count: memberCount }, { count: inviteCount }] =
    await Promise.all([
      supabase.from('profiles').select('full_name, phone').eq('id', ctx.user.id).maybeSingle(),
      getMonthlyUsage(companyId),
      supabase
        .from('memberships')
        .select('user_id', { count: 'exact', head: true })
        .eq('company_id', companyId),
      supabase
        .from('invites')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', companyId)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString()),
    ]);

  const planLimits = getPlanLimits(ctx.activeCompany.plan);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
          <SlidersHorizontal className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold font-display text-ink-1">Settings</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            Manage your profile, company details, team members, plan usage, and privacy controls.
          </p>
        </div>
      </div>

      <SettingsWorkspaceClient
        profile={{
          full_name: String(profile?.full_name ?? ''),
          phone: String(profile?.phone ?? ''),
        }}
        company={{
          id: ctx.activeCompany.id,
          name: ctx.activeCompany.name,
          legal_name: ctx.activeCompany.legal_name ?? '',
          plan: ctx.activeCompany.plan,
          plan_expires_at: ctx.activeCompany.plan_expires_at,
        }}
        role={ctx.role}
        usage={usage}
        limits={{
          shipmentsPerMonth: Number.isFinite(planLimits.shipmentsPerMonth)
            ? planLimits.shipmentsPerMonth
            : null,
          docsPerMonth: Number.isFinite(planLimits.docsPerMonth)
            ? planLimits.docsPerMonth
            : null,
          seats: Number.isFinite(planLimits.seats) ? planLimits.seats : null,
        }}
        seatsUsed={(memberCount ?? 0) + (inviteCount ?? 0)}
        pilotExpired={isPilotExpired(ctx.activeCompany.plan, ctx.activeCompany.plan_expires_at)}
      />

      <MembersSection currentUserId={ctx.user.id} currentRole={ctx.role} />
    </div>
  );
}
