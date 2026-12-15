import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import { getPlanNotice } from '@/lib/plans';
import { getMonthlyUsage } from '@/lib/usage';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany || !ctx.role) {
    if (ctx.isPlatformAdmin) {
      return (
        <WorkspaceShell
          companyName="ExportOps Platform"
          companies={[]}
          plan="admin"
          role="owner"
          userEmail={ctx.user.email ?? ''}
          isPlatformAdmin={true}
          isPlatformAdminOnly={true}
          isDemoMode={false}
        >
          {children}
        </WorkspaceShell>
      );
    }
    redirect('/onboarding');
  }

  const usage = await getMonthlyUsage(ctx.activeCompany.id).catch(() => null);
  const planNotice = getPlanNotice({
    plan: ctx.activeCompany.plan,
    planExpiresAt: ctx.activeCompany.plan_expires_at,
    usage,
  });

  return (
    <WorkspaceShell
      planNotice={planNotice}
      activeCompanyId={ctx.activeCompany.id}
      companyName={ctx.activeCompany.name}
      companies={ctx.memberships.map((m) => ({
        id: m.company_id,
        name: m.company.name,
        plan: m.company.plan,
        role: m.role,
      }))}
      plan={ctx.activeCompany.plan}
      role={ctx.role}
      userEmail={ctx.user.email ?? ''}
      isPlatformAdmin={ctx.isPlatformAdmin}
      isDemoMode={Boolean(ctx.isDemoMode)}
    >
      {children}
    </WorkspaceShell>
  );
}
