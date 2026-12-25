import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const SYSTEM_PLAYWRIGHT_CHROME =
  "/home/hashirsajid58200p/.cache/ms-playwright/chrome-for-testing-159/chrome-linux64/chrome";

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (fs.existsSync(SYSTEM_PLAYWRIGHT_CHROME) ? SYSTEM_PLAYWRIGHT_CHROME : undefined);

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    acceptDownloads: true,
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: {
    command: "pnpm --filter web preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
