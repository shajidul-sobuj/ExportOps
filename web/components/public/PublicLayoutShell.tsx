'use client';

import React from 'react';
import CookieConsentBar from '@/components/public/CookieConsentBar';
import LandingFooter from '@/components/public/LandingFooter';
import LandingHeader from '@/components/public/LandingHeader';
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
  const { locale } = useLanguage();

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
