import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`admin pinned 224px side navigation + overview dashboard meets structure, layout, and WCAG AA rules · ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript((t) => localStorage.setItem("exportops-theme", t), theme);

    const res = await page.goto("/dev/ui/admin-nav", { waitUntil: "networkidle" });
    test.skip(res?.status() === 404, "Dev UI route is disabled in this server instance.");
    expect(res?.status()).toBe(200);

    // 1. Pinned 224px wide left column with logo + "Admin"
    const aside = page.getByTestId("admin-side-nav");
    await expect(aside).toBeVisible();
    const asideBox = await aside.boundingBox();
    expect(asideBox).not.toBeNull();
    expect(Math.round(asideBox!.width)).toBe(224);
    const asidePos = await aside.evaluate((el) => getComputedStyle(el).position);
    expect(asidePos).toBe("sticky");
    await expect(aside).toContainText("Admin");

    // 2. Nav named "Main menu" with two-level hierarchy: headings + items with icon & text
    const nav = page.getByRole("navigation", { name: "Main menu" });
    await expect(nav).toBeVisible();
    for (const heading of ["Inbox", "Customers", "Other"]) {
      await expect(nav.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    }

    // Active Dashboard item has background, bold text, 3px left bar, and aria-current="page"
    const dashboardBtn = nav.getByRole("button", { name: "Dashboard" });
    await expect(dashboardBtn).toHaveAttribute("aria-current", "page");
    await expect(dashboardBtn.locator("svg")).toHaveCount(1);

    const activeStyles = await dashboardBtn.evaluate((el) => {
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

    // Inquiries shows accessible count "3 open"
    const inquiriesBtn = nav.getByRole("button", { name: /Inquiries\s+3 open/ });
    await expect(inquiriesBtn).toBeVisible();
    await expect(inquiriesBtn.locator("svg")).toHaveCount(1);

    // 3. Overview dashboard content on the right: heading "Dashboard" + period "Nov 1 to Nov 13"
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByTestId("dashboard-period")).toHaveText("Nov 1 to Nov 13");

    // Four KPI cards in a single row at desktop 1440px, each with value, change text + arrow, and sparkline
    const kpiCards = page.locator("[data-kpi-card]");
    await expect(kpiCards).toHaveCount(4);
    const kpiBoxes = await Promise.all([0, 1, 2, 3].map((i) => kpiCards.nth(i).boundingBox()));
    for (const b of kpiBoxes) expect(b).not.toBeNull();
    expect(Math.abs(kpiBoxes[0]!.y - kpiBoxes[3]!.y)).toBeLessThanOrEqual(2);

    // Good change (green) and bad change (red) both render distinct colors + directional text + sparkline
    const goodChange = page.locator('[data-kpi-card="sales"] [data-kpi-change="good"]');
    const badChange = page.locator('[data-kpi-card="aov"] [data-kpi-change="bad"]');
    await expect(goodChange).toContainText("Up 12% from last month");
    await expect(badChange).toContainText("Down 3% from last month");
    const goodColor = await goodChange.evaluate((el) => getComputedStyle(el).color);
    const badColor = await badChange.evaluate((el) => getComputedStyle(el).color);
    expect(goodColor).not.toBe(badColor);
    await expect(page.locator('[data-kpi-card="sales"] svg polyline')).toHaveCount(1);

    // Full-width sales trend line chart
    const trendChart = page.locator('svg[role="img"]');
    await expect(trendChart).toBeVisible();
    await expect(trendChart.locator("polyline")).toHaveCount(1);

    // Bottom two columns: category horizontal bars on left, 5 recent orders + "View all orders" on right
    const categorySection = page.locator('section[aria-labelledby="overview-categories-heading"]');
    const recentSection = page.locator('section[aria-labelledby="overview-recent-heading"]');
    const catBox = await categorySection.boundingBox();
    const recBox = await recentSection.boundingBox();
    expect(catBox).not.toBeNull();
    expect(recBox).not.toBeNull();
    expect(catBox!.x).toBeLessThan(recBox!.x);
    expect(Math.abs(catBox!.y - recBox!.y)).toBeLessThanOrEqual(2);

    await expect(page.getByTestId("category-bars-list").locator("li")).toHaveCount(4);
    await expect(page.getByTestId("recent-orders-table").locator("tbody tr")).toHaveCount(5);
    const viewAllBtn = page.getByRole("button", { name: "View all orders" });
    await expect(viewAllBtn).toBeVisible();

    // Zero serious/critical Axe WCAG AA violations across the whole admin overview screen
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious).toEqual([]);

    // Clicking "View all orders" switches to Bookings and updates aria-current="page"
    await viewAllBtn.click();
    await expect(nav.getByRole("button", { name: "Bookings" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1, name: "Bookings" })).toBeVisible();

    // 4. Inquiries list: grouped row-end actions, aria-describedby, Esc focus return, and Delete confirmation
    await inquiriesBtn.click();
    await expect(page.getByRole("heading", { level: 1, name: "Inquiries" })).toBeVisible();
    await expect(page.getByTestId("inquiries-count")).toContainText("5");

    const table = page.getByTestId("inquiries-table");
    const headers = await table.locator("thead th").allTextContents();
    expect(headers.map((h) => h.trim())).toEqual(["Received date", "Name", "Details", "Status", "Actions"]);

    // Every single row has the exact same 3 buttons in the exact same order (Edit, Reply, …)
    const rowCount = await table.locator("tbody tr").count();
    expect(rowCount).toBe(5);
    for (let i = 0; i < rowCount; i++) {
      const actionButtons = table.locator("tbody tr").nth(i).locator("[data-row-actions] button");
      await expect(actionButtons).toHaveCount(3);
      await expect(actionButtons.nth(0)).toHaveText("Edit");
      await expect(actionButtons.nth(1)).toHaveText("Reply");
      await expect(actionButtons.nth(2)).toHaveAttribute("aria-label", /^Other actions for /);
    }

    // Emma Carter row: Edit & Reply linked to row name via aria-describedby, menu trigger named "Other actions for Emma Carter"
    const emmaRow = table.locator('tbody tr[data-inquiry-row="inq-1"]');
    await expect(emmaRow.getByRole("button", { name: "Edit" })).toHaveAttribute("aria-describedby", "inquiry-name-inq-1");
    await expect(emmaRow.getByRole("button", { name: "Reply" })).toHaveAttribute("aria-describedby", "inquiry-name-inq-1");

    const emmaMenuBtn = emmaRow.getByRole("button", { name: "Other actions for Emma Carter" });
    await emmaMenuBtn.click();

    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const menuItems = menu.getByRole("menuitem");
    await expect(menuItems).toHaveCount(3);
    await expect(menuItems.nth(0)).toHaveText("Duplicate");
    await expect(menuItems.nth(1)).toHaveText("Change owner");
    await expect(menu.getByRole("separator")).toBeVisible();
    await expect(menuItems.nth(2)).toHaveText("Delete…");

    // Pressing Escape closes the menu and returns focus to "Other actions for Emma Carter"
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(emmaMenuBtn).toBeFocused();

    // Axe WCAG AA check on the Inquiries screen
    const inqAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(inqAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Delete… opens confirmation dialog "Delete the inquiry from Emma Carter?" before deleting
    await emmaMenuBtn.click();
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    const confirmDialog = page.getByRole("dialog");
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog).toContainText("Delete the inquiry from Emma Carter?");

    await confirmDialog.getByRole("button", { name: "Delete" }).click();
    await expect(confirmDialog).toHaveCount(0);
    await expect(table.locator('tbody tr[data-inquiry-row="inq-1"]')).toHaveCount(0);
    await expect(page.getByTestId("inquiries-count")).toContainText("4");
    await expect(nav.getByRole("button", { name: /Inquiries\s+2 open/ })).toBeVisible();
  });
}
