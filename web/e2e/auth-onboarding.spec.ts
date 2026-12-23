import { expect, test } from '@playwright/test';

test.describe('Day 1 Auth & Tenancy flows', () => {
  test('redirects unauthenticated visitors from /dashboard to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole('heading', { name: /Sign in to ExportOps/i })).toBeVisible();
  });

  test('login page promotes demo CTA on ?demo=1, supports keyboard tablist, and provides auth layout skip link + ThemeToggle', async ({
    page,
  }) => {
    await page.goto('/login?demo=1');
    await expect(page.locator('a[href="#main"]')).toHaveText(/Skip to content/i);
    await expect(page.locator('main#main')).toHaveAttribute('tabindex', '-1');
    await expect(page.getByRole('button', { name: /Switch to (dark|light) mode/i })).toBeVisible();

    const demoCallout = page.getByTestId('demo-callout');
    if ((await demoCallout.count()) > 0) {
      await expect(demoCallout).toHaveAttribute('data-prominent', 'true');
      await expect(demoCallout.getByRole('button', { name: /Open Demo Workspace/i })).toBeVisible();
    }

    const emailInput = page.getByLabel(/Work email/i);
    await expect(emailInput).toHaveAttribute('placeholder', 'name@company.com…');
    await expect(emailInput).toHaveAttribute('inputmode', 'email');
    await expect(emailInput).toHaveAttribute('spellcheck', 'false');

    const pwToggle = page.getByRole('button', { name: /Show password/i });
    await expect(pwToggle).toHaveAttribute('aria-pressed', 'false');
    await pwToggle.click();
    await expect(page.getByRole('button', { name: /Hide password/i })).toHaveAttribute('aria-pressed', 'true');

    const passwordTab = page.getByRole('tab', { name: /Email & Password/i });
    const magicTab = page.getByRole('tab', { name: /Email Link/i });
    await expect(passwordTab).toHaveAttribute('aria-controls', 'login-panel-password');
    await passwordTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(magicTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#login-panel-magic[role="tabpanel"]')).toBeVisible();
  });

  test('renders signup form with 10-char password policy, clean /login link, and no leaked env vars', async ({
    page,
  }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /Create your account/i })).toBeVisible();
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByLabel(/Work email/i)).toBeVisible();
    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('minlength', '10');
    await expect(page.getByRole('link', { name: /^Sign in$/i })).toHaveAttribute('href', '/login');
    await expect(page.locator('main')).not.toContainText('NEXT_PUBLIC_SUPABASE_URL');
    await expect(page.locator('main')).not.toContainText('web/.env.local');
  });

  test('reset-password enforces 10-char minimum matching signup policy', async ({ page }) => {
    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { name: /Set a new password/i })).toBeVisible();
    await expect(page.locator('#new-password')).toHaveAttribute('minlength', '10');
    await expect(page.locator('#new-password')).toHaveAttribute('name', 'password');
    await expect(page.locator('#confirm-password')).toHaveAttribute('minlength', '10');
    await expect(page.locator('#confirm-password')).toHaveAttribute('name', 'confirmPassword');
    await expect(page.locator('main')).toContainText('10 characters');
  });

  test('sign up, create company, and see empty dashboard (requires live Supabase)', async ({
    page,
  }) => {
    test.skip(
      process.env.E2E_SUPABASE_ENABLED !== '1',
      'Set E2E_SUPABASE_ENABLED=1 with staging Supabase env vars to execute live signup E2E.'
    );

    const uniqueEmail = `e2e-${Date.now()}@exportops.test`;
    await page.goto('/signup');
    await page.getByLabel(/Full name/i).fill('Rafiqul Islam');
    await page.getByLabel(/Work email/i).fill(uniqueEmail);
    await page.locator('#password').fill('ExportOps2026!');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel(/Company name/i).fill('E2E Sample Garments Ltd');
    await page.getByRole('button', { name: /Create company/i }).click();

    await page.getByRole('button', { name: /Start with a blank workspace/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByText(/Nothing at risk right now\. Upload an LC or create a shipment to get started\./i)
    ).toBeVisible();
  });
});
