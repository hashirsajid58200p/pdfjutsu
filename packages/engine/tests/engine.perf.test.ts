import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  PdfJutsuEngine,
  clearHarfBuzzCache,
  comparePageBitmapsOutsideRoi,
  extractSupportedCodePoints,
  shapeWithHarfBuzz,
} from "../src/index.js";
import { composeTextMatrix, decomposeTextMatrix } from "../src/pdfium-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, "../../../fixtures/pdfs");
const FONTS_DIR = path.resolve(__dirname, "../fonts");

function loadFallbackFonts(engine: PdfJutsuEngine) {
  engine.registerFallbackFont("sans", {
    name: "Liberation Sans",
    family: "Liberation Sans",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Regular.ttf"))),
  });
}

describe("Engine Performance & Caching Suite", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("caches page inspections & performs selective per-page invalidation on edit", async () => {
    loadFallbackFonts(engine);
    const docA = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    const docB = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "02-canva-flyer.pdf")));
    await engine.openDocument(docA, "multi.pdf");
    await engine.mergePdf(docB);

    const p0First = engine.inspectPage(0);
    const p1First = engine.inspectPage(1);
    expect(engine.getPerformanceMetrics().cachedInspections).toBe(2);

    // Repeat read returns the exact cached object instance in ~0ms
    const p0Cached = engine.inspectPage(0);
    expect(p0Cached).toBe(p0First);
    expect(engine.getPerformanceMetrics().lastInspectMs).toBe(0);

    // Warm render cache for both pages
    engine.renderPage(0, 1.0);
    const p1Bmp = engine.renderPage(1, 1.0);
    expect(engine.getPerformanceMetrics().cachedRenders).toBe(2);

    // Editing page 0 must invalidate ONLY page 0 — page 1 stays cached!
    const target = p0First.textObjects.find((o) => o.text.includes("Quarterly Infrastructure"));
    expect(target).toBeDefined();
    await engine.editText(0, target!.id, "Q4 Infrastructure Fast Edit");

    expect(engine.inspectPage(1)).toBe(p1First);
    expect(engine.renderPage(1, 1.0)).toBe(p1Bmp);
    expect(engine.getPerformanceMetrics().lastRenderMs).toBe(0);
  });

  it("saveDocument clean fast-path returns valid PDF bytes without redundant serialization", async () => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "clean.pdf");
    const out1 = engine.saveDocument();
    const out2 = engine.saveDocument();
    expect(out1.byteLength).toBe(bytes.byteLength);
    expect(out2.byteLength).toBe(bytes.byteLength);
    expect(out1).toEqual(out2);
  });

  it("caches OpenType cmap tables in WeakMap and returns identical Set reference", () => {
    const fontBytes = new Uint8Array(
      fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Regular.ttf")),
    );
    const first = extractSupportedCodePoints(fontBytes);
    const second = extractSupportedCodePoints(fontBytes);
    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(first!.size).toBeGreaterThan(200);
  });

  it("comparePageBitmapsOutsideRoi handles 0, 1, and overlapping multi-ROIs accurately and fast", () => {
    const width = 1200;
    const height = 1600;
    const rgbaA = new Uint8ClampedArray(width * height * 4);
    rgbaA.fill(255);
    const rgbaB = new Uint8ClampedArray(rgbaA);

    // Paint one changed pixel inside ROI at (100, 100)
    const idx = (100 * width + 100) * 4;
    rgbaB[idx] = 0;
    rgbaB[idx + 1] = 0;
    rgbaB[idx + 2] = 0;

    const bmpA = { pageIndex: 0, width, height, scale: 1, rgba: rgbaA };
    const bmpB = { pageIndex: 0, width, height, scale: 1, rgba: rgbaB };

    // 0 ROIs: changed pixel counts as outside
    const zeroRoi = comparePageBitmapsOutsideRoi(bmpA, bmpB, height, [], { padPx: 0 });
    expect(zeroRoi.changedOutsideRoiPixels).toBe(1);
    expect(zeroRoi.changedInsideRoiPixels).toBe(0);
    expect(zeroRoi.outsideRoiPixels).toBe(width * height);

    // Overlapping multi-ROIs covering (100, 100): union area must not double count
    const t0 = performance.now();
    const multiRoi = comparePageBitmapsOutsideRoi(
      bmpA,
      bmpB,
      height,
      [
        { left: 90, bottom: height - 110, right: 110, top: height - 90 },
        { left: 95, bottom: height - 115, right: 120, top: height - 95 },
      ],
      { padPx: 0 },
    );
    const elapsedMs = performance.now() - t0;

    expect(multiRoi.changedOutsideRoiPixels).toBe(0);
    expect(multiRoi.changedInsideRoiPixels).toBe(1);
    expect(multiRoi.passed).toBe(true);
    // Exact union area:
    // y in [90..94] -> x in [90..110] (width 21, rows 5 = 105)
    // y in [95..110] -> x in [90..120] (width 31, rows 16 = 496)
    // y in [111..115] -> x in [95..120] (width 26, rows 5 = 130)
    // Total inside = 731
    expect(multiRoi.outsideRoiPixels).toBe(width * height - 731);
    expect(elapsedMs).toBeLessThan(150);
  });

  it("fast searchText, render, edit, diff, and metrics on a 60-page PDF", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 60; i++) {
      const p = doc.addPage([612, 792]);
      const text = i === 42 ? "NeedleTarget-2026 Unique Invoice Line" : `Regular report line page ${i + 1}`;
      p.drawText(text, { x: 54, y: 720, size: 12, font, color: rgb(0.1, 0.1, 0.12) });
    }
    const bigPdf = await doc.save();

    const t0 = performance.now();
    await engine.openDocument(bigPdf, "perf-60.pdf");

    const hits = engine.searchText("needletarget-2026");
    expect(hits.length).toBe(1);
    expect(hits[0]!.pageIndex).toBe(42);

    // Confirm non-matching pages weren't unnecessarily cached during search pre-check
    expect(engine.getPerformanceMetrics().cachedInspections).toBe(1);

    engine.renderPage(42, 1.0);
    await engine.editText(42, hits[0]!.objectId, "NeedleTarget-2026 Updated!");
    const diff = engine.computePageDiff(42, 1.0);
    expect(diff.passed).toBe(true);

    const metrics = engine.getPerformanceMetrics();
    expect(metrics.lastEditMs).toBeGreaterThanOrEqual(0);
    expect(metrics.lastDiffMs).toBeGreaterThanOrEqual(0);
    expect(performance.now() - t0).toBeLessThan(8_000);
  });

  it("handles a 200-page dense PDF (8,000 text runs) with pixel cap, non-polluting thumbnails, instant repeat search, and lazy save", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let p = 0; p < 200; p++) {
      const page = doc.addPage([612, 792]);
      for (let l = 0; l < 40; l++) {
        const txt =
          p === 175 && l === 20
            ? "TARGET-NEEDLE-2026 Financial Summary Line"
            : `Page ${p + 1} Row ${l + 1}: Quarterly revenue metrics for region ${(l % 4) + 1}`;
        page.drawText(txt, { x: 48, y: 740 - l * 16, size: 10, font, color: rgb(0.1, 0.1, 0.12) });
      }
    }
    const bigPdf = await doc.save();

    await engine.openDocument(bigPdf, "dense-200.pdf");

    // Extreme 5.0x zoom must stay capped at <= 4.5M pixels (~18 MB max)
    const mainBmp = engine.renderPage(0, 2.2, { captureBaseline: true });
    const extremeBmp = engine.renderPage(0, 5.0);
    expect(extremeBmp.width * extremeBmp.height).toBeLessThanOrEqual(4_550_000);
    expect(extremeBmp.rgba.byteLength).toBeLessThanOrEqual(19 * 1024 * 1024);

    // Thumbnails must NOT evict main render cache entries
    const rendersBeforeThumbs = engine.getPerformanceMetrics().cachedRenders;
    for (let t = 0; t < 25; t++) {
      engine.renderThumbnail(t, 0.22);
    }
    expect(engine.getPerformanceMetrics().cachedRenders).toBe(rendersBeforeThumbs);
    expect(engine.renderPage(0, 2.2)).toBe(mainBmp);

    // Cold search populates pageTextCache; warm repeat search across 200 pages must be blazing fast (< 20ms)
    const hitsCold = engine.searchText("target-needle-2026");
    expect(hitsCold.length).toBe(1);
    expect(hitsCold[0]!.pageIndex).toBe(175);

    const tWarmSearch = performance.now();
    const hitsWarm = engine.searchText("target-needle-2026");
    expect(hitsWarm.length).toBe(1);
    expect(performance.now() - tWarmSearch).toBeLessThan(20);

    // Lazy edit + 5x nudge must work cleanly without eager full-PDF serialization
    await engine.editText(175, hitsCold[0]!.objectId, "TARGET-NEEDLE-2026 UPDATED FAST", {
      baselineScale: 2.2,
    });
    for (let k = 0; k < 5; k++) {
      engine.moveObject(175, hitsCold[0]!.objectIndex, 2, 0);
    }

    const diff = engine.computePageDiff(175, 2.2);
    expect(diff.passed).toBe(true);

    const saved = engine.saveDocument();
    expect(saved.byteLength).toBeGreaterThan(bigPdf.byteLength * 0.5);

    // Undo / redo must still work seamlessly with lazy snapshots
    expect(engine.canUndo()).toBe(true);
    engine.undo();
    expect(engine.canRedo()).toBe(true);
    engine.redo();
  });

  it("uses instant O(1) delta undo/redo for moveObject and rotatePage", async () => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "delta-undo.pdf");
    const target = engine.inspectPage(0).textObjects[0]!;
    const origLeft = target.bounds.left;

    engine.moveObject(0, target.objectIndex, 18, -6);
    const moved = engine.inspectPage(0).textObjects.find((o) => o.objectIndex === target.objectIndex)!;
    expect(moved.bounds.left).toBeCloseTo(origLeft + 18, 0);

    const tUndoMove = performance.now();
    engine.undo();
    expect(performance.now() - tUndoMove).toBeLessThan(20);
    const undoneMove = engine.inspectPage(0).textObjects.find((o) => o.objectIndex === target.objectIndex)!;
    expect(undoneMove.bounds.left).toBeCloseTo(origLeft, 0);

    engine.redo();
    const redoneMove = engine.inspectPage(0).textObjects.find((o) => o.objectIndex === target.objectIndex)!;
    expect(redoneMove.bounds.left).toBeCloseTo(origLeft + 18, 0);

    // Rotate delta undo/redo
    expect(engine.rotatePage(0, 90)).toBe(90);
    engine.undo();
    expect(engine.inspectPage(0).rotation).toBe(0);
    engine.redo();
    expect(engine.inspectPage(0).rotation).toBe(90);
  });

  it("tracks Before/After Diff ROIs cleanly for moveObject and addOverlayText", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "roi-tracking.pdf");

    const target = engine.inspectPage(0).textObjects[0]!;
    engine.moveObject(0, target.objectIndex, 12, 0);
    const moveDiff = engine.computePageDiff(0, 1.5);
    expect(moveDiff.passed).toBe(true);
    expect(moveDiff.outsideDiffPercent).toBe(0);

    await engine.addOverlayText(0, "Overlay Note", 72, 200, 12);
    const overlayDiff = engine.computePageDiff(0, 1.5);
    expect(overlayDiff.passed).toBe(true);
    expect(overlayDiff.outsideDiffPercent).toBe(0);
  });

  it("caches HarfBuzz font/face handles for fast repeat RTL shaping and clears cleanly", () => {
    const arFont = new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNaskhArabic-Regular.ttf")));
    clearHarfBuzzCache();
    const first = shapeWithHarfBuzz("تجارتی رسید PKR 68,000", arFont);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      const r = shapeWithHarfBuzz("تجارتی رسید PKR 68,000", arFont);
      expect(r.glyphs.length).toBe(first.glyphs.length);
    }
    const avgMs = (performance.now() - t0) / 20;
    expect(avgMs).toBeLessThan(15);
    clearHarfBuzzCache();
  });

  it("rejects non-PDF bytes cleanly and preserves accurate visual fontSize on repeated Tier 1 resizes", async () => {
    await expect(engine.openDocument(new Uint8Array([1, 2, 3, 4, 5, 6]), "bad.pdf")).rejects.toThrow(
      /%PDF-/,
    );

    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "resize.pdf");
    const target = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Quarterly Infrastructure"))!;
    const s1 = Number((target.fontSize + 4).toFixed(1));
    const s2 = Number((s1 + 4).toFixed(1));

    await engine.editText(0, target.id, "Quarterly Infrastructure", { fontSize: s1 });
    const after1 = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Quarterly Infrastructure"))!;
    expect(after1.fontSize).toBeCloseTo(s1, 0);

    await engine.editText(0, after1.id, "Quarterly Infrastructure", { fontSize: s2 });
    const after2 = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Quarterly Infrastructure"))!;
    expect(after2.fontSize).toBeCloseTo(s2, 0);
  });

  it("decomposeTextMatrix and composeTextMatrix round-trip scale, horizontalScale, italic skew, and rotation", () => {
    const input = {
      scaleY: 14,
      horizontalScale: 1.15,
      skewX: 0.2126,
      rotationDeg: 30,
      e: 72,
      f: 650,
    };
    const m = composeTextMatrix(input);
    const out = decomposeTextMatrix(m);
    expect(out.scaleY).toBeCloseTo(14, 2);
    expect(out.horizontalScale).toBeCloseTo(1.15, 2);
    expect(out.skewX).toBeCloseTo(0.2126, 2);
    expect(out.rotationDeg).toBeCloseTo(30, 1);
    expect(m.e).toBe(72);
    expect(m.f).toBe(650);
  });

  it("supports bold, italic, outline renderMode, opacity alpha, rotationDeg, horizontalScale, and bundled font switching", async () => {
    loadFallbackFonts(engine);
    engine.registerFallbackFont("serif", {
      name: "Liberation Serif",
      family: "Liberation Serif",
      weight: 400,
      italic: false,
      bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSerif-Regular.ttf"))),
    });
    engine.registerFallbackFont("mono", {
      name: "Liberation Mono",
      family: "Liberation Mono",
      weight: 400,
      italic: false,
      bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationMono-Regular.ttf"))),
    });
    expect(engine.listFallbackFonts().length).toBeGreaterThanOrEqual(3);

    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "styles.pdf");
    const target = engine.inspectPage(0).textObjects.find((o) => o.text.includes("INTERNAL OPERATIONS MEMORANDUM"))!;

    // Synthetic bold + italic + alpha + rotation + horizontalScale on regular Tier 1 embedded font
    await engine.editText(0, target.id, "INTERNAL OPERATIONS MEMORANDUM", {
      bold: true,
      italic: true,
      fillColor: { r: 200, g: 50, b: 35, a: 128 },
      rotationDeg: 15,
      horizontalScale: 1.2,
    });
    const styled = engine.inspectPage(0).textObjects.find((o) => o.text.includes("INTERNAL OPERATIONS MEMORANDUM"))!;
    expect(styled.renderMode).toBe(2);
    expect(styled.isSyntheticItalic).toBe(true);
    expect(styled.fillColor.a).toBeCloseTo(128, -1);
    expect(styled.rotationDeg).toBeCloseTo(15, 0);
    expect(styled.horizontalScale).toBeCloseTo(1.2, 1);

    // Outline stroke mode + explicit bundled serif font switch
    const serifRes = await engine.editText(0, styled.id, "Serif Outline", {
      preferredFallbackKey: "serif",
      renderMode: 1,
    });
    expect(serifRes.fontReport.resolvedFontName).toContain("Liberation Serif");
    const outlined = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Serif Outline"))!;
    expect(outlined.renderMode).toBe(1);

    // Explicit bundled mono font switch
    const monoRes = await engine.editText(0, outlined.id, "Mono Code", {
      preferredFallbackKey: "mono",
      renderMode: 0,
    });
    expect(monoRes.fontReport.resolvedFontName).toContain("Liberation Mono");
    const monoObj = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Mono Code"))!;
    expect(monoObj.renderMode).toBe(0);
  });

  it("duplicates a text object at an offset and undoes cleanly", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "duplicate.pdf");

    const beforePage = engine.inspectPage(0);
    const origCount = beforePage.textObjects.length;
    const target = beforePage.textObjects.find((o) => o.text.includes("Quarterly Infrastructure"))!;

    const dup = await engine.duplicateTextObject(0, target.id, 0, -24);
    expect(dup.newText).toBe(target.text);
    const afterPage = engine.inspectPage(0);
    expect(afterPage.textObjects.length).toBe(origCount + 1);

    const created = afterPage.textObjects.find((o) => o.id === dup.objectId);
    expect(created).toBeDefined();
    expect(created!.bounds.bottom).toBeCloseTo(target.bounds.bottom - 24, 0);

    engine.undo();
    const undonePage = engine.inspectPage(0);
    expect(undonePage.textObjects.length).toBe(origCount);
  });
});
