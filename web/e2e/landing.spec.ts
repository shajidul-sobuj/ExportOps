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
      await expect(page.getByRole("list", { name: "How ExportOps works" })).toBeVisible();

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

test("landing tells one story in seven sections, each in order and once", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  const ids = await page
    .locator("main section[id]")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(ids).toEqual(["how-it-works", "platform", "security", "pricing", "faq"]);
  // Hero + 5 anchored sections + final CTA.
  await expect(page.locator("main > div > section")).toHaveCount(7);
  await expect(page.getByRole("heading", { level: 2, name: "Your LCs stay yours." })).toBeVisible();
  await expect(page.locator("#platform").getByRole("link", { name: "Browse the rule catalogue" })).toHaveAttribute(
    "href",
    "/help#rules",
  );
  // No pinned scroll film or tall sticky stage remains.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThan(9000);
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

/**
 * Worst-case contrast of white hero copy against the photo + overlay actually behind it: hide the
 * text, screenshot, and take the brightest pixel under each text box. Re-run when the photo changes.
 */
async function heroTextContrast(page: import("@playwright/test").Page): Promise<Array<[string, number]>> {
  const hero = page.locator("section[aria-labelledby='hero-heading']");
  const targets = hero.locator("p, h1, a[href='#how-it-works']");
  const boxes = await targets.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { name: (el.textContent ?? "").trim().slice(0, 24), x: r.x, y: r.y, w: r.width, h: r.height };
    }),
  );
  await page.addStyleTag({ content: "section[aria-labelledby='hero-heading'] * { color: transparent !important; }" });
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ png, boxes }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return boxes.map((b) => {
        const d = ctx.getImageData(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(b.w)), Math.max(1, Math.round(b.h))).data;
        let maxL = 0;
        for (let i = 0; i < d.length; i += 4) {
          maxL = Math.max(maxL, 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
        }
        return [b.name, 1.05 / (maxL + 0.05)] as [string, number];
      });
    },
    { png, boxes },
  );
}

test("desktop photo hero: one eager photo, h1 over a dark overlay, one primary action, next heading peeks", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator("section[aria-labelledby='hero-heading']");

  await expect(hero.locator("video")).toHaveCount(0);
  const photo = hero.locator("img");
  await expect(photo).toHaveCount(1);
  await expect(photo).toHaveAttribute("alt", "");
  await expect(photo).not.toHaveAttribute("loading", "lazy");
  await expect(photo).toHaveAttribute("width", /\d+/);
  await expect(photo).toHaveAttribute("height", /\d+/);
  await expect(hero).toContainText("Sample photo");

  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Catch LC & document errors before the bank does.");
  await expect(hero.getByRole("link", { name: "Start free 30-day pilot" })).toHaveAttribute("href", "/signup");
  await expect(hero.getByRole("link", { name: "See it catch an error" })).toHaveAttribute("href", "#how-it-works");

  // The copy sits in the lower part of the photo, and the next section's heading peeks in.
  const heroBox = (await hero.boundingBox())!;
  const h1Box = (await hero.getByRole("heading", { level: 1 }).boundingBox())!;
  expect(h1Box.y).toBeGreaterThan(heroBox.y + heroBox.height * 0.3);
  const next = page.getByRole("heading", { level: 2, name: /Watch 28 deterministic rules/ });
  expect((await next.boundingBox())!.y).toBeLessThan(900);

  for (const [name, ratio] of await heroTextContrast(page)) {
    expect(ratio, `contrast of "${name}"`).toBeGreaterThanOrEqual(4.5);
  }
});

test("phone photo hero: photo on top, copy below, full-width button reached early", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator("section[aria-labelledby='hero-heading']");
  const photoBox = (await hero.locator("img").boundingBox())!;
  const h1 = hero.getByRole("heading", { level: 1 });
  const h1Box = (await h1.boundingBox())!;
  expect(h1Box.y).toBeGreaterThanOrEqual(photoBox.y + photoBox.height);

  const lineHeight = await h1.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  expect(Math.round(h1Box.height / lineHeight)).toBeLessThanOrEqual(3);

  const cta = hero.getByRole("link", { name: "Start free 30-day pilot" });
  const ctaBox = (await cta.boundingBox())!;
  expect(ctaBox.width).toBeGreaterThanOrEqual(375 - 2 * 16 - 1);
  expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(667);

  for (const [name, ratio] of await heroTextContrast(page)) {
    expect(ratio, `contrast of "${name}"`).toBeGreaterThanOrEqual(4.5);
  }
});

test("FAQ accordion supports multi-open, Open/Close all, hidden=until-found, beforematch, URL hash, and FAQPage JSON-LD", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const faqSection = page.locator("section#faq");
  await expect(faqSection.getByRole("heading", { level: 2, name: "FAQ" })).toBeVisible();

  // Every question button is inside an h3 and at least 44px tall
  const triggers = faqSection.locator("h3 > button[aria-controls]");
  const count = await triggers.count();
  expect(count).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < count; i++) {
    const box = await triggers.nth(i).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // First item starts open, second starts closed with hidden="until-found" and block display (not display:none)
  const firstTrigger = page.locator("#faq-trigger-bank-filing");
  const secondTrigger = page.locator("#faq-trigger-ocr-bengali");
  const secondPanel = page.locator("#faq-panel-ocr-bengali");

  await expect(firstTrigger).toHaveAttribute("aria-expanded", "true");
  await expect(secondTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(secondPanel).toHaveAttribute("hidden", "until-found");

  const closedDisplay = await secondPanel.evaluate((el) => getComputedStyle(el).display);
  expect(closedDisplay).toBe("block");

  // Multi-open: opening second does NOT close first
  await secondTrigger.click();
  await expect(firstTrigger).toHaveAttribute("aria-expanded", "true");
  await expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
  await expect(secondPanel).not.toHaveAttribute("hidden", /.*/);

  // beforematch on a closed panel opens it and syncs aria-expanded
  const privacyTrigger = page.locator("#faq-trigger-data-privacy");
  const privacyPanel = page.locator("#faq-panel-data-privacy");
  await expect(privacyTrigger).toHaveAttribute("aria-expanded", "false");
  await privacyPanel.evaluate((el) => {
    el.removeAttribute("hidden");
    el.dispatchEvent(new Event("beforematch", { bubbles: true }));
  });
  await expect(privacyTrigger).toHaveAttribute("aria-expanded", "true");

  // Open all switches to Close all once everything is open, and Close all closes every item
  const toggleAllBtn = faqSection.getByRole("button", { name: /^(Open|Close) all$/ });
  await expect(toggleAllBtn).toHaveText("Open all");
  await toggleAllBtn.click();
  await expect(toggleAllBtn).toHaveText("Close all");
  for (let i = 0; i < count; i++) {
    await expect(triggers.nth(i)).toHaveAttribute("aria-expanded", "true");
  }
  await toggleAllBtn.click();
  await expect(toggleAllBtn).toHaveText("Open all");
  for (let i = 0; i < count; i++) {
    await expect(triggers.nth(i)).toHaveAttribute("aria-expanded", "false");
  }

  // Still need help footer note + contact CTA
  await expect(faqSection.getByRole("heading", { level: 3, name: "Still need help?" })).toBeVisible();
  await expect(faqSection.getByRole("link", { name: "Contact support" })).toBeVisible();

  // FAQPage JSON-LD matches rendered questions
  const jsonLdRaw = await faqSection.locator('script[type="application/ld+json"]').textContent();
  expect(jsonLdRaw).toBeTruthy();
  const jsonLd = JSON.parse(jsonLdRaw!);
  expect(jsonLd["@type"]).toBe("FAQPage");
  expect(jsonLd.mainEntity.length).toBe(count);

  // URL fragment opens the targeted question on load
  await page.goto("/#pilot-billing", { waitUntil: "networkidle" });
  await expect(page.locator("#faq-trigger-pilot-billing")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#faq-panel-pilot-billing")).not.toHaveAttribute("hidden", /.*/);
});

test("three-plan comparison pricing table aligns all slots vertically, shows excl. tax, and links to Compare all features", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const section = page.locator("section#pricing");
  await expect(section.getByRole("heading", { level: 2, name: /Start free for 30 days/ })).toBeVisible();

  const cards = section.locator("[data-plan-card]");
  await expect(cards).toHaveCount(3);

  // Equal widths across all three cards on desktop
  const cardBoxes = await Promise.all([0, 1, 2].map((i) => cards.nth(i).boundingBox()));
  for (const box of cardBoxes) expect(box).not.toBeNull();
  expect(Math.abs(cardBoxes[0]!.width - cardBoxes[1]!.width)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(cardBoxes[1]!.width - cardBoxes[2]!.width)).toBeLessThanOrEqual(1.5);

  // Exact vertical alignment of plan name, price, description, feature list, and CTA across all 3 cards
  for (const slot of ["plan-name", "plan-price", "plan-description", "plan-features", "plan-cta"]) {
    const boxes = await Promise.all(
      [0, 1, 2].map((i) => cards.nth(i).locator(`[data-slot="${slot}"]`).boundingBox()),
    );
    for (const b of boxes) expect(b).not.toBeNull();
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(boxes[1]!.y - boxes[2]!.y)).toBeLessThanOrEqual(1.5);
  }

  // Every card has 5 feature rows and identical font sizes
  for (let i = 0; i < 3; i++) {
    await expect(cards.nth(i).locator('[data-slot="plan-features"] li')).toHaveCount(5);
  }
  const pilotFontSize = await cards.nth(0).locator('[data-slot="plan-name"]').evaluate((el) => getComputedStyle(el).fontSize);
  const starterFontSize = await cards.nth(1).locator('[data-slot="plan-name"]').evaluate((el) => getComputedStyle(el).fontSize);
  expect(starterFontSize).toBe(pilotFontSize);

  // Middle card has thicker border (2px vs 1px) and Recommended label with suitability reason
  const pilotBorder = await cards.nth(0).evaluate((el) => getComputedStyle(el).borderTopWidth);
  const starterBorder = await cards.nth(1).evaluate((el) => getComputedStyle(el).borderTopWidth);
  expect(pilotBorder).toBe("1px");
  expect(starterBorder).toBe("2px");
  await expect(cards.nth(1)).toContainText("Recommended · For active LC teams");

  // Excluded rows show em-dash ("—") and paid cards show "excl. tax"
  await expect(cards.nth(0)).toContainText("—");
  await expect(cards.nth(1)).toContainText("excl. tax");
  await expect(cards.nth(2)).toContainText("excl. tax");

  // Currency switch works cleanly
  await section.getByRole("radio", { name: "USD" }).click();
  await expect(cards.nth(1)).toContainText("USD 49 / month");
  await expect(cards.nth(2)).toContainText("USD 129 / month");

  // Below the three cards, "Compare all features" links to /pricing#compare
  const compareLink = section.getByRole("link", { name: "Compare all features" });
  await expect(compareLink).toBeVisible();
  await expect(compareLink).toHaveAttribute("href", "/pricing#compare");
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
