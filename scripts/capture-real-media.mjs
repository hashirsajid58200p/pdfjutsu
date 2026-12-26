#!/usr/bin/env node
/**
 * Captures 100% REAL Chromium screenshots and looping MP4 demos of the compiled
 * PDFJutsu Studio editing real PDF documents (Invoice, Business Memo, Urdu/Arabic RTL).
 * Outputs directly to `apps/web/public/media/`.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "..");
const MEDIA_DIR = path.join(ROOT, "apps/web/public/media");
const TMP_DIR = path.join(ROOT, ".tmp-capture");
const CHROME_BIN = "/home/hashirsajid58200p/.cache/ms-playwright/chrome-for-testing-159/chrome-linux64/chrome";

fs.mkdirSync(MEDIA_DIR, { recursive: true });
fs.rmSync(TMP_DIR, { recursive: true, force: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

const PORT = 4191;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function startPreviewServer() {
  const proc = spawn("pnpm", ["exec", "vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
    cwd: path.join(ROOT, "apps/web"),
    stdio: "ignore",
  });
  return proc;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url}`);
}

function toWebp(srcPng, outWebp) {
  execFileSync("ffmpeg", [
    "-y", "-i", srcPng,
    "-c:v", "libwebp", "-quality", "90",
    outWebp,
  ], { stdio: "ignore" });
}

function transcodeLoopVideo(srcWebm, outMp4, outPosterWebp, trimStartSec = 0) {
  const args = ["-y"];
  if (trimStartSec > 0) args.push("-ss", String(trimStartSec));
  args.push(
    "-i", srcWebm,
    "-c:v", "libx264", "-preset", "slow", "-crf", "21",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
    outMp4,
  );
  execFileSync("ffmpeg", args, { stdio: "ignore" });
  execFileSync("ffmpeg", [
    "-y", "-i", outMp4, "-vframes", "1",
    "-c:v", "libwebp", "-quality", "90",
    outPosterWebp,
  ], { stdio: "ignore" });
}

async function setTheme(page, theme) {
  await page.addInitScript((t) => {
    localStorage.setItem("pdfjutsu-theme", t);
  }, theme);
}

async function run() {
  const server = startPreviewServer();
  let browser;
  try {
    await waitForServer(`${BASE_URL}/app`);
    browser = await chromium.launch({
      executablePath: CHROME_BIN,
      headless: true,
      args: ["--no-sandbox", "--disable-gpu-sandbox"],
    });

    // 1. High-DPI Static Real Screenshots (Studio Empty, Before/After Invoice, Memo, RTL, Diff, Inspector, Pages)
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    await setTheme(page, "light");

    await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="sample-invoice-subset"]:not([disabled])', { timeout: 20000 });
    await page.waitForTimeout(400);

    // Capture Studio Empty State (Light)
    const emptyPng = path.join(TMP_DIR, "studio-empty.png");
    await page.screenshot({ path: emptyPng });
    toWebp(emptyPng, path.join(MEDIA_DIR, "studio-empty.webp"));
    fs.copyFileSync(emptyPng, path.join(MEDIA_DIR, "studio-empty.png"));

    // --- Scenario A: Business Invoice Before / After + Edit + Diff + Inspector + Pages ---
    await page.click('[data-testid="sample-invoice-subset"]');
    await page.waitForSelector('[data-testid="pdf-sheet-stage"]', { timeout: 20000 });
    await page.waitForTimeout(500);

    const invBeforePng = path.join(TMP_DIR, "invoice-before.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: invBeforePng });
    toWebp(invBeforePng, path.join(MEDIA_DIR, "invoice-before.webp"));

    // Click the Total Due amount text object ($2,400.00)
    const targetInv = page.locator('button.pj-text-hotspot[aria-label*="2,400"]').first();
    await targetInv.click();
    await page.waitForSelector('[data-testid="inline-text-input"]');
    await page.fill('[data-testid="inline-text-input"]', "$2,850.00");
    await page.waitForTimeout(250);

    // Screenshot active inline editing popover
    const editPng = path.join(TMP_DIR, "studio-edit.png");
    await page.screenshot({ path: editPng });
    toWebp(editPng, path.join(MEDIA_DIR, "studio-edit.webp"));
    fs.copyFileSync(editPng, path.join(MEDIA_DIR, "studio-edit.png"));

    // Apply edit
    await page.click('[data-testid="apply-edit-btn"]');
    await page.waitForSelector('[data-testid="honest-font-badge"]', { timeout: 15000 });
    await page.waitForTimeout(500);

    const invAfterPng = path.join(TMP_DIR, "invoice-after.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: invAfterPng });
    toWebp(invAfterPng, path.join(MEDIA_DIR, "invoice-after.webp"));

    // Screenshot Inspector + Pages open
    await page.click('button[aria-label="Toggle fonts and objects panel"]');
    await page.click('button[aria-label="Toggle pages panel"]');
    await page.waitForTimeout(350);
    const inspPng = path.join(TMP_DIR, "studio-inspector.png");
    await page.screenshot({ path: inspPng });
    toWebp(inspPng, path.join(MEDIA_DIR, "studio-inspector.webp"));
    fs.copyFileSync(inspPng, path.join(MEDIA_DIR, "studio-inspector.png"));

    // Close side panels & open Before / After Diff Proof
    await page.click('button[aria-label="Toggle fonts and objects panel"]');
    await page.click('button[aria-label="Toggle pages panel"]');
    await page.click('button:has-text("Before / After")');
    await page.waitForSelector('[data-testid="before-after-diff"]', { timeout: 10000 });
    await page.waitForTimeout(400);
    const diffPng = path.join(TMP_DIR, "studio-diff.png");
    await page.screenshot({ path: diffPng });
    toWebp(diffPng, path.join(MEDIA_DIR, "studio-diff.webp"));
    fs.copyFileSync(diffPng, path.join(MEDIA_DIR, "studio-diff.png"));

    // --- Scenario B: Business Memo Before / After ---
    await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="sample-word-business"]:not([disabled])', { timeout: 20000 });
    await page.click('[data-testid="sample-word-business"]');
    await page.waitForSelector('[data-testid="pdf-sheet-stage"]', { timeout: 20000 });
    await page.waitForTimeout(450);

    const memoBeforePng = path.join(TMP_DIR, "memo-before.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: memoBeforePng });
    toWebp(memoBeforePng, path.join(MEDIA_DIR, "memo-before.webp"));

    const firstMemoLine = page.locator("button.pj-text-hotspot").first();
    await firstMemoLine.click();
    await page.waitForSelector('[data-testid="inline-text-input"]');
    await page.fill('[data-testid="inline-text-input"]', "Q4 Operations Review — Approved");
    await page.click('[data-testid="apply-edit-btn"]');
    await page.waitForTimeout(500);

    const memoAfterPng = path.join(TMP_DIR, "memo-after.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: memoAfterPng });
    toWebp(memoAfterPng, path.join(MEDIA_DIR, "memo-after.webp"));

    // --- Scenario C: Urdu / Arabic RTL Before / After + Full Studio RTL Screenshot ---
    await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="sample-urdu-rtl"]:not([disabled])', { timeout: 20000 });
    await page.click('[data-testid="sample-urdu-rtl"]');
    await page.waitForSelector('[data-testid="pdf-sheet-stage"]', { timeout: 20000 });
    await page.waitForTimeout(450);

    const rtlBeforePng = path.join(TMP_DIR, "rtl-before.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: rtlBeforePng });
    toWebp(rtlBeforePng, path.join(MEDIA_DIR, "rtl-before.webp"));

    const rtlHotspots = page.locator("button.pj-text-hotspot");
    const count = await rtlHotspots.count();
    await rtlHotspots.nth(Math.min(1, count - 1)).click();
    await page.waitForSelector('[data-testid="inline-text-input"]');
    await page.fill('[data-testid="inline-text-input"]', "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی");
    await page.click('[data-testid="apply-edit-btn"]');
    await page.waitForTimeout(550);

    const rtlAfterPng = path.join(TMP_DIR, "rtl-after.png");
    await page.locator('[data-testid="pdf-sheet-stage"]').screenshot({ path: rtlAfterPng });
    toWebp(rtlAfterPng, path.join(MEDIA_DIR, "rtl-after.webp"));

    const rtlStudioPng = path.join(TMP_DIR, "studio-rtl.png");
    await page.screenshot({ path: rtlStudioPng });
    toWebp(rtlStudioPng, path.join(MEDIA_DIR, "studio-rtl.webp"));
    fs.copyFileSync(rtlStudioPng, path.join(MEDIA_DIR, "studio-rtl.png"));

    await ctx.close();

    // 2. Real Looping Recording #1 — Invoice Same-Font Edit + Before/After Slider (Light Studio)
    const vid1Ctx = await browser.newContext({
      viewport: { width: 1200, height: 750 },
      recordVideo: { dir: TMP_DIR, size: { width: 1200, height: 750 } },
    });
    const v1 = await vid1Ctx.newPage();
    await setTheme(v1, "light");
    const v1Start = Date.now();
    await v1.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
    await v1.waitForSelector('[data-testid="sample-invoice-subset"]:not([disabled])', { timeout: 20000 });
    await v1.click('[data-testid="sample-invoice-subset"]');
    await v1.waitForSelector('[data-testid="pdf-sheet-stage"]', { timeout: 20000 });
    await v1.waitForTimeout(600);
    const v1ActionAt = (Date.now() - v1Start) / 1000;

    // Pause cleanly on loaded invoice, click Total Due, type new amount slowly like a real human, apply, show Before/After
    await v1.waitForTimeout(700);
    const invBtn = v1.locator('button.pj-text-hotspot[aria-label*="2,400"]').first();
    await invBtn.hover();
    await v1.waitForTimeout(350);
    await invBtn.click();
    await v1.waitForSelector('[data-testid="inline-text-input"]');
    await v1.waitForTimeout(400);
    await v1.fill('[data-testid="inline-text-input"]', "");
    await v1.type('[data-testid="inline-text-input"]', "$2,850.00", { delay: 75 });
    await v1.waitForTimeout(450);
    await v1.click('[data-testid="apply-edit-btn"]');
    await v1.waitForSelector('[data-testid="honest-font-badge"]', { timeout: 15000 });
    await v1.waitForTimeout(1100);
    await v1.click('button:has-text("Before / After")');
    await v1.waitForSelector('[data-testid="before-after-diff"]', { timeout: 10000 });
    await v1.waitForTimeout(500);
    // Smoothly sweep split slider across to reveal Before -> After
    const slider = v1.locator('input[aria-label="Before and after split position"]');
    for (const val of [35, 20, 50, 75, 50]) {
      await slider.fill(String(val));
      await v1.waitForTimeout(260);
    }
    await v1.waitForTimeout(900);
    const v1Path = await v1.video().path();
    await vid1Ctx.close();
    transcodeLoopVideo(
      v1Path,
      path.join(MEDIA_DIR, "demo-invoice.mp4"),
      path.join(MEDIA_DIR, "demo-invoice-poster.webp"),
      Math.max(0, Number((v1ActionAt - 0.15).toFixed(2))),
    );

    // 3. Real Looping Recording #2 — Urdu & Arabic RTL In-Place Edit (Dark Studio)
    const vid2Ctx = await browser.newContext({
      viewport: { width: 1200, height: 750 },
      recordVideo: { dir: TMP_DIR, size: { width: 1200, height: 750 } },
    });
    const v2 = await vid2Ctx.newPage();
    await setTheme(v2, "dark");
    const v2Start = Date.now();
    await v2.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
    await v2.waitForSelector('[data-testid="sample-urdu-rtl"]:not([disabled])', { timeout: 20000 });
    await v2.click('[data-testid="sample-urdu-rtl"]');
    await v2.waitForSelector('[data-testid="pdf-sheet-stage"]', { timeout: 20000 });
    await v2.waitForTimeout(600);
    const v2ActionAt = (Date.now() - v2Start) / 1000;

    await v2.waitForTimeout(700);
    const v2Target = v2.locator("button.pj-text-hotspot").nth(1);
    await v2Target.hover();
    await v2.waitForTimeout(350);
    await v2Target.click();
    await v2.waitForSelector('[data-testid="inline-text-input"]');
    await v2.waitForTimeout(450);
    await v2.fill('[data-testid="inline-text-input"]', "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی");
    await v2.waitForTimeout(550);
    await v2.click('[data-testid="apply-edit-btn"]');
    await v2.waitForTimeout(1600);
    const v2Path = await v2.video().path();
    await vid2Ctx.close();
    transcodeLoopVideo(
      v2Path,
      path.join(MEDIA_DIR, "demo-rtl.mp4"),
      path.join(MEDIA_DIR, "demo-rtl-poster.webp"),
      Math.max(0, Number((v2ActionAt - 0.15).toFixed(2))),
    );

    console.log("Captured all real PDFJutsu Studio screenshots and trimmed looping MP4 demos cleanly!");
  } finally {
    if (browser) await browser.close();
    server.kill("SIGTERM");
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
