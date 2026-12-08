import { expect, test } from '@playwright/test';

test.describe('Business-ready end-to-end flows (Demo Sandbox)', () => {
  test('demo login reaches Control Tower, navigates Shipments, Bank Pack PDF, BondIQ, and Settings billing', async ({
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
    await expect(page.getByText(/SAMPLE-SHIP-002/i)).toBeVisible();
    await page.getByRole('link', { name: /SAMPLE-SHIP-002/i }).first().click();
    await expect(page.getByRole('link', { name: /Bank Pack \(PDF\)/i })).toBeVisible();
    await page.getByRole('link', { name: /Bank Pack \(PDF\)/i }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByText(/Pre-Shipment Compliance & Bank Submission Pack/i)).toBeVisible();

    // Documents Hub
    await page.goto('/documents');
    await expect(page.getByText(/INV-2026-045\.pdf/i)).toBeVisible();

    // BondIQ
    await page.goto('/bonds');
    await expect(page.getByText(/LC-2026-0457/i)).toBeVisible();

    // Settings: Alert channels, Proforma Invoice, Delete company guard
    await page.goto('/settings');
    await expect(page.getByText(/WhatsApp Business Alerts/i)).toBeVisible();
    await expect(page.getByText(/EO-INV-202612-DEMO01/i)).toBeVisible();
    await expect(page.getByText(/Delete all company data/i)).toBeVisible();
  });
});
