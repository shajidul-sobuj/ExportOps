import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Public landing page: permanent dark stage at desktop (1440) and phone (390) widths under both
 * stored theme preferences, with no horizontal overflow, no page errors, no serious axe issues,
 * and every section visible without scrolling animations having run.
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
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));

      const res = await page.goto("/", { waitUntil: "networkidle" });
      expect(res?.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("before the bank does");

      // Theme toggle is hidden on landing header only
      await expect(page.locator("header").getByRole("button", { name: /theme/i })).toHaveCount(0);

      // Interactive demo card (#demo) is visible near the top of the page
      const demoBox = await page.locator("#demo").boundingBox();
      expect(demoBox).not.toBeNull();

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

test("landing renders hero, interactive Before/After demo, intro film, 3 steps, Bangla showcase, and USD/BDT pricing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { level: 1 })).toContainText("before the bank does");
  await expect(page.locator('a[href="#main"]')).toHaveText("Skip to main content");
  await expect(page.locator("main#main")).toHaveCount(1);

  // Interactive demo card toggles cleanly between Before fix (R13 + R03) and After fix (All 28 rules pass)
  const demo = page.locator("#demo");
  await expect(demo).toContainText("2 issues found");
  await expect(demo).toContainText("R13");
  await expect(demo).toContainText("R03");
  await expect(demo).toContainText("5,940 PCS");

  await demo.getByRole("button", { name: "After fix" }).click();
  await expect(demo).toContainText("Bank-ready");
  await expect(demo).toContainText("All 28 rules pass. Bank pack ready to download.");
  await expect(demo).not.toContainText("5,940 PCS");

  await demo.getByRole("button", { name: "Before fix" }).click();
  await expect(demo).toContainText("2 issues found");

  // Intro film player inside #film
  const video = page.locator('#film video[src="/videos/exportops-intro.mp4"]');
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute("poster", "/images/hero-poster.jpg");
  await expect(video.locator('track')).toHaveCount(0); // music-only film: no captions track
  await expect(page.getByRole("button", { name: /Play overview video|Pause overview video/ })).toBeVisible();
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);

  // Pricing USD <-> BDT toggle matches single-source plan-prices.ts values
  const pricing = page.locator("#pricing");
  await expect(pricing).toContainText("$49");
  await expect(pricing).toContainText("$129");
  await pricing.getByRole("button", { name: "৳ BDT" }).click();
  await expect(pricing).toContainText("৳6,000");
  await expect(pricing).toContainText("৳15,500");

  // Key anchored sections exist
  for (const id of ["top", "demo", "film", "how", "bangla", "pricing", "faq"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }

  // FAQ preview shows first 5 questions and links to /faq
  const faq = page.locator("#faq");
  await expect(faq.locator('button[aria-controls^="faq-panel-"]')).toHaveCount(5);
  await expect(faq.getByRole("link", { name: /See all questions/i })).toHaveAttribute("href", "/faq");
});

test("Open live demo starts demo in one click and routes to /dashboard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/auth/demo", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, user: { email: "demo@exportops.app" } }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/", { waitUntil: "networkidle" });
  const demoBtn = page.getByRole("button", { name: "Open live demo" }).first();
  await expect(demoBtn).toBeVisible();

  const [demoReq] = await Promise.all([
    page.waitForRequest((req) => req.url().includes("/api/auth/demo") && req.method() === "POST"),
    demoBtn.click(),
  ]);
  expect(demoReq.postDataJSON()).toMatchObject({ email: "demo@exportops.app" });
  await expect(page).toHaveURL(/\/dashboard|\/login\?next=%2Fdashboard/);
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

test("footer email sign-up enforces blur/submit validation, un-ticked consent, Sending state, failure retry, and double opt-in focus management", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const footer = page.locator("footer");
  await expect(footer).toBeVisible();

  // Footer nav contains Unsubscribe and Privacy Policy, and bottom row has copyright
  await expect(footer.getByRole("link", { name: "Unsubscribe" })).toHaveAttribute("href", "/newsletter/unsubscribe");
  await expect(footer.getByRole("link", { name: "Privacy Policy" }).first()).toHaveAttribute("href", "/privacy");
  await expect(footer).toContainText("© 2026");

  // External label associated with email input (type=email, autocomplete=email, example placeholder)
  const emailInput = footer.getByLabel("Email", { exact: true });
  await expect(emailInput).toHaveAttribute("type", "email");
  await expect(emailInput).toHaveAttribute("autocomplete", "email");
  await expect(emailInput).toHaveAttribute("placeholder", "name@example.com");

  // Consent checkbox is NOT pre-ticked
  const consentBox = footer.getByRole("checkbox");
  await expect(consentBox).not.toBeChecked();

  // Typing invalid text does NOT show an error immediately while typing
  await emailInput.fill("invalid");
  await expect(footer.locator("#footer-newsletter-email-error")).toHaveCount(0);

  // Error appears on blur, keeps input value, and is associated via aria-describedby + aria-invalid
  await emailInput.blur();
  const errorEl = footer.locator("#footer-newsletter-email-error");
  await expect(errorEl).toBeVisible();
  await expect(errorEl).toContainText("Enter an email address (e.g. name@example.com)");
  await expect(emailInput).toHaveValue("invalid");
  await expect(emailInput).toHaveAttribute("aria-invalid", "true");

  // Typing a valid email clears the error immediately
  await emailInput.fill("commercial@dhakarmg.com");
  await expect(errorEl).toHaveCount(0);
  await expect(emailInput).toHaveAttribute("aria-invalid", "false");

  // Tick consent
  await consentBox.check();
  await expect(consentBox).toBeChecked();

  // Simulate failure: input is kept and user is told they can send again
  await page.route("**/api/newsletter/subscribe", async (route) => {
    await route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ error: "send_failed", message: "We could not send the confirmation email right now. Please try sending again." }),
    });
  });

  const submitBtn = footer.getByRole("button", { name: "Subscribe" });
  await submitBtn.click();
  await expect(footer.locator("#footer-newsletter-submit-error")).toBeVisible();
  await expect(emailInput).toHaveValue("commercial@dhakarmg.com");

  // Simulate delayed success: shows "Sending…" disabled, then switches to pending state and moves focus to heading
  await page.unroute("**/api/newsletter/subscribe");
  await page.route("**/api/newsletter/subscribe", async (route) => {
    await new Promise((r) => setTimeout(r, 200));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, status: "pending_confirmation", email: "commercial@dhakarmg.com" }),
    });
  });

  const clickPromise = submitBtn.click();
  await expect(footer.getByRole("button", { name: "Sending…" })).toBeDisabled();
  await clickPromise;

  const pendingHeading = footer.getByRole("heading", { level: 2, name: "We have sent a confirmation email" });
  await expect(pendingHeading).toBeVisible();
  await expect(pendingHeading).toBeFocused();
  await expect(footer.getByTestId("footer-newsletter-pending")).toContainText("Your sign-up is not complete yet");
  await expect(footer.getByTestId("footer-newsletter-pending")).toContainText("spam or junk folder");

  // "Correct email address" returns to form with value preserved and focus moved back to input
  await footer.getByRole("button", { name: "Correct email address" }).click();
  const returnedInput = footer.getByLabel("Email", { exact: true });
  await expect(returnedInput).toHaveValue("commercial@dhakarmg.com");
  await expect(returnedInput).toBeFocused();
});

test("404 page returns HTTP 404, keeps site header/footer without breadcrumbs, passes Axe, and searches site", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const res = await page.goto("/missing-exportops-page-check", { waitUntil: "networkidle" });

  // True HTTP 404 (no soft-404 redirect or 200)
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found | ExportOps");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);

  // Site header and footer present, zero breadcrumbs
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.locator('nav[aria-label*="breadcrumb" i]')).toHaveCount(0);

  // Single h1 with calm heading and exact non-blaming explanation
  const h1s = page.locator("h1");
  await expect(h1s).toHaveCount(1);
  await expect(h1s.first()).toHaveText("Page not found");
  await expect(page.locator("main")).toContainText(
    "The page you are looking for may have been moved or deleted. If you typed the URL, please check it for typos.",
  );

  // Search form with role="search", visible label, and >= 44px controls
  const searchForm = page.locator('main form[role="search"]');
  await expect(searchForm).toBeVisible();
  const searchInput = searchForm.getByLabel("Search this site");
  const searchButton = searchForm.getByRole("button", { name: "Search" });
  const homeLink = page.locator("main").getByRole("link", { name: "Go to the home page" });
  const sitemapLink = page.locator("main").getByRole("link", { name: "Sitemap" });

  await expect(homeLink).toHaveAttribute("href", "/");
  await expect(sitemapLink).toHaveAttribute("href", "/site-map");

  for (const el of [searchInput, searchButton, homeLink, sitemapLink]) {
    const box = await el.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // Zero serious/critical Axe WCAG AA issues on the 404 page
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious).toEqual([]);

  // Searching from the 404 page opens /site-map?q=R13 with real results
  await searchInput.fill("R13");
  await searchButton.click();
  await expect(page).toHaveURL(/\/site-map\?q=R13/);
  await expect(page.getByRole("heading", { level: 1, name: "Sitemap" })).toBeVisible();
  await expect(page.locator("main")).toContainText("R13");
});

test("cookie consent bar shows equal Reject/Accept buttons, off-by-default toggles, body bottom padding, aria-live announcement, persistence, and footer reopen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  // Section connected via aria-labelledby to "About cookies"
  const bar = page.getByTestId("cookie-consent-bar");
  await expect(bar).toBeVisible();
  const labelledBy = await bar.getAttribute("aria-labelledby");
  expect(labelledBy).toBe("cookie-consent-heading");
  await expect(bar.locator("#cookie-consent-heading")).toHaveText("About cookies");

  // Full width at bottom of viewport with top shadow
  const barBox = (await bar.boundingBox())!;
  expect(barBox.width).toBeGreaterThanOrEqual(1438);
  expect(Math.abs(barBox.y + barBox.height - 900)).toBeLessThanOrEqual(2);
  const boxShadow = await bar.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(boxShadow).not.toBe("none");

  // Body receives bottom padding equal to the fixed bar's height so focused elements are not obscured
  const bodyPadWhileOpen = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
  expect(Math.abs(bodyPadWhileOpen - barBox.height)).toBeLessThanOrEqual(2);

  // "Learn more" links to /privacy#cookies
  await expect(bar.getByRole("link", { name: "Learn more" })).toHaveAttribute("href", "/privacy#cookies");

  // "Reject" and "Accept" have the exact same size and the exact same look
  const rejectBtn = bar.getByRole("button", { name: "Reject", exact: true });
  const acceptBtn = bar.getByRole("button", { name: "Accept", exact: true });
  const customizeBtn = bar.getByRole("button", { name: "Customize", exact: true });
  await expect(rejectBtn).toBeVisible();
  await expect(acceptBtn).toBeVisible();
  await expect(customizeBtn).toBeVisible();

  const rejectBox = (await rejectBtn.boundingBox())!;
  const acceptBox = (await acceptBtn.boundingBox())!;
  expect(Math.abs(rejectBox.width - acceptBox.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(rejectBox.height - acceptBox.height)).toBeLessThanOrEqual(1);

  const [rejectStyle, acceptStyle] = await Promise.all([
    rejectBtn.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, color: s.color, border: s.borderColor, fontWeight: s.fontWeight };
    }),
    acceptBtn.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, color: s.color, border: s.borderColor, fontWeight: s.fontWeight };
    }),
  ]);
  expect(acceptStyle).toEqual(rejectStyle);

  // Customize opens with optional switches strictly OFF by default and no "(sample)" placeholder copy
  await customizeBtn.click();
  const prefToggle = bar.getByLabel("Preferences");
  const analyticsToggle = bar.getByLabel(/Diagnostics & analytics/);
  await expect(prefToggle).not.toBeChecked();
  await expect(analyticsToggle).not.toBeChecked();
  await expect(bar).not.toContainText("(sample)");

  // Rejecting removes the bar, clears body padding, announces via aria-live, and persists on reload
  await bar.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(bar).toHaveCount(0);
  const bodyPadAfter = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
  expect(bodyPadAfter).toBe(0);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText("rejected");

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByTestId("cookie-consent-bar")).toHaveCount(0);

  // Footer "Cookie settings" reopens the bar so visitors can change their choice anytime
  await page.locator("footer").getByRole("button", { name: "Cookie settings" }).click();
  const reopened = page.getByTestId("cookie-consent-bar");
  await expect(reopened).toBeVisible();
  await reopened.getByLabel("Preferences").check();
  await reopened.getByRole("button", { name: "Save preferences" }).click();
  await expect(reopened).toHaveCount(0);
  await expect(page.locator('[role="status"][aria-live="polite"]')).toContainText("preference cookies");
});
