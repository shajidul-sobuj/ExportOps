'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import CookieConsentBar from '@/components/public/CookieConsentBar';
import LandingFooter from '@/components/public/LandingFooter';
import LandingHeader from '@/components/public/LandingHeader';
import PublicFooter from '@/components/public/PublicFooter';
import PublicHeader from '@/components/public/PublicHeader';
import { useLanguage } from '@/components/domain/LanguageContext';

export interface PublicLayoutShellProps {
  isAuthenticated: boolean;
  dashboardHref: string;
  isPlatformAdmin: boolean;
  userEmail?: string;
  children: React.ReactNode;
}

export default function PublicLayoutShell({
  isAuthenticated,
  dashboardHref,
  isPlatformAdmin,
  userEmail,
  children,
}: PublicLayoutShellProps) {
  const pathname = usePathname() ?? '/';
  const { locale } = useLanguage();
  const isLanding = pathname === '/';

  if (isLanding) {
    return (
      <div lang={locale} className="dark-stage min-h-screen bg-canvas text-[#E8EFEA] flex flex-col">
        <LandingHeader
          isAuthenticated={isAuthenticated}
          dashboardHref={dashboardHref}
          isPlatformAdmin={isPlatformAdmin}
          userEmail={userEmail}
        />

        <main id="main" className="flex-1">
          {children}
        </main>

        <LandingFooter isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
        <CookieConsentBar />
      </div>
    );
  }

  return (
    <div lang={locale} className="min-h-screen bg-canvas text-ink-1 flex flex-col">
      <PublicHeader
        isAuthenticated={isAuthenticated}
        dashboardHref={dashboardHref}
        isPlatformAdmin={isPlatformAdmin}
        userEmail={userEmail}
      />

      <main id="main" className="flex-1">
        {children}
      </main>

      <PublicFooter isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
      <CookieConsentBar />
    </div>
  );
}
