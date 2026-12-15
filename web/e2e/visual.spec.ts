import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * UI smoke for the redesigned workspace (docs/UI_UX_PLAN.md, Phase 5):
 * every main screen renders in light and dark at desktop and phone widths, without horizontal
 * overflow, and passes an axe scan for serious/critical WCAG A/AA issues.
 * Screenshots are attached to the report for human review rather than pixel-diffed.
 */

const SHIPMENT = "00000000-0000-4000-8000-000000000302";
const PL2 = "00000000-0000-4000-8000-000000000505";
const SCREENS = [
  "/dashboard",
  "/shipments",
  `/shipments/${SHIPMENT}`,
  `/shipments/${SHIPMENT}?tab=discrepancies`,
  "/documents",
  `/documents/${PL2}/review`,
  "/bonds",
  "/bonds?tab=bonds",
  "/notifications",
  "/settings",
  "/shipments/new",
  "/research",
  "/ports",
];
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];
const THEMES = ["light", "dark"] as const;
// Interface language (docs/BN_GLOSSARY.md): every screen is checked in English and বাংলা.
const LOCALES = ["en", "bn"] as const;

async function demoLogin(page: Page) {
  const res = await page.request.post("/api/auth/demo", {
    data: { email: "demo@exportops.app", password: "ExportOps2026!" },
  });
  test.skip(!res.ok(), "Demo mode is off (live Supabase configured).");
}

for (const locale of LOCALES) {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      test.describe(`${locale} · ${theme} · ${vp.name}`, () => {
        test.use({ viewport: { width: vp.width, height: vp.height } });

        test.beforeEach(async ({ page, baseURL }) => {
          await page.addInitScript(
            (t) => localStorage.setItem("exportops-theme", t),
            theme,
          );
          await page
            .context()
            .addCookies([
              {
                name: "exportops-lang",
                value: locale,
                url: baseURL ?? "http://127.0.0.1:3000",
              },
            ]);
          await demoLogin(page);
        });

        for (const path of SCREENS) {
          test(`${path} renders cleanly`, async ({ page }, testInfo) => {
            const errors: string[] = [];
            page.on("pageerror", (e) => errors.push(e.message));

            const res = await page.goto(path, { waitUntil: "networkidle" });
            expect(res?.status(), `status for ${path}`).toBeLessThan(400);
            await expect(page.locator("main#main")).toBeVisible();
            await expect(page.locator("html")).toHaveAttribute("lang", locale);
            await expect(page.locator("html")).toHaveClass(
              theme === "dark" ? /dark/ : /^(?!.*\bdark\b)/,
            );

            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            );
            expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(
              1,
            );

            await testInfo.attach(`${locale}-${theme}-${vp.name}`, {
              body: await page.screenshot({ fullPage: true }),
              contentType: "image/png",
            });

            const axe = await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
              // The PDF/scan viewer iframe and the map canvas are third-party surfaces.
              .exclude("iframe")
              .exclude(".leaflet-container")
              .analyze();
            const serious = axe.violations.filter(
              (v) => v.impact === "serious" || v.impact === "critical",
            );
            expect(
              serious.map(
                (v) =>
                  `${v.id}: ${v.nodes
                    .slice(0, 3)
                    .map((n) => n.target.join(" "))
                    .join(" | ")}`,
              ),
              "serious axe violations",
            ).toEqual([]);

            expect(errors, "uncaught page errors").toEqual([]);
          });
        }
      });
    }
  }
}
