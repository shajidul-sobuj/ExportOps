import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`admin pinned 224px side navigation meets structure, state, and WCAG AA rules · ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript((t) => localStorage.setItem("exportops-theme", t), theme);

    const res = await page.goto("/dev/ui/admin-nav", { waitUntil: "networkidle" });
    test.skip(res?.status() === 404, "Dev UI route is disabled in this server instance.");
    expect(res?.status()).toBe(200);

    // Pinned 224px wide left column with logo + "Admin"
    const aside = page.getByTestId("admin-side-nav");
    await expect(aside).toBeVisible();
    const asideBox = await aside.boundingBox();
    expect(asideBox).not.toBeNull();
    expect(Math.round(asideBox!.width)).toBe(224);
    const asidePos = await aside.evaluate((el) => getComputedStyle(el).position);
    expect(asidePos).toBe("sticky");
    await expect(aside).toContainText("Admin");

    // Nav named "Main menu" with two-level hierarchy: headings + items with icon & text
    const nav = page.getByRole("navigation", { name: "Main menu" });
    await expect(nav).toBeVisible();
    for (const heading of ["Inbox", "Customers", "Other"]) {
      await expect(nav.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    }

    // Inquiries shows accessible count "3 open", active background, bold font-weight, left line, and aria-current="page"
    const inquiriesBtn = nav.getByRole("button", { name: /Inquiries\s+3 open/ });
    await expect(inquiriesBtn).toBeVisible();
    await expect(inquiriesBtn).toHaveAttribute("aria-current", "page");
    await expect(inquiriesBtn.locator("svg")).toHaveCount(1);

    const activeStyles = await inquiriesBtn.evaluate((el) => {
      const style = getComputedStyle(el);
      const before = getComputedStyle(el, "::before");
      return {
        fontWeight: Number(style.fontWeight),
        bg: style.backgroundColor,
        leftLineWidth: before.width,
      };
    });
    expect(activeStyles.fontWeight).toBeGreaterThanOrEqual(700);
    expect(activeStyles.bg).not.toBe("rgba(0, 0, 0, 0)");
    expect(activeStyles.leftLineWidth).toBe("3px");

    // Switching to Bookings moves aria-current="page" and updates right-hand h1 heading
    const bookingsBtn = nav.getByRole("button", { name: "Bookings" });
    await expect(bookingsBtn).not.toHaveAttribute("aria-current", "page");
    await bookingsBtn.click();
    await expect(bookingsBtn).toHaveAttribute("aria-current", "page");
    await expect(inquiriesBtn).not.toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1, name: "Bookings" })).toBeVisible();

    // Zero serious/critical Axe WCAG AA issues
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious).toEqual([]);
  });
}
