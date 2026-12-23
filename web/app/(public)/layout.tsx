import { LanguageProvider } from '@/components/domain/LanguageContext';
import PublicLayoutShell from '@/components/public/PublicLayoutShell';
import { getAuthContext } from '@/lib/auth/tenancy';
import { getLocale } from '@/lib/i18n/server';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let isAuthenticated = false;
  let dashboardHref = '/dashboard';
  let isPlatformAdmin = false;
  let userEmail: string | undefined;

  const locale = await getLocale();

  try {
    const ctx = await getAuthContext();
    if (ctx) {
      isAuthenticated = true;
      isPlatformAdmin = ctx.isPlatformAdmin;
      userEmail = ctx.user.email ?? undefined;
      if (!ctx.activeCompany) {
        dashboardHref = ctx.isPlatformAdmin ? '/admin' : '/onboarding';
      } else {
        dashboardHref = '/dashboard';
      }
    }
  } catch {
    // Public pages remain accessible even if auth cookies/env are unavailable
  }

  return (
    <LanguageProvider initialLocale={locale}>
      <PublicLayoutShell
        isAuthenticated={isAuthenticated}
        dashboardHref={dashboardHref}
        isPlatformAdmin={isPlatformAdmin}
        userEmail={userEmail}
      >
        {children}
      </PublicLayoutShell>
    </LanguageProvider>
  );
}
