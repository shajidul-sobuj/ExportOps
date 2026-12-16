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

test("reduced motion hydrates cleanly and keeps the dark theme", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("exportops-theme", "dark"));
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /hydrat|#418|#423/i.test(m.text())) errors.push(m.text());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors).toEqual([]);
  await context.close();
});

test("mobile menu exposes its state and closes on Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#public-mobile-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#public-mobile-menu")).toHaveCount(0);
});

test("video hero supports pause/play toggle, intro dialog with captions & focus return, and next-section peek", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  // Background video is decorative, silent, looping, poster-backed, and has no native controls
  const bgVideo = page.locator("section[aria-label='ExportOps introduction'] video");
  await expect(bgVideo).toHaveAttribute("aria-hidden", "true");
  await expect(bgVideo).toHaveAttribute("poster", "/images/hero-poster.jpg");
  await expect(bgVideo).not.toHaveAttribute("controls", /.*/);

  // Next section heading peeks into the initial 1440x900 desktop viewport
  const nextHeading = page.getByRole("heading", { level: 2, name: /Watch 28 deterministic rules/ });
  const box = await nextHeading.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeLessThan(900);

  // Lower-left pause/play control switches accessible name (WCAG 2.2.2 + 2.5.3)
  const toggleBtn = page.getByRole("button", { name: /(Pause|Play) the background video/i });
  await expect(toggleBtn).toBeVisible();
  const initialLabel = await toggleBtn.getAttribute("aria-label");
  await toggleBtn.click();
  const nextLabel = await toggleBtn.getAttribute("aria-label");
  expect(nextLabel).not.toBe(initialLabel);

  // Separate intro video dialog opens with controls + captions, pauses bg video, and restores focus on Escape
  const introBtn = page.getByRole("button", { name: /Watch the intro video \(with sound/ });
  await introBtn.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const dialogVideo = dialog.locator("video");
  await expect(dialogVideo).toHaveAttribute("controls", "");
  await expect(dialog.locator("track[kind='captions']")).toHaveAttribute("src", "/videos/exportops-intro.vtt");

  const bgPausedWhileOpen = await bgVideo.evaluate((el) => (el as HTMLVideoElement).paused);
  expect(bgPausedWhileOpen).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(introBtn).toBeFocused();
});

test("video hero shows static still image under prefers-reduced-motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.locator("section[aria-label='ExportOps introduction'] video")).toHaveCount(0);
  await expect(page.locator("section[aria-label='ExportOps introduction'] img[src='/images/hero-poster.jpg']")).toBeVisible();
  await context.close();
});
