#!/usr/bin/env node
/**
 * Generates razor-sharp store screenshots (1280x800 24-bit RGB no alpha),
 * promo tiles (440x280, 1400x560), OpenGraph card (1200x630), GitHub social
 * preview (1280x640), and Edge 300x300 icon by compositing REAL captured
 * PDFJutsu Studio screenshots and crisp brand assets via Playwright + PIL.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "..");
const MEDIA_DIR = path.join(ROOT, "apps/web/public/media");
const OUT_DIR = path.join(ROOT, "docs/store/screenshots");
const WEB_PUBLIC = path.join(ROOT, "apps/web/public");
const CHROME_BIN = "/home/hashirsajid58200p/.cache/ms-playwright/chrome-for-testing-159/chrome-linux64/chrome";

fs.mkdirSync(OUT_DIR, { recursive: true });

function toDataUri(filePath, mime = "image/png") {
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

const ICON_SVG_URI = toDataUri(path.join(ROOT, "brand/icons/pdfjutsu-icon-dark.svg"), "image/svg+xml");
const SHOTS = {
  edit: toDataUri(path.join(MEDIA_DIR, "studio-edit.png")),
  diff: toDataUri(path.join(MEDIA_DIR, "studio-diff.png")),
  rtl: toDataUri(path.join(MEDIA_DIR, "studio-rtl.png")),
  inspector: toDataUri(path.join(MEDIA_DIR, "studio-inspector.png")),
  empty: toDataUri(path.join(MEDIA_DIR, "studio-empty.png")),
};

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 100vw; height: 100vh; overflow: hidden;
    background: #0B0B0D; color: #F5F4F0;
    font-family: "Space Grotesk", "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .accent { color: #E84A3A; }
  .frame {
    border-radius: 14px; overflow: hidden;
    border: 1px solid rgba(245, 244, 240, 0.16);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    background: #ffffff;
  }
  .frame img { display: block; width: 100%; height: auto; }
`;

function slideHtml(headline, subline, shotUri) {
  return `<!doctype html><html><head><style>${BASE_CSS}
    body { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 40px 56px 0; gap: 24px; }
    .top { width: 100%; display: flex; align-items: center; justify-content: space-between; }
    .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 20px; letter-spacing: -0.03em; }
    .pill { font-size: 13px; color: #22C55E; background: rgba(34,197,94,0.14); border: 1px solid rgba(34,197,94,0.32); padding: 6px 12px; border-radius: 999px; font-weight: 600; }
    .copy { text-align: center; max-width: 820px; }
    h1 { font-size: 40px; font-weight: 700; letter-spacing: -0.035em; line-height: 1.08; }
    p { margin-top: 8px; font-size: 18px; color: #B0B0BA; line-height: 1.45; }
    .stage { width: 100%; max-width: 1040px; margin-top: 4px; }
  </style></head><body>
    <div class="top">
      <div class="brand"><img src="${ICON_SVG_URI}" width="32" height="32" style="border-radius:8px" /><span>PDF<span class="accent">Jutsu</span></span></div>
      <span class="pill">100% Offline · On-Device</span>
    </div>
    <div class="copy"><h1>${headline}</h1><p>${subline}</p></div>
    <div class="stage frame"><img src="${shotUri}" /></div>
  </body></html>`;
}

function ogHtml(width, height) {
  return `<!doctype html><html><head><style>${BASE_CSS}
    body { display: grid; grid-template-columns: 1.02fr 1.18fr; align-items: center; gap: 40px; padding: 48px 56px; }
    .left { display: flex; flex-direction: column; gap: 20px; }
    .brand { display: inline-flex; align-items: center; gap: 14px; font-weight: 700; font-size: 30px; letter-spacing: -0.035em; }
    h1 { font-size: 52px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.04; }
    p { font-size: 20px; color: #B0B0BA; line-height: 1.45; max-width: 28ch; }
    .tags { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px; }
    .tag { font-size: 14px; font-weight: 600; padding: 7px 14px; border-radius: 999px; background: #16161B; border: 1px solid rgba(245,244,240,0.14); color: #F5F4F0; }
    .tag-accent { background: #E84A3A; border-color: #E84A3A; color: #FFFFFF; }
  </style></head><body>
    <div class="left">
      <div class="brand"><img src="${ICON_SVG_URI}" width="48" height="48" style="border-radius:11px" /><span>PDF<span class="accent">Jutsu</span></span></div>
      <h1>Same font.<br/>Zero uploads.</h1>
      <p>Edit existing PDF text in place without breaking layout or Urdu &amp; Arabic script.</p>
      <div class="tags">
        <span class="tag tag-accent">100% Offline</span>
        <span class="tag">Web · Extension · Desktop</span>
      </div>
    </div>
    <div class="frame"><img src="${SHOTS.diff}" /></div>
  </body></html>`;
}

function promoSmallHtml() {
  return `<!doctype html><html><head><style>${BASE_CSS}
    body { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 28px; gap: 14px; }
    .brand { display: inline-flex; align-items: center; gap: 12px; font-weight: 700; font-size: 30px; letter-spacing: -0.035em; }
    p { font-size: 17px; color: #B0B0BA; max-width: 24ch; line-height: 1.38; }
    .bar { width: 56px; height: 4px; border-radius: 99px; background: #E84A3A; margin-top: 2px; }
  </style></head><body>
    <div class="brand"><img src="${ICON_SVG_URI}" width="52" height="52" style="border-radius:12px" /><span>PDF<span class="accent">Jutsu</span></span></div>
    <div class="bar"></div>
    <p>Edit PDFs offline without changing the font.</p>
  </body></html>`;
}

function promoMarqueeHtml() {
  return `<!doctype html><html><head><style>${BASE_CSS}
    body { display: grid; grid-template-columns: 0.95fr 1.25fr; align-items: center; gap: 44px; padding: 36px 64px; }
    .left { display: flex; flex-direction: column; gap: 16px; }
    .brand { display: inline-flex; align-items: center; gap: 14px; font-weight: 700; font-size: 28px; letter-spacing: -0.035em; }
    h1 { font-size: 46px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.05; }
    p { font-size: 18px; color: #B0B0BA; line-height: 1.45; }
  </style></head><body>
    <div class="left">
      <div class="brand"><img src="${ICON_SVG_URI}" width="44" height="44" style="border-radius:10px" /><span>PDF<span class="accent">Jutsu</span></span></div>
      <h1>Edit PDFs without changing the font.</h1>
      <p>Keep original fonts, spacing, and Urdu or Arabic script intact — 100% offline on your device.</p>
    </div>
    <div class="frame"><img src="${SHOTS.diff}" /></div>
  </body></html>`;
}

function flattenToRgb24(pngPaths) {
  execFileSync("python3", [
    "-c",
    `
import sys
from PIL import Image
for p in sys.argv[1:]:
    im = Image.open(p)
    if im.mode != "RGB":
        bg = Image.new("RGB", im.size, (11, 11, 13))
        if im.mode == "RGBA":
            bg.paste(im, mask=im.split()[3])
        else:
            bg.paste(im)
        bg.save(p, "PNG", optimize=True)
    else:
        im.save(p, "PNG", optimize=True)
    im2 = Image.open(p)
    print(f"Verified 24-bit {im2.mode} {im2.size[0]}x{im2.size[1]}: {p}")
`,
    ...pngPaths,
  ], { stdio: "inherit" });
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_BIN,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu-sandbox"],
  });

  const jobs = [
    { out: path.join(OUT_DIR, "01-overview-1280x800.png"), w: 1280, h: 800, html: slideHtml("Edit PDFs without changing the font.", "Click any line directly on the page and type in place.", SHOTS.edit) },
    { out: path.join(OUT_DIR, "02-before-after-1280x800.png"), w: 1280, h: 800, html: slideHtml("Verify every pixel before saving.", "Built-in Before / After slider proves untouched text never shifted.", SHOTS.diff) },
    { out: path.join(OUT_DIR, "03-rtl-1280x800.png"), w: 1280, h: 800, html: slideHtml("Urdu &amp; Arabic stay connected.", "Right-to-left letters join naturally alongside inline numbers.", SHOTS.rtl) },
    { out: path.join(OUT_DIR, "04-inspector-1280x800.png"), w: 1280, h: 800, html: slideHtml("Inspect fonts and organize pages.", "Drop your own .ttf/.otf font, reorder, rotate, or merge PDFs offline.", SHOTS.inspector) },
    { out: path.join(OUT_DIR, "05-offline-1280x800.png"), w: 1280, h: 800, html: slideHtml("100% offline. Files stay with you.", "Zero accounts, zero watermarks, zero cloud uploads.", SHOTS.empty) },
    { out: path.join(OUT_DIR, "promo-small-440x280.png"), w: 440, h: 280, html: promoSmallHtml() },
    { out: path.join(OUT_DIR, "promo-marquee-1400x560.png"), w: 1400, h: 560, html: promoMarqueeHtml() },
    { out: path.join(OUT_DIR, "github-social-1280x640.png"), w: 1280, h: 640, html: ogHtml(1280, 640) },
    { out: path.join(WEB_PUBLIC, "og-image.png"), w: 1200, h: 630, html: ogHtml(1200, 630) },
  ];

  try {
    for (const j of jobs) {
      const ctx = await browser.newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.setContent(j.html, { waitUntil: "load" });
      await page.screenshot({ path: j.out });
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  flattenToRgb24(jobs.map((j) => j.out));

  // Edge Add-ons 300x300 store icon
  execFileSync("python3", [
    "-c",
    `
from PIL import Image
im = Image.open("${path.join(ROOT, "brand/icons/pdfjutsu-icon-dark-512.png")}").convert("RGBA")
im.resize((300, 300), Image.Resampling.LANCZOS).save("${path.join(OUT_DIR, "edge-icon-300x300.png")}", "PNG")
print("Generated Edge 300x300 icon.")
`,
  ], { stdio: "inherit" });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
