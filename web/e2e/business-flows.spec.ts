import { expect, test } from '@playwright/test';

test.describe('Business-ready end-to-end flows (Demo Sandbox)', () => {
  test('demo login reaches the dashboard, navigates Shipments, Bank Pack PDF, BondIQ, and Settings billing', async ({
    page,
  }) => {
    await page.goto('/login');
    const demoButton = page.getByRole('button', { name: /Sign in with Demo Account/i });
    const hasDemo = await demoButton.isVisible().catch(() => false);
    test.skip(!hasDemo, 'Demo login disabled in live Supabase production mode.');

    await demoButton.click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Sample Garments Ltd/i).first()).toBeVisible();

    // Shipments + Bank Pack Report
    await page.goto('/shipments');
    await expect(page.getByText(/SAMPLE-SHIP-002/i).first()).toBeVisible();
    await page.getByRole('link', { name: /SAMPLE-SHIP-002/i }).first().click();
    await expect(page.getByRole('link', { name: /Bank Pack \(PDF\)/i })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('link', { name: /Bank Pack \(PDF\)/i }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByText(/Pre-Shipment Compliance & Bank Submission Pack/i)).toBeVisible();

    // Documents Hub
    await page.goto('/documents');
    await expect(page.getByText(/INV-2026-045\.pdf/i).first()).toBeVisible();

    // BondIQ
    await page.goto('/bonds');
    await expect(page.getByText(/LC-2026-0457/i).first()).toBeVisible();

    // Settings: Alert channels, Proforma Invoice, Delete company guard
    await page.goto('/settings');
    await expect(page.getByText(/WhatsApp alerts/i).first()).toBeVisible();
    await expect(page.getByText(/EO-INV-202612-DEMO01/i).first()).toBeVisible();
    await expect(page.getByText(/Delete all company data/i).first()).toBeVisible();

    // Settings -> Audit log (tenant-facing activity trail)
    await page.getByRole('link', { name: /^Audit log$/i }).click();
    await expect(page).toHaveURL(/\/settings\/audit-log$/);
    await expect(page.getByRole('heading', { name: /^Audit log$/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Export CSV/i })).toBeVisible();
    await expect(page.getByText(/Document confirmed/i).first()).toBeVisible();
  });
});
