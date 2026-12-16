import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Public landing page: renders in light and dark at desktop and phone widths, with no horizontal
 * overflow, no page errors, no serious axe issues, and every section heading visible without
 * scrolling animations having run (print, captures and scanners do not scroll).
 */
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

for (const theme of ["light", "dark"] as const) {
  for (const vp of VIEWPORTS) {
    test(`landing renders cleanly · ${theme} · ${vp.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript((t) => localStorage.setItem("exportops-theme", t), theme);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));

      const res = await page.goto("/", { waitUntil: "networkidle" });
      expect(res?.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("before the bank does");
      await expect(page.getByRole("img", { name: /Animated preview/ })).toBeVisible();
      await expect(page.getByRole("tablist", { name: "How ExportOps works" })).toBeVisible();

      // Section headings below the fold are fully opaque before any scrolling.
      const opacities = await page
        .locator("main h2")
        .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el.closest(".reveal-on-scroll") ?? el).opacity)));
      expect(opacities.length).toBeGreaterThan(5);
      expect(opacities.every((o) => o === 1)).toBe(true);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);

      await testInfo.attach(`landing-${theme}-${vp.name}`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: "image/png",
      });

      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("iframe")
        .exclude(".leaflet-container")
        .analyze();
      const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`),
      ).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test("workflow tabs respond to the keyboard", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const first = page.getByRole("tab", { name: /Upload/ });
  await first.click();
  await expect(first).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tab", { name: /Review/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toBeVisible();
});
