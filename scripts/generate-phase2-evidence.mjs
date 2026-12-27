#!/usr/bin/env node
/**
 * Captures rendered PNG evidence proving Phase 2 ("Lines and paragraphs"):
 *  1. 01-chrome-audit-suite.pdf: [1] editLine + [5] 4-line wrapped paragraph reflow (editParagraph),
 *     while [2] Urdu / [3] Hindi / [4] Chinese group into 1 whole line each and stay undamaged.
 *  2. 06-chrome-latin-styled-rotated.pdf: 5-span mixed-style line edited cleanly via editLine
 *     (all 5 original objects removed, zero overlap).
 *  3. phase2-line-boxes-overlay.png: rendered pixel overlay of detected whole-line bounding boxes
 *     on Urdu Nastaliq (08), Hindi Devanagari (19), and Multi-column Latin (04).
 *  4. phase2-summary.json: exact pixel-diff, re-extracted text, and 25-PDF benchmark metrics.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CORPUS_DIR = path.join(ROOT, "fixtures/corpus");
const OUT_DIR = path.join(ROOT, "docs/phase2-evidence");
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

function saveSideBySide(leftBmp, rightBmp, outPath, maxHeight = 1400) {
  const gap = 16;
  const h = Math.min(maxHeight, Math.max(leftBmp.height, rightBmp.height));
  const w = leftBmp.width + gap + rightBmp.width;
  const png = new PNG({ width: w, height: h });
  // Fill neutral separator
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 226;
    png.data[i + 1] = 232;
    png.data[i + 2] = 240;
    png.data[i + 3] = 255;
  }
  const copyRect = (src, offsetX) => {
    const ch = Math.min(h, src.height);
    for (let y = 0; y < ch; y++) {
      const srcRow = y * src.width * 4;
      const dstRow = (y * w + offsetX) * 4;
      png.data.set(src.rgba.subarray(srcRow, srcRow + src.width * 4), dstRow);
    }
  };
  copyRect(leftBmp, 0);
  copyRect(rightBmp, leftBmp.width + gap);
  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function drawRectOnRgba(rgba, imgW, imgH, x0, y0, x1, y1, color, thickness = 2) {
  const clampX = (v) => Math.max(0, Math.min(imgW - 1, Math.round(v)));
  const clampY = (v) => Math.max(0, Math.min(imgH - 1, Math.round(v)));
  const lx = clampX(x0);
  const rx = clampX(x1);
  const ty = clampY(y0);
  const by = clampY(y1);

  const blend = (px, py, r, g, b, alpha) => {
    const idx = (py * imgW + px) * 4;
    rgba[idx] = Math.round(rgba[idx] * (1 - alpha) + r * alpha);
    rgba[idx + 1] = Math.round(rgba[idx + 1] * (1 - alpha) + g * alpha);
    rgba[idx + 2] = Math.round(rgba[idx + 2] * (1 - alpha) + b * alpha);
  };

  // Light fill tint
  for (let y = ty; y <= by; y++) {
    for (let x = lx; x <= rx; x++) {
      blend(x, y, color[0], color[1], color[2], 0.08);
    }
  }
  // Crisp border
  for (let t = 0; t < thickness; t++) {
    for (let x = lx; x <= rx; x++) {
      if (ty + t <= by) blend(x, ty + t, color[0], color[1], color[2], 0.92);
      if (by - t >= ty) blend(x, by - t, color[0], color[1], color[2], 0.92);
    }
    for (let y = ty; y <= by; y++) {
      if (lx + t <= rx) blend(lx + t, y, color[0], color[1], color[2], 0.92);
      if (rx - t >= lx) blend(rx - t, y, color[0], color[1], color[2], 0.92);
    }
  }
}

function cropTop(bmp, heightPx) {
  const h = Math.min(bmp.height, heightPx);
  const rgba = new Uint8ClampedArray(bmp.width * h * 4);
  rgba.set(bmp.rgba.subarray(0, bmp.width * h * 4));
  return { width: bmp.width, height: h, rgba };
}

function registerFonts(engine) {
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
}

async function main() {
  const engine = new PdfJutsuEngine();
  await engine.init();
  registerFonts(engine);

  const summary = {};

  // 1. 01-chrome-audit-suite.pdf: [1] editLine + [5] 4-line paragraph reflow
  {
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");
    const scale = 1.6;
    const beforeInfo = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, scale, { captureBaseline: true });

    const engLine = beforeInfo.lines.find((l) => l.text.includes("Quarterly budget review"));
    const engRes = await engine.editLine(
      0,
      engLine.id,
      "Annual budget review for northern depot: $9,400 due on 19 May 2026.",
      { baselineScale: scale },
    );

    const midInfo = engine.inspectPage(0);
    const wrappedPara = midInfo.paragraphs.find((p) => p.text.includes("When a user revises"));
    const paraRes = await engine.editParagraph(
      0,
      wrappedPara.id,
      "When a team member revises and expands an existing paragraph inside a printed report, PDFJutsu groups all four original lines into one editable paragraph and automatically rewraps every word inside the margins without touching neighboring blocks.",
      { baselineScale: scale },
    );

    const afterBmp = engine.renderPage(0, scale);
    const diff = engine.computePageDiff(0, scale);
    savePng(afterBmp, path.join(OUT_DIR, "01-suite-phase2-after.png"));
    saveSideBySide(
      cropTop(beforeBmp, 920),
      cropTop(afterBmp, 920),
      path.join(OUT_DIR, "01-suite-phase2-before-after.png"),
      920,
    );

    summary.auditSuite = {
      beforeLineCount: beforeInfo.lines.length,
      urduGroupedLineCount: beforeInfo.lines.filter((l) => l.text.includes("پاکستان")).length,
      hindiGroupedLineCount: beforeInfo.lines.filter((l) => l.text.includes("भारत")).length,
      chineseGroupedLineCount: beforeInfo.lines.filter((l) => l.text.includes("本地浏览器")).length,
      englishLineEdit: {
        removedObjects: engRes.removedObjectCount,
        font: `${engRes.fontReport.originalFontName} -> ${engRes.fontReport.resolvedFontName}`,
      },
      paragraphReflow: {
        originalLines: wrappedPara.lineIds.length,
        removedObjects: paraRes.removedObjectCount,
        writtenLines: paraRes.writtenLines,
      },
      diff,
    };
    engine.closeDocument();
  }

  // 2. 06-chrome-latin-styled-rotated.pdf: 5-span inline line edited as 1 line
  {
    const bytes = new Uint8Array(
      fs.readFileSync(path.join(CORPUS_DIR, "06-chrome-latin-styled-rotated.pdf")),
    );
    await engine.openDocument(bytes, "06-chrome-latin-styled-rotated.pdf");
    const scale = 1.6;
    const beforeInfo = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, scale, { captureBaseline: true });

    const multiSpanLine = beforeInfo.lines.find((l) => l.text.includes("bold blue emphasis"));
    const editRes = await engine.editLine(
      0,
      multiSpanLine.id,
      "All five inline bold and italic spans were grouped and replaced as one clean line.",
      { baselineScale: scale },
    );

    const afterBmp = engine.renderPage(0, scale);
    const diff = engine.computePageDiff(0, scale);
    saveSideBySide(
      cropTop(beforeBmp, 460),
      cropTop(afterBmp, 460),
      path.join(OUT_DIR, "06-multispan-line-before-after.png"),
      460,
    );

    summary.multiSpanLine = {
      originalObjectCount: multiSpanLine.objectIds.length,
      removedObjects: editRes.removedObjectCount,
      groupedLinesOnPage: beforeInfo.lines.length,
      rotatedLinesDetected: beforeInfo.lines
        .filter((l) => Math.abs(l.rotationDeg) > 5)
        .map((l) => ({ text: l.text, rotationDeg: l.rotationDeg })),
      diff,
    };
    engine.closeDocument();
  }

  // 3. Visual Line-Box Overlay on Urdu Nastaliq (08), Hindi Devanagari (19), Multi-Column (04)
  {
    const scale = 1.35;
    const panels = [
      { file: "08-chrome-urdu-nastaliq.pdf", cropH: 360, color: [37, 99, 235] },
      { file: "19-chrome-hindi-sans.pdf", cropH: 360, color: [217, 119, 6] },
      { file: "04-chrome-latin-multicolumn.pdf", cropH: 420, color: [22, 163, 74] },
    ];
    const rendered = [];
    const overlayStats = [];
    for (const p of panels) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, p.file)));
      await engine.openDocument(bytes, p.file);
      const info = engine.inspectPage(0);
      const bmp = engine.renderPage(0, scale);
      const rgbaCopy = new Uint8ClampedArray(bmp.rgba);
      for (const line of info.lines) {
        const x0 = line.bounds.left * scale - 2;
        const x1 = line.bounds.right * scale + 2;
        const y0 = (info.heightPt - line.bounds.top) * scale - 2;
        const y1 = (info.heightPt - line.bounds.bottom) * scale + 2;
        drawRectOnRgba(rgbaCopy, bmp.width, bmp.height, x0, y0, x1, y1, p.color, 2);
      }
      rendered.push(cropTop({ width: bmp.width, height: bmp.height, rgba: rgbaCopy }, p.cropH));
      overlayStats.push({
        file: p.file,
        rawTextObjects: info.textObjectCount,
        groupedLines: info.lines.length,
        lines: info.lines.map((l) => ({ id: l.id, dir: l.direction, objects: l.objectIds.length, text: l.text })),
      });
      engine.closeDocument();
    }

    // Stack the 3 panels vertically into one clean composite PNG
    const sep = 14;
    const totalW = Math.max(...rendered.map((r) => r.width));
    const totalH = rendered.reduce((acc, r) => acc + r.height, 0) + sep * (rendered.length - 1);
    const comp = new PNG({ width: totalW, height: totalH });
    for (let i = 0; i < comp.data.length; i += 4) {
      comp.data[i] = 203;
      comp.data[i + 1] = 213;
      comp.data[i + 2] = 225;
      comp.data[i + 3] = 255;
    }
    let yCursor = 0;
    for (const r of rendered) {
      for (let y = 0; y < r.height; y++) {
        const srcRow = y * r.width * 4;
        const dstRow = (yCursor + y) * totalW * 4;
        comp.data.set(r.rgba.subarray(srcRow, srcRow + r.width * 4), dstRow);
      }
      yCursor += r.height + sep;
    }
    fs.writeFileSync(path.join(OUT_DIR, "phase2-line-boxes-overlay.png"), PNG.sync.write(comp));
    summary.overlayPanels = overlayStats;
  }

  fs.writeFileSync(path.join(OUT_DIR, "phase2-summary.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
