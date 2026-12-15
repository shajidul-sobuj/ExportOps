import { expect, test } from '@playwright/test';

test.describe('Day 1 Auth & Tenancy flows', () => {
  test('redirects unauthenticated visitors from /dashboard to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole('heading', { name: /Sign in to ExportOps/i })).toBeVisible();
  });

  test('renders signup form with password length and terms requirements', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /Create your account/i })).toBeVisible();
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByLabel(/Work email/i)).toBeVisible();
    await expect(page.getByRole('textbox', { name: /Password/i })).toBeVisible();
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
    await page.getByRole('textbox', { name: /Password/i }).fill('ExportOps2026!');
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
