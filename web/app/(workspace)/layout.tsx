import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';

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
    redirect('/onboarding');
  }

  return (
    <WorkspaceShell
      companyName={ctx.activeCompany.name}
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
