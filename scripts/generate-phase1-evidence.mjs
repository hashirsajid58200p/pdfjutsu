#!/usr/bin/env node
/**
 * Captures rendered PNG evidence proving Phase 1 ("Never break a file"):
 * Applies all 5 audit-suite edit attempts to 01-chrome-audit-suite.pdf through the
 * Phase 1 guarded engine and saves rendered PNGs + exact refusal/rollback summary.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CORPUS_DIR = path.join(ROOT, "fixtures/corpus");
const OUT_DIR = path.join(ROOT, "docs/phase1-evidence");
const FONTS_DIR = path.join(ROOT, "packages/engine/fonts");

const engineReq = createRequire(path.resolve(ROOT, "packages/engine/package.json"));
const { PNG } = engineReq("pngjs");
const { PdfJutsuEngine } = await import(path.resolve(ROOT, "packages/engine/dist/index.js"));

fs.mkdirSync(OUT_DIR, { recursive: true });

function savePng(bitmap, outPath) {
  const png = new PNG({ width: bitmap.width, height: bitmap.height });
  png.data.set(bitmap.rgba);
  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function getBandObjects(pageInfo, topAnchor, bottomAnchor) {
  const norm = (s) => s.replace(/\s+/g, "").toUpperCase();
  const topLine = pageInfo.lines.find((l) => norm(l.text).includes(norm(topAnchor)));
  const botLine = bottomAnchor
    ? pageInfo.lines.find((l) => norm(l.text).includes(norm(bottomAnchor)))
    : undefined;
  if (!topLine) return [];
  const maxY = topLine.bounds.bottom - 1;
  const minY = botLine ? botLine.bounds.top + 1 : 0;
  return pageInfo.textObjects.filter((o) => o.bounds.top <= maxY + 4 && o.bounds.bottom >= minY - 4);
}

async function main() {
  const engine = new PdfJutsuEngine();
  await engine.init();

  for (const [key, name, file, weight] of [
    ["sans", "Liberation Sans", "LiberationSans-Regular.ttf", 400],
    ["sans-bold", "Liberation Sans Bold", "LiberationSans-Bold.ttf", 700],
    ["serif", "Liberation Serif", "LiberationSerif-Regular.ttf", 400],
    ["serif-bold", "Liberation Serif Bold", "LiberationSerif-Bold.ttf", 700],
    ["mono", "Liberation Mono", "LiberationMono-Regular.ttf", 400],
    ["arabic", "Noto Naskh Arabic", "NotoNaskhArabic-Regular.ttf", 400],
    ["urdu", "Noto Nastaliq Urdu", "NotoNastaliqUrdu-Regular.ttf", 400],
  ]) {
    engine.registerFallbackFont(key, {
      name,
      family: name,
      weight,
      italic: false,
      bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, file))),
    });
  }

  const suiteBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
  await engine.openDocument(suiteBytes, "01-chrome-audit-suite.pdf");

  const beforeBmp = engine.renderPage(0, 1.8, { captureBaseline: true });
  savePng(beforeBmp, path.join(OUT_DIR, "01-suite-phase1-before.png"));

  const attempts = [
    {
      name: "1. English subset line (adds 'A' & '9')",
      find: (info) => info.textObjects.find((o) => o.text.includes("Quarterly budget")),
      text: "Annual budget review for northern depot: $9,400 due on 19 May 2026.",
    },
    {
      name: "2. Urdu sentence (Naskh, 48 objs)",
      find: (info) => {
        const b = getBandObjects(info, "[2] URDU SENTENCE", "[3] HINDI LINE");
        return b.find((o) => o.text.trim() === "۔") || b[0];
      },
      text: "اردو دستاویز کی درست تبدیلی مکمل ہوگئی ہے۔",
    },
    {
      name: "3. Hindi line (Devanagari, 35 objs)",
      find: (info) => getBandObjects(info, "[3] HINDI LINE", "[4] CHINESE LINE")[0],
      text: "हिंदी दस्तावेज़ का सटीक संपादन अब पूरी तरह तैयार है।",
    },
    {
      name: "4. Chinese line (Simplified CJK, 26 objs)",
      find: (info) => getBandObjects(info, "[4] CHINESE LINE", "[5] WRAPPED PARAGRAPH")[0],
      text: "中文文档现已支持离线精准排版与无损保存。",
    },
    {
      name: "5. Wrapped paragraph (4 lines, overflow)",
      find: (info) => getBandObjects(info, "[5] WRAPPED PARAGRAPH")[0],
      text: "When a team member significantly expands and revises an existing paragraph inside a printed quarterly report, the PDF editor must automatically reflow every remaining word across lines cleanly.",
    },
  ];

  const log = [];
  for (const a of attempts) {
    const info = engine.inspectPage(0);
    const target = a.find(info);
    try {
      const res = await engine.editText(0, target.id, a.text, { baselineScale: 1.8 });
      log.push({
        case: a.name,
        outcome: "APPLIED",
        font: `${res.fontReport.originalFontName} -> ${res.fontReport.resolvedFontName} (Tier ${res.fontReport.tier})`,
      });
    } catch (err) {
      log.push({
        case: a.name,
        outcome: "REFUSED / ROLLED BACK",
        code: err.code || "ERROR",
        rolledBack: Boolean(err.rolledBack),
        reason: err.message,
      });
    }
  }

  const afterBmp = engine.renderPage(0, 1.8);
  savePng(afterBmp, path.join(OUT_DIR, "01-suite-phase1-after.png"));
  const diff = engine.computePageDiff(0, 1.8);

  fs.writeFileSync(
    path.join(OUT_DIR, "phase1-suite-summary.json"),
    JSON.stringify({ attempts: log, outsideRoiDiff: diff }, null, 2) + "\n",
  );
  console.log(JSON.stringify({ attempts: log, outsideRoiDiff: diff }, null, 2));
  engine.closeDocument();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
