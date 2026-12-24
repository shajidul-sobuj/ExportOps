import { expect, test } from '@playwright/test';

const SHIPMENT = '/shipments/00000000-0000-4000-8000-000000000301';

/** Order -> issued invoice and packing list -> LC gates -> payment tracker, in demo mode. */
test('order to payment', async ({ page }) => {
  const login = await page.request.post('/api/auth/demo', {
    data: { email: 'demo@exportops.app', password: 'ExportOps2026!' },
  });
  test.skip(!login.ok(), 'Demo mode is off (live Supabase configured).');

  await test.step('type an order once', async () => {
    await page.goto('/orders/new');
    await page.getByLabel('PO number').fill('PO-E2E');
    await page.getByLabel('Shipment', { exact: true }).selectOption({ label: 'SAMPLE-SHIP-001' });
    await expect(page.getByRole('textbox', { name: /^Buyer\b(?! address)/ })).toHaveValue('Northwind Retail GmbH');
    await page.getByLabel(/Goods description/).fill('Knit tops');
    for (const [label, value] of [['Style 1', 'ST-1'], ['Quantity 1', '100'], ['Unit price 1', '2.5'], ['Pcs / carton 1', '50'], ['Net kg / carton 1', '9'], ['Gross kg / carton 1', '10']]) {
      await page.getByLabel(label, { exact: true }).fill(value);
    }
    await expect(page.getByText('100 pcs in 2 cartons, USD 250.00')).toBeVisible();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  });

  await test.step('issue both documents', async () => {
    await page.getByRole('button', { name: 'Issue documents' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/Invoice number/).fill('INV-E2E');
    await dialog.getByRole('button', { name: 'Issue documents' }).click();
    await expect(page.getByText('Version 1').first()).toBeVisible();
    await page.getByRole('link', { name: 'Open' }).first().click();
    await expect(page.getByRole('heading', { name: /Commercial Invoice|Packing List/ })).toBeVisible();
  });

  await test.step('ship gate passes, bank gate waits for the B/L', async () => {
    await page.goto(SHIPMENT);
    await expect(page.getByRole('region', { name: 'Ready to ship' }).getByText('Passed our checks')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Ready for the bank' }).getByText('Missing: Bill of Lading')).toBeVisible();
  });

  await test.step('track it to part paid', async () => {
    await page.goto('/payments');
    await page.getByRole('button', { name: 'Track a shipment' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Shipment/).selectOption({ label: 'SAMPLE-SHIP-001' });
    await dialog.getByLabel(/Reason for tracking/).fill('Sent on collection');
    await dialog.getByRole('button', { name: 'Start tracking' }).click();
    await page.getByRole('button', { name: 'Mark sent' }).click();
    await dialog.getByLabel(/Bank reference/).fill('BR-1');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: 'Mark accepted' }).click();
    await dialog.getByLabel(/Payment due/).fill('2099-01-31');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: 'Record payment' }).click();
    await dialog.getByLabel(/Amount received/).fill('100');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Part paid')).toBeVisible();
    await expect(page.getByText('USD 150.00').first()).toBeVisible();
  });
});
