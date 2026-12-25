import { expect, test } from '@playwright/test';

/**
 * The 2-minute showcase demo, run end to end in demo mode so
 * the live pitch cannot silently break: LC balance → shipment findings with side-by-side values →
 * drafted notice → review studio → resolve findings → Bank Submission Pack.
 */

const SHIPMENT = '/shipments/00000000-0000-4000-8000-000000000302';
const LC = '/bonds/lc/00000000-0000-4000-8000-000000000201';
const PL2_REVIEW = '/documents/00000000-0000-4000-8000-000000000505/review';

test.describe.configure({ mode: 'serial' });

test('pitch path: LC → findings → notice → review → resolve → bank pack', async ({ page, context }) => {
  test.setTimeout(180_000);
  const login = await page.request.post('/api/auth/demo', {
    data: { email: 'demo@exportops.app', password: 'ExportOps2026!' },
  });
  test.skip(!login.ok(), 'Demo mode is off (live Supabase configured).');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  await test.step('dashboard shows the at-risk shipment and the review queue', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('SAMPLE-SHIP-002').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /Waiting for your review/i })).toBeVisible();
  });

  await test.step('LC shows amount, tolerance, balance, and Amendments timeline', async () => {
    await page.goto(LC);
    await expect(page.getByRole('heading', { name: /LC-2026-0457/ })).toBeVisible();
    await expect(page.getByText(/USD 120,000\.00/).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Amendments$/ }).first()).toBeVisible();
    await expect(page.getByText(/Amendment #1/).first()).toBeVisible();
    await expect(page.getByText(/USD 110,000\.00/).first()).toBeVisible();
  });

  await test.step('rule engine findings show side-by-side values', async () => {
    await page.goto(`${SHIPMENT}?tab=discrepancies`);
    await expect(page.getByText('Invoice quantity differs from Packing List').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('6000 PCS').first()).toBeVisible();
    await expect(page.getByText('5940 PCS').first()).toBeVisible();
  });

  await test.step('one-click discrepancy notice draft', async () => {
    await page.getByRole('button', { name: /Draft notice/i }).click();
    const dialog = page.getByRole('dialog', { name: /Draft a discrepancy notice/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Email draft' })).toHaveValue(/SAMPLE-SHIP-002/);
    await dialog.getByRole('radio', { name: /WhatsApp/i }).or(dialog.getByRole('button', { name: /WhatsApp message/i })).first().click();
    await expect(dialog.getByRole('textbox', { name: 'WhatsApp draft' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  await test.step('review studio shows the scan beside the fields', async () => {
    await page.goto(PL2_REVIEW);
    await expect(page.getByText(/filled/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: /Confirm/i }).first()).toBeVisible();
  });

  await test.step('resolving the errors clears the shipment', async () => {
    await page.goto(`${SHIPMENT}?tab=discrepancies`);
    for (const title of ['Invoice quantity differs from Packing List', 'Cumulative LC utilization exceeds limit (+5% tolerance)']) {
      const card = page.locator('article, li, div').filter({ has: page.getByText(title, { exact: true }) }).last();
      await card.getByRole('button', { name: /Mark resolved/i }).click();
      await card.getByRole('textbox').fill('Corrected document reissued');
      await card.getByRole('button', { name: /Mark resolved/i }).click();
      await expect(page.getByText(title, { exact: true })).toBeHidden({ timeout: 15_000 });
    }
    await page.reload();
    await expect(page.getByText('Invoice quantity differs from Packing List')).toBeHidden();
    await expect(page.getByRole('button', { name: /Fix \d+ error/i })).toHaveCount(0);
  });

  await test.step('bank submission pack is ready to print', async () => {
    await page.goto(SHIPMENT);
    await page.getByRole('link', { name: /Bank Pack \(PDF\)/i }).click();
    await expect(page).toHaveURL(/\/report$/);
    await expect(page.getByText(/Pre-Shipment Compliance & Bank Submission Pack/i)).toBeVisible();
    await expect(page.getByText(/R01–R28/).first()).toBeVisible();
  });
});
