import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('City waste disposal chat launch button & dialog', () => {
  test('renders 64px launcher at 24px offset, speech bubble with >=44px close X, 360px dialog, Esc focus return, non-overlap, and zero Axe issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/dev/ui/waste-chat', { waitUntil: 'networkidle' });
    test.skip(res?.status() === 404, 'Dev UI route is disabled in this server instance.');

    // Round launch button: 64px diameter, 24px from right and bottom edges, proper ARIA
    const launcher = page.getByTestId('chat-launch-button');
    await expect(launcher).toBeVisible();
    await expect(launcher).toHaveAttribute('aria-label', 'Ask a question in chat');
    await expect(launcher).toHaveAttribute('aria-expanded', 'false');
    await expect(launcher).toHaveAttribute('aria-controls', 'waste-chat-dialog');

    const launchBox = (await launcher.boundingBox())!;
    expect(Math.round(launchBox.width)).toBe(64);
    expect(Math.round(launchBox.height)).toBe(64);
    expect(Math.round(1440 - (launchBox.x + launchBox.width))).toBe(24);
    expect(Math.round(900 - (launchBox.y + launchBox.height))).toBe(24);

    // Speech bubble above the button with exact text and >= 44px close X
    const bubble = page.getByTestId('chat-speech-bubble');
    await expect(bubble).toBeVisible();
    await expect(bubble).toContainText('Ask us about trash pickup here');
    const bubbleBox = (await bubble.boundingBox())!;
    expect(bubbleBox.y + bubbleBox.height).toBeLessThanOrEqual(launchBox.y);

    const dismissBubbleBtn = bubble.getByRole('button', { name: 'Dismiss chat prompt' });
    const dismissBox = (await dismissBubbleBtn.boundingBox())!;
    expect(dismissBox.width).toBeGreaterThanOrEqual(44);
    expect(dismissBox.height).toBeGreaterThanOrEqual(44);

    // Clicking launcher opens the 360px role="dialog" window at bottom right
    await launcher.click();
    await expect(launcher).toHaveAttribute('aria-expanded', 'true');

    const dialog = page.getByRole('dialog', { name: 'Trash Pickup Chat' });
    await expect(dialog).toBeVisible();
    const dialogBox = (await dialog.boundingBox())!;
    expect(Math.round(dialogBox.width)).toBe(360);
    expect(Math.round(1440 - (dialogBox.x + dialogBox.width))).toBe(24);

    // Verify open 360px dialog does NOT cover the host page body article
    const articleBox = (await page.locator('main article').boundingBox())!;
    expect(articleBox.x + articleBox.width).toBeLessThanOrEqual(dialogBox.x);

    // Required notice: automatic, can be wrong, no personal info, how to reach staff
    await expect(dialog).toContainText(/automatic/i);
    await expect(dialog).toContainText(/can be wrong/i);
    await expect(dialog).toContainText(/personal information/i);
    await expect(dialog).toContainText(/staff member/i);

    // Conversation area has aria-live and updates when a suggested question or input is sent
    const log = dialog.locator('[role="log"][aria-live="polite"]');
    await expect(log).toBeVisible();
    await dialog.getByRole('button', { name: 'When is weekly trash pickup?' }).click();
    await expect(log).toContainText('07:00');

    const input = dialog.getByLabel('Ask a question about trash pickup');
    await input.fill('Where do batteries go?');
    await dialog.getByRole('button', { name: 'Send message' }).click();
    await expect(log).toContainText('Drop-off Depot');

    // Close button pressable area >= 44px
    const closeBtn = dialog.getByRole('button', { name: 'Close chat' });
    const closeBox = (await closeBtn.boundingBox())!;
    expect(closeBox.width).toBeGreaterThanOrEqual(44);
    expect(closeBox.height).toBeGreaterThanOrEqual(44);

    // Zero serious/critical Axe violations with dialog open (light mode)
    const axeLight = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axeLight.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

    // Pressing Escape closes the dialog and returns focus to the launch button
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(launcher).toHaveAttribute('aria-expanded', 'false');
    await expect(launcher).toBeFocused();

    // Dismissing speech bubble hides it cleanly
    await dismissBubbleBtn.click();
    await expect(bubble).toHaveCount(0);
  });
});
