import CookieConsentBar from '@/components/public/CookieConsentBar';
import PublicFooter from '@/components/public/PublicFooter';
import PublicHeader from '@/components/public/PublicHeader';
import { getAuthContext } from '@/lib/auth/tenancy';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let isAuthenticated = false;
  let dashboardHref = '/dashboard';
  let isPlatformAdmin = false;
  let userEmail: string | undefined;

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
    <div className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      <PublicHeader
        isAuthenticated={isAuthenticated}
        dashboardHref={dashboardHref}
        isPlatformAdmin={isPlatformAdmin}
        userEmail={userEmail}
      />

      <main id="main" className="flex-1">{children}</main>

      <PublicFooter isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
      <CookieConsentBar />
    </div>
  );
}
