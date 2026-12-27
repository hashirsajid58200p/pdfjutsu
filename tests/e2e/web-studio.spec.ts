import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

const SCREENSHOTS_DIR = path.resolve(process.cwd(), "test-results/visual-audit");

const ALL_ROUTES = [
  "/",
  "/app",
  "/download",
  "/privacy",
  "/edit-pdf-without-changing-font",
  "/edit-pdf-same-font",
  "/edit-pdf-without-losing-formatting",
  "/why-does-the-font-change-when-i-edit-a-pdf",
  "/urdu-arabic-pdf-editor",
  "/offline-pdf-editor",
];

test.describe("Phase 4 & 5 — Web App, SEO Pre-Render, Offline Studio & Zero-Upload Proof", () => {
  test("all 10 pre-rendered routes serve HTTP 200 with canonicals, JSON-LD, and zero console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    for (const route of ALL_ROUTES) {
      // Verify static pre-rendered HTML file exists on disk with exact canonical & JSON-LD
      const htmlFile =
        route === "/"
          ? path.resolve(process.cwd(), "apps/web/dist/index.html")
          : path.resolve(process.cwd(), "apps/web/dist", route.slice(1), "index.html");
      expect(fs.existsSync(htmlFile), `Pre-rendered HTML missing for ${route}`).toBe(true);
      const rawHtml = fs.readFileSync(htmlFile, "utf8");
      expect(rawHtml).toContain(`href="https://pdfjutsu.com${route === "/" ? "/" : route}"`);

      const res = await page.goto(route, { waitUntil: "networkidle" });
      expect(res?.status(), `HTTP status for ${route}`).toBe(200);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(canonical).toBe(`https://pdfjutsu.com${route === "/" ? "/" : route}`);

      const jsonLdRaw = await page.locator('script[type="application/ld+json"]').first().textContent();
      expect(() => JSON.parse(jsonLdRaw || "")).not.toThrow();
    }

    expect(errors).toEqual([]);
  });

  test("opens real invoice PDF in /app, edits subsetted text, shows honest Tier badge & Before/After diff, saves with ZERO outbound uploads", async ({ page }) => {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const outboundRequests: string[] = [];
    const errors: string[] = [];

    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith("http://127.0.0.1:4173/") && !url.startsWith("blob:") && !url.startsWith("data:")) {
        outboundRequests.push(`${req.method()} ${url}`);
      }
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/app", { waitUntil: "networkidle" });

    // Load bundled Invoice (Subset Font) sample
    await page.getByTestId("sample-invoice-subset").click();
    await expect(page.getByTestId("pdf-sheet-stage")).toBeVisible({ timeout: 15_000 });

    // Click the "$2,400.00" text hotspot directly on the rendered canvas
    const totalHotspot = page.locator('button.pj-text-hotspot[aria-label*="$2,400.00"]');
    await expect(totalHotspot).toBeVisible();
    await totalHotspot.click();

    // Edit text in-place introducing '5' (missing from embedded bold subset!)
    const input = page.getByTestId("inline-text-input");
    await expect(input).toBeVisible();
    await input.fill("$2,850.00");
    await page.getByTestId("apply-edit-btn").click();

    // Verify Honest Font Badge appears transparently (never silent!)
    const badge = page.getByTestId("honest-font-badge").first();
    await expect(badge).toBeVisible();
    await expect(badge).toContainText("Liberation Sans Bold");

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, "studio-1280-light-edited.png") });

    // Save PDF -> triggers download + opens Before / After diff automatically
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Save PDF" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("invoice-subset.pdf");

    const diffView = page.getByTestId("before-after-diff");
    await expect(diffView).toBeVisible();
    await expect(diffView).toContainText("0.00% outside edited lines changed");
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, "studio-1280-diff.png") });

    // Zero outbound network requests proof!
    expect(outboundRequests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("responsive layout audit across 375px, 768px, 1280px, 1440px in Light and Dark themes with zero horizontal overflow", async ({ page }) => {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const viewports = [
      { name: "375", width: 375, height: 812 },
      { name: "768", width: 768, height: 1024 },
      { name: "1280", width: 1280, height: 860 },
      { name: "1440", width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/", { waitUntil: "networkidle" });

      // Light mode check
      await page.evaluate(() => {
        document.documentElement.setAttribute("data-theme", "light");
      });
      await page.waitForTimeout(200);
      const lightOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(lightOverflow, `Light horizontal overflow at ${vp.name}px`).toBe(false);
      if (vp.name === "1440" || vp.name === "375") {
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `landing-${vp.name}-light.png`), fullPage: false });
      }

      // Dark mode check
      await page.evaluate(() => {
        document.documentElement.setAttribute("data-theme", "dark");
      });
      await page.waitForTimeout(200);
      const darkOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(darkOverflow, `Dark horizontal overflow at ${vp.name}px`).toBe(false);
      if (vp.name === "1440" || vp.name === "375") {
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `landing-${vp.name}-dark.png`), fullPage: false });
      }
    }

    // Also verify Urdu RTL sample opens cleanly in /app dark mode at 1280px AND honestly refuses editing in Phase 1
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/app", { waitUntil: "networkidle" });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.getByTestId("sample-urdu-rtl").click();
    await expect(page.getByTestId("pdf-sheet-stage")).toBeVisible({ timeout: 15_000 });
    const disabledHotspot = page.locator('button.pj-text-hotspot[data-disabled="true"]').first();
    await expect(disabledHotspot).toBeVisible();
    await disabledHotspot.click();
    await expect(page.getByRole("alert")).toContainText(/Urdu|disabled|not.*supported/i);
    await expect(page.getByTestId("inline-text-input")).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, "studio-1280-dark-urdu-refused.png") });
  });

  test("Phase 2: groups multi-line paragraphs in /app and reflows cleanly via Paragraph toggle", async ({ page }) => {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/app", { waitUntil: "networkidle" });

    // Load bundled Operations Memo (word-business.pdf) which contains 4 multi-line paragraphs + 2-column footer
    await page.getByTestId("sample-word-business").click();
    await expect(page.getByTestId("pdf-sheet-stage")).toBeVisible({ timeout: 15_000 });

    // Click the first line of the Executive Summary paragraph
    const execLine = page.locator('button.pj-text-hotspot[aria-label*="Executive Summary"]');
    await expect(execLine).toBeVisible();
    await execLine.click();

    // Switch scope to Paragraph reflow
    const paraBtn = page.getByTestId("scope-paragraph-btn");
    await expect(paraBtn).toBeVisible();
    await paraBtn.click();
    await expect(page.getByTestId("active-paragraph-outline")).toBeVisible();

    const input = page.getByTestId("inline-text-input");
    await expect(input).toContainText("ahead of the Q4 compliance window.");

    await input.fill(
      "Executive Summary: All regional workstation fleets completed migration to offline PDF tools well ahead of the Q4 review deadline.",
    );
    await page.getByTestId("apply-edit-btn").click();

    await expect(page.getByTestId("inline-text-editor")).toHaveCount(0);
    await expect(page.locator('button.pj-text-hotspot[aria-label*="Q4 review deadline"]')).toBeVisible();
    await page.locator(".pj-canvas-viewport").evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, "studio-1280-paragraph-reflow.png") });
    expect(errors).toEqual([]);
  });
});
