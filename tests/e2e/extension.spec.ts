import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect, chromium } from "@playwright/test";

const EXT_DIR = path.resolve(process.cwd(), "apps/extension/.output/chrome-mv3");
const SYSTEM_CHROME =
  "/home/hashirsajid58200p/.cache/ms-playwright/chrome-for-testing-159/chrome-linux64/chrome";

test.describe("Phase 6 — Unpacked Chromium MV3 Extension Offline E2E", () => {
  test("loads unpacked MV3 extension, opens studio.html, edits real PDF offline with zero external requests and zero CSP errors", async () => {
    expect(fs.existsSync(path.join(EXT_DIR, "manifest.json"))).toBe(true);

    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pdfjutsu-ext-test-"));
    const context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      executablePath: fs.existsSync(SYSTEM_CHROME) ? SYSTEM_CHROME : undefined,
      args: [
        "--headless=new",
        `--disable-extensions-except=${EXT_DIR}`,
        `--load-extension=${EXT_DIR}`,
      ],
    });

    try {
      let [sw] = context.serviceWorkers();
      if (!sw) {
        sw = await context.waitForEvent("serviceworker", { timeout: 15_000 });
      }
      const extId = new URL(sw.url()).host;
      expect(extId).toBeTruthy();

      const page = await context.newPage();
      const errors: string[] = [];
      const externalRequests: string[] = [];

      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("request", (req) => {
        const u = req.url();
        if (!u.startsWith(`chrome-extension://${extId}/`) && !u.startsWith("blob:") && !u.startsWith("data:")) {
          externalRequests.push(`${req.method()} ${u}`);
        }
      });

      await page.goto(`chrome-extension://${extId}/studio.html`, { waitUntil: "networkidle" });
      await expect(page.getByTestId("pdfjutsu-studio")).toBeVisible();

      // Open bundled Invoice sample inside the extension tab
      await page.getByTestId("sample-invoice-subset").click();
      await expect(page.getByTestId("pdf-sheet-stage")).toBeVisible({ timeout: 15_000 });

      // Edit "$2,400.00" -> "$2,850.00" inside extension
      await page.locator('button.pj-text-hotspot[aria-label*="$2,400.00"]').click();
      await page.getByTestId("inline-text-input").fill("$2,850.00");
      await page.getByTestId("apply-edit-btn").click();

      await expect(page.getByTestId("honest-font-badge").first()).toContainText("Liberation Sans Bold");
      expect(externalRequests).toEqual([]);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  });
});
