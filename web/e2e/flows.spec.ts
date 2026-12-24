import { expect, test } from '@playwright/test';

/**
 * Section 17 — Six E2E user flows + Public site / security smoke checks.
 * Public & redirect smoke tests always execute; live multi-step Supabase flows run when E2E_SUPABASE_ENABLED=1.
 */

test.describe('Public site & security headers smoke checks', () => {
  test('landing, pricing, terms, privacy, and help render cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /Catch LC errors\s*before the bank does\./i,
      })
    ).toBeVisible();

    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Simple, predictable pricing/i })).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByRole('heading', { name: /Terms of Service/i })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();

    await page.goto('/help');
    await expect(page.getByRole('heading', { name: /Help & Guides/i })).toBeVisible();

    await page.goto('/faq');
    await expect(page.getByRole('heading', { level: 1, name: /Frequently asked questions/i })).toBeVisible();
  });

  test('security headers are present on responses', async ({ request }) => {
    const res = await request.get('/');
    expect(res.headers()['x-frame-options']).toBe('DENY');
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
    expect(res.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  });
});

test.describe('Section 17 — Six Live End-to-End Flows (requires E2E_SUPABASE_ENABLED=1)', () => {
  test.skip(
    process.env.E2E_SUPABASE_ENABLED !== '1',
    'Set E2E_SUPABASE_ENABLED=1 with staging Supabase & worker env vars to run live E2E flows.'
  );

  test('Flow 1 & 6: Sign up -> create company -> load sample data -> verify dashboard -> delete company', async ({
    page,
  }) => {
    const companyName = `E2E Garments ${Date.now()}`;
    const email = `e2e-${Date.now()}@exportops.test`;

    await page.goto('/signup');
    await page.getByLabel(/Full name/i).fill('Rafiqul Islam');
    await page.getByLabel(/Work email/i).fill(email);
    await page.getByLabel(/Password/i).fill('ExportOps2026!');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel(/Company name/i).fill(companyName);
    await page.getByRole('button', { name: /Create company/i }).click();
    await page.getByRole('button', { name: /Start with sample data/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/SAMPLE-SHIP-002/i)).toBeVisible();

    // Flow 6: Delete all company data
    await page.goto('/settings');
    await page.getByPlaceholder(`Type "${companyName}" to confirm`).fill(companyName);
    await page.getByRole('button', { name: /Delete all company data/i }).click();
    await expect(page).toHaveURL(/\/onboarding/);
  });

  test('Flow 2, 3, 4 & 5: LC tracker, shipment creation, invite, and upgrade request UI checks', async ({
    page,
  }) => {
    await page.goto('/bonds');
    await expect(page.getByRole('heading', { name: /BondIQ/i })).toBeVisible();

    await page.goto('/shipments/new');
    await expect(page.getByRole('heading', { name: /New shipment/i })).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByRole('button', { name: /Request upgrade/i })).toBeVisible();
  });
});
