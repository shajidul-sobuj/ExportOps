import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarClock } from 'lucide-react';

const navMocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  pathname: '/dashboard',
  locale: 'en' as 'en' | 'bn',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => navMocks.pathname,
  useSearchParams: () => navMocks.searchParams,
}));

vi.mock('@/lib/i18n/server', async () => {
  const { createTranslator } = await import('@/lib/i18n/translations');
  return {
    getLocale: async () => navMocks.locale,
    getTranslator: async () => createTranslator(navMocks.locale),
  };
});

import {
  isPasswordLengthValid,
  MIN_PASSWORD_LENGTH,
  passwordPolicySchema,
} from '@/lib/auth/password';
import AuthLayout from '@/app/(auth)/layout';
import LoginPage from '@/app/(auth)/login/page';
import SignupPage from '@/app/(auth)/signup/page';
import ForgotPasswordPage from '@/app/(auth)/forgot-password/page';
import ResetPasswordPage from '@/app/(auth)/reset-password/page';
import OnboardingPage from '@/app/onboarding/page';
import SetupChecklist from '@/components/workspace/SetupChecklist';
import { StatCard } from '@/components/ui/stat-card';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import { LanguageProvider } from '@/components/domain/LanguageContext';

function withLocale(el: React.ReactElement, locale: 'en' | 'bn' = 'en') {
  return React.createElement(LanguageProvider, { initialLocale: locale, children: el });
}

describe('Task U2+U3: Auth, Onboarding, Dashboard & WorkspaceShell polish', () => {
  beforeEach(() => {
    navMocks.searchParams = new URLSearchParams();
    navMocks.pathname = '/dashboard';
    navMocks.locale = 'en';
  });

  it('enforces one shared 10-char password policy constant across auth flows', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(10);
    expect(isPasswordLengthValid('123456789')).toBe(false);
    expect(isPasswordLengthValid('1234567890')).toBe(true);
    expect(passwordPolicySchema.safeParse('short').success).toBe(false);
    expect(passwordPolicySchema.safeParse('ExportOps2026!').success).toBe(true);
  });

  it('renders AuthLayout with skip link, ThemeToggle, main tabIndex=-1, and proper Bengali span', async () => {
    const el = await AuthLayout({ children: React.createElement('div', null, 'Body') });
    const html = renderToStaticMarkup(el);

    expect(html).toContain('href="#main"');
    expect(html).toContain('Skip to content');
    expect(html).toContain('id="main"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('Switch to dark mode');
    expect(html).toContain('<span lang="bn" class="font-bengali leading-relaxed">বাংলা</span>');

    navMocks.locale = 'bn';
    const bnEl = await AuthLayout({ children: React.createElement('div', null, 'Body') });
    const bnHtml = renderToStaticMarkup(bnEl);
    expect(bnHtml).toContain('মূল কনটেন্টে যান');
  });

  it('renders LoginPage with prominent top demo callout on ?demo=1, tabpanel semantics, and input polish', () => {
    navMocks.searchParams = new URLSearchParams('demo=1');
    const html = renderToStaticMarkup(withLocale(React.createElement(LoginPage)));

    // Prominent demo callout appears BEFORE the sign-in method tablist
    const demoIndex = html.indexOf('data-testid="demo-callout"');
    const tablistIndex = html.indexOf('role="tablist"');
    expect(demoIndex).toBeGreaterThan(-1);
    expect(tablistIndex).toBeGreaterThan(demoIndex);
    expect(html).toContain('data-prominent="true"');
    expect(html).toContain('Open Demo Workspace');

    // ARIA tabpanel bindings
    expect(html).toContain('aria-controls="login-panel-password"');
    expect(html).toContain('aria-controls="login-panel-magic"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="login-tab-password"');

    // Neutral email placeholder & attributes
    expect(html).toContain('inputMode="email"');
    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('placeholder="name@company.com…"');
    expect(html).not.toContain('placeholder="demo@exportops.app"');

    // Forgot password hover underline + 44px password toggle with aria-pressed
    expect(html).toContain('hover:underline');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('min-h-[44px] min-w-[44px]');
    expect(html).not.toContain('Please wait...');
  });

  it('renders SignupPage without env var leaks, fixes nextPath bug, and uses brand accent checkbox', () => {
    const html = renderToStaticMarkup(withLocale(React.createElement(SignupPage)));

    // Zero env var names or file paths leaked to users
    expect(html).not.toContain('NEXT_PUBLIC_SUPABASE_URL');
    expect(html).not.toContain('NEXT_PUBLIC_SUPABASE_ANON_KEY');
    expect(html).not.toContain('web/.env.local');
    expect(html).not.toContain('Supabase');

    // Default nextPath (/dashboard) links cleanly to /login without redundant ?next=%2Fdashboard
    expect(html).toContain('href="/login"');
    expect(html).not.toContain('href="/login?next=%2Fdashboard"');

    // Custom nextPath is preserved
    navMocks.searchParams = new URLSearchParams('next=/bonds');
    const customNextHtml = renderToStaticMarkup(withLocale(React.createElement(SignupPage)));
    expect(customNextHtml).toContain('href="/login?next=%2Fbonds"');

    // Input attrs, 10-char min, and accessible accent checkbox
    expect(html).toContain('inputMode="email"');
    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('minLength="10"');
    expect(html).toContain('accent-[#165144] dark:accent-[#41B784]');
    expect(html).toContain('focus-visible:ring-focus/40');
  });

  it('renders ForgotPasswordPage with clean email attributes and no leaked paths', () => {
    const html = renderToStaticMarkup(withLocale(React.createElement(ForgotPasswordPage)));

    expect(html).toContain('inputMode="email"');
    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('focus-visible:ring-focus/40');
    expect(html).not.toContain('web/.env.local');
  });

  it('renders ResetPasswordPage enforcing 10-char password minimum and full input/toggle accessibility', () => {
    const html = renderToStaticMarkup(withLocale(React.createElement(ResetPasswordPage)));

    expect(html).toContain('at least 10 characters');
    expect(html).not.toContain('at least 8 characters');
    expect(html).toContain('minLength="10"');
    expect(html).toContain('name="password"');
    expect(html).toContain('name="confirmPassword"');
    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('focus-visible:ring-focus/40');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('min-h-[44px] min-w-[44px]');
  });

  it('renders OnboardingPage with main landmark, skip link, ThemeToggle, sign-out, and organization autocomplete', () => {
    const html = renderToStaticMarkup(withLocale(React.createElement(OnboardingPage)));

    expect(html).toContain('href="#main"');
    expect(html).toContain('<main id="main" tabindex="-1"');
    expect(html).toContain('Switch to dark mode');
    expect(html).toContain('Sign out');
    expect(html).toContain('autoComplete="organization"');
    expect(html).toContain('focus-visible:ring-focus/40');
    expect(html).not.toContain('synthetic sample records');
  });

  it('renders SetupChecklist immediately without post-hydration CLS when not dismissed, and hides when dismissed', () => {
    const steps = [{ label: 'Upload your first LC', href: '/bonds', done: false }];
    const visibleHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(SetupChecklist, {
          steps,
          companyId: 'co-1',
          initialDismissed: false,
        })
      )
    );
    expect(visibleHtml).toContain('Set up your workspace');
    expect(visibleHtml).toContain('Upload your first LC');

    const hiddenHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(SetupChecklist, {
          steps,
          companyId: 'co-1',
          initialDismissed: true,
        })
      )
    );
    expect(hiddenHtml).toBe('');
  });

  it('renders StatCard with 2-line wrapping metric labels for 390px viewports', () => {
    const html = renderToStaticMarkup(
      React.createElement(StatCard, {
        label: 'LCs expiring ≤ 14 days',
        value: 2,
        icon: CalendarClock,
        href: '/bonds',
      })
    );
    expect(html).toContain('line-clamp-2');
    expect(html).toContain('tabular-nums');
  });

  it('renders WorkspaceShell with localized skip link, tabIndex=-1, non-breaking shortcut, aria-expanded, and dual-role admin mobile padding', () => {
    navMocks.pathname = '/admin';
    const dualRoleHtml = renderToStaticMarkup(
      <WorkspaceShell
        companyName="Apex Garments"
        plan="growth"
        role="owner"
        userEmail="admin@exportops.app"
        isPlatformAdmin={true}
        isPlatformAdminOnly={false}
        locale="bn"
      >
        <div>Admin content</div>
      </WorkspaceShell>
    );

    expect(dualRoleHtml).toContain('মূল কনটেন্টে যান');
    expect(dualRoleHtml).toContain('id="main" tabindex="-1"');
    expect(dualRoleHtml).toContain('pb-24 lg:pb-0');
    expect(dualRoleHtml).toContain('aria-expanded="false"');
    expect(dualRoleHtml).toContain('Ctrl\u00A0K');

    // Platform-admin-only hides mobile dock and does not add bottom dock padding on /admin
    const adminOnlyHtml = renderToStaticMarkup(
      <WorkspaceShell
        companyName="ExportOps Platform"
        plan="admin"
        role="owner"
        userEmail="admin@exportops.app"
        isPlatformAdmin={true}
        isPlatformAdminOnly={true}
        locale="en"
      >
        <div>Admin content</div>
      </WorkspaceShell>
    );
    expect(adminOnlyHtml).toContain('Skip to content');
    expect(adminOnlyHtml).not.toContain('pb-24 lg:pb-0');
  });
});
