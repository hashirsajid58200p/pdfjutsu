import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { PdfJutsuEngine, shapeWithHarfBuzz } from "../src/index.js";
import type { EditableTextObject, PdfRect } from "@pdfjutsu/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORPUS_DIR = path.resolve(__dirname, "../../../fixtures/corpus");
const FONTS_DIR = path.resolve(__dirname, "../fonts");

const FALLBACK_FONTS: Record<
  string,
  { name: string; family: string; weight: number; italic: boolean; bytes: Uint8Array }
> = {
  sans: {
    name: "Liberation Sans",
    family: "Liberation Sans",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Regular.ttf"))),
  },
  "sans-bold": {
    name: "Liberation Sans Bold",
    family: "Liberation Sans",
    weight: 700,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Bold.ttf"))),
  },
  serif: {
    name: "Liberation Serif",
    family: "Liberation Serif",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSerif-Regular.ttf"))),
  },
  "serif-bold": {
    name: "Liberation Serif Bold",
    family: "Liberation Serif",
    weight: 700,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSerif-Bold.ttf"))),
  },
  mono: {
    name: "Liberation Mono",
    family: "Liberation Mono",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationMono-Regular.ttf"))),
  },
  arabic: {
    name: "Noto Naskh Arabic",
    family: "Noto Naskh Arabic",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNaskhArabic-Regular.ttf"))),
  },
  urdu: {
    name: "Noto Nastaliq Urdu",
    family: "Noto Nastaliq Urdu",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNastaliqUrdu-Regular.ttf"))),
  },
};

const FONT_BYTES_BY_NAME = new Map<string, Uint8Array>(
  Object.values(FALLBACK_FONTS).map((f) => [f.name, f.bytes]),
);

function loadProductionFallbackFonts(engine: PdfJutsuEngine): void {
  for (const [key, font] of Object.entries(FALLBACK_FONTS)) {
    engine.registerFallbackFont(key, font);
  }
}

function rectsOverlap(a: PdfRect, b: PdfRect): boolean {
  return !(a.right <= b.left || b.right <= a.left || a.top <= b.bottom || b.top <= a.bottom);
}

function getBandObjects(
  pageInfo: ReturnType<PdfJutsuEngine["inspectPage"]>,
  topAnchor: string,
  bottomAnchor?: string,
): EditableTextObject[] {
  const norm = (s: string) => s.replace(/\s+/g, "").toUpperCase();
  const topLine = pageInfo.lines.find((l) => norm(l.text).includes(norm(topAnchor)));
  const botLine = bottomAnchor
    ? pageInfo.lines.find((l) => norm(l.text).includes(norm(bottomAnchor)))
    : undefined;
  if (!topLine) return [];
  const maxY = topLine.bounds.bottom - 1;
  const minY = botLine ? botLine.bounds.top + 1 : 0;
  return pageInfo.textObjects.filter((o) => o.bounds.top <= maxY + 4 && o.bounds.bottom >= minY - 4);
}

function countMissingGlyphs(text: string, fontName: string): number {
  const bytes = FONT_BYTES_BY_NAME.get(fontName);
  if (!bytes) return 0;
  const nonSpace = text.replace(/\s+/g, "");
  if (!nonSpace) return 0;
  return shapeWithHarfBuzz(nonSpace, bytes).glyphs.filter((g) => g.glyphId === 0).length;
}

async function extractTextViaPdfJs(bytes: Uint8Array): Promise<string> {
  const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
  } finally {
    await task.destroy();
  }
}

function countChangedPixels(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (
      Math.abs(a[i]! - b[i]!) > 4 ||
      Math.abs(a[i + 1]! - b[i + 1]!) > 4 ||
      Math.abs(a[i + 2]! - b[i + 2]!) > 4
    ) {
      diff++;
    }
  }
  return diff;
}

/**
 * Phase 0 Baseline Tests — Real Chromium & LibreOffice Corpus (`fixtures/corpus/`).
 *
 * Per the Phase 0 Exit Criterion ("every failure in the audit table is a failing test"),
 * tests marked against broken capabilities are EXPECTED TO FAIL today until Phases 1-4
 * implement safe refusal/rollback, line & paragraph grouping, HarfBuzz CID glyph writing,
 * and Devanagari/CJK font loading.
 *
 * Every assertion verifies rendered pixels, HarfBuzz `.notdef` glyph IDs, object cleanup,
 * and re-extracted Unicode text — never trusting `editText()` returning without error.
 */
describe("Phase 0 Baseline — Real Chromium & Multi-Script Audit Failures", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("corpus manifest contains at least 40 shareable PDFs across required categories", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(CORPUS_DIR, "manifest.json"), "utf8"),
    ) as { totalFiles: number; files: Array<{ file: string; category: string; isLegacyNonUnicode: boolean }> };

    expect(manifest.totalFiles).toBeGreaterThanOrEqual(40);
    for (const f of manifest.files) {
      expect(fs.existsSync(path.join(CORPUS_DIR, f.file))).toBe(true);
    }
    const categories = new Set(manifest.files.map((f) => f.category));
    for (const required of [
      "latin",
      "urdu-naskh",
      "urdu-nastaliq",
      "arabic",
      "hindi",
      "chinese",
      "bidi",
      "table",
      "form",
      "scan",
      "signed",
      "password",
      "legacy-non-unicode-urdu",
    ]) {
      expect(categories.has(required)).toBe(true);
    }
    expect(manifest.files.filter((f) => f.isLegacyNonUnicode).length).toBeGreaterThanOrEqual(2);
  });

  it("[Audit Row 1] Chromium English subset line detects missing '9' and 'A' and edits without glyph damage", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const pageInfo = engine.inspectPage(0);
    const target = pageInfo.textObjects.find((o) => o.text.includes("Quarterly budget review"));
    expect(target).toBeDefined();

    const replacement = "Annual budget review for northern depot: $9,400 due on 19 May 2026.";
    const res = await engine.editText(0, target!.id, replacement);

    expect(res.fontReport.wasSubsetMiss).toBe(true);
    expect(res.fontReport.missingChars).toEqual(expect.arrayContaining(["A", "9"]));
    expect(countMissingGlyphs(replacement, res.fontReport.resolvedFontName)).toBe(0);

    const extracted = await extractTextViaPdfJs(engine.saveDocument());
    expect(extracted).toContain("Annual budget review");
    expect(extracted).toContain("$9,400");
    expect(extracted).not.toContain("Quarterly budget review");
  });

  it("[Audit Row 2 — EXPECTED FAIL] Chromium Urdu sentence edit removes ALL original objects so old and new sentences do not coexist", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const urduBand = getBandObjects(beforeInfo, "[2] URDU SENTENCE", "[3] HINDI LINE");
    expect(urduBand.length).toBeGreaterThan(20);

    const clickedObj = urduBand.find((o) => o.text.trim() === "۔") ?? urduBand[0]!;
    const replacement = "اردو دستاویز کی درست تبدیلی مکمل ہوگئی ہے۔";
    await engine.editText(0, clickedObj.id, replacement);

    const afterInfo = engine.inspectPage(0);
    const afterBand = getBandObjects(afterInfo, "[2] URDU SENTENCE", "[3] HINDI LINE");
    // All original fragmented objects from the old sentence must be gone (no leftover glyphs!)
    const leftoverOldObjects = afterBand.filter((o) => o.id !== clickedObj.id);
    expect(leftoverOldObjects.length).toBe(0);

    // Re-extracted Unicode text must contain new Urdu sentence in standard Unicode (not Presentation Forms)
    // and must NOT still contain the old sentence ("پاکستان")
    const extracted = await extractTextViaPdfJs(engine.saveDocument());
    expect(extracted).not.toContain("پاکستان");
    expect(extracted).toContain("اردو");
    expect(/[\uFB50-\uFEFF]/.test(extracted)).toBe(false);
  });

  it("[Audit Row 2b — EXPECTED FAIL] Chromium Urdu Nastaliq edit preserves Nastaliq script and removes all fragmented objects", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "08-chrome-urdu-nastaliq.pdf")));
    await engine.openDocument(bytes, "08-chrome-urdu-nastaliq.pdf");

    const beforeInfo = engine.inspectPage(0);
    // Locate objects on the second Nastaliq sentence line (below heading)
    const headingTop = Math.max(...beforeInfo.textObjects.map((o) => o.bounds.top));
    const bodyLineObjs = beforeInfo.textObjects.filter(
      (o) => o.bounds.top < headingTop - 25 && o.bounds.top > headingTop - 85,
    );
    expect(bodyLineObjs.length).toBeGreaterThan(5);

    const clickedObj = bodyLineObjs.find((o) => o.text.trim() === "۔") ?? bodyLineObjs[0]!;
    const replacement = "سالانہ امتحانات کا نیا شیڈول یکم اپریل سے نافذ ہوگا۔";
    const res = await engine.editText(0, clickedObj.id, replacement);

    // Must not silently downgrade Nastaliq to Naskh!
    expect(res.fontReport.resolvedFontName).toMatch(/nastaliq/i);

    const afterInfo = engine.inspectPage(0);
    const leftoverInBand = afterInfo.textObjects.filter(
      (o) => o.id !== clickedObj.id && o.bounds.top < headingTop - 25 && o.bounds.top > headingTop - 85,
    );
    expect(leftoverInBand.length).toBe(0);
  });

  it("[Audit Row 3 — EXPECTED FAIL] Chromium Hindi Devanagari edit has zero .notdef tofu boxes and removes old text", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const hindiBand = getBandObjects(beforeInfo, "[3] HINDI LINE", "[4] CHINESE LINE");
    expect(hindiBand.length).toBeGreaterThan(20);

    const clickedObj = hindiBand[0]!;
    const replacement = "हिंदी दस्तावेज़ का सटीक संपादन अब पूरी तरह तैयार है।";
    const res = await engine.editText(0, clickedObj.id, replacement);

    // Must NOT print missing-glyph tofu boxes in Liberation Sans!
    expect(countMissingGlyphs(replacement, res.fontReport.resolvedFontName)).toBe(0);

    const afterInfo = engine.inspectPage(0);
    const afterBand = getBandObjects(afterInfo, "[3] HINDI LINE", "[4] CHINESE LINE");
    expect(afterBand.filter((o) => o.id !== clickedObj.id).length).toBe(0);

    const extracted = await extractTextViaPdfJs(engine.saveDocument());
    expect(extracted).toContain("हिंदी");
    expect(extracted).not.toContain("भारत");
  });

  it("[Audit Row 4 — EXPECTED FAIL] Chromium Simplified Chinese edit has zero .notdef tofu boxes and removes old text", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const zhBand = getBandObjects(beforeInfo, "[4] CHINESE LINE", "[5] WRAPPED PARAGRAPH");
    expect(zhBand.length).toBeGreaterThan(20);

    const clickedObj = zhBand[0]!;
    const replacement = "中文文档现已支持离线精准排版与无损保存。";
    const res = await engine.editText(0, clickedObj.id, replacement);

    expect(countMissingGlyphs(replacement, res.fontReport.resolvedFontName)).toBe(0);

    const afterInfo = engine.inspectPage(0);
    const afterBand = getBandObjects(afterInfo, "[4] CHINESE LINE", "[5] WRAPPED PARAGRAPH");
    expect(afterBand.filter((o) => o.id !== clickedObj.id).length).toBe(0);

    const extracted = await extractTextViaPdfJs(engine.saveDocument());
    expect(extracted).toContain("精准排版");
    expect(extracted).not.toContain("本地浏览器");
  });

  it("[Audit Row 5 — EXPECTED FAIL] Chromium 4-line wrapped paragraph reflows inside page margins instead of overflowing line 1", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const paraBand = getBandObjects(beforeInfo, "[5] WRAPPED PARAGRAPH");
    expect(paraBand.length).toBe(4);

    const line1 = paraBand[0]!;
    const longerReplacement =
      "When a team member significantly expands and revises an existing paragraph inside a printed quarterly report, the PDF editor must automatically reflow every remaining word across lines cleanly.";
    const res = await engine.editText(0, line1.id, longerReplacement);

    // Must wrap within the page right margin — NOT shoot to x=859pt off a 596pt A4 page!
    expect(res.updatedBounds.right).toBeLessThan(beforeInfo.widthPt - 24);
  });

  it("[Kerning-Split Latin — EXPECTED FAIL] Chromium kerning-split English line removes sibling fragments on edit", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "02-chrome-latin-subset.pdf")));
    await engine.openDocument(bytes, "02-chrome-latin-subset.pdf");

    const beforeInfo = engine.inspectPage(0);
    const seed = beforeInfo.textObjects.find((o) => o.text.includes("fee due")) ?? beforeInfo.textObjects.at(-1)!;
    const sameLineBefore = beforeInfo.textObjects.filter(
      (o) => Math.abs(o.bounds.bottom - seed.bounds.bottom) < 6,
    );
    expect(sameLineBefore.length).toBeGreaterThan(1);

    const res = await engine.editText(0, sameLineBefore[0]!.id, "Adjusted Quota Zone fee: $9,840 before closing time.");
    const afterInfo = engine.inspectPage(0);
    const updated = afterInfo.textObjects.find((o) => o.id === sameLineBefore[0]!.id)!;
    const overlaps = afterInfo.textObjects.filter(
      (o) => o.id !== updated.id && rectsOverlap(updated.bounds, o.bounds),
    );
    expect(overlaps.length).toBe(0);
    expect(res.updatedBounds.right).toBeLessThan(beforeInfo.widthPt - 10);
  });

  it("[Safety Gate — EXPECTED FAIL] Engine refuses or rolls back unsupported edits instead of returning ok=true on visibly damaged output", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, 1.5);
    const hindiBand = getBandObjects(beforeInfo, "[3] HINDI LINE", "[4] CHINESE LINE");
    expect(hindiBand.length).toBeGreaterThan(20);
    const hindiObj = hindiBand[0]!;

    // Until Devanagari font & multi-object line replacement exist, the engine MUST refuse
    // and keep the rendered page pixel-identical — NOT silently stamp tofu boxes!
    let editResult: Awaited<ReturnType<PdfJutsuEngine["editText"]>> | null = null;
    let refusalError: Error | null = null;
    try {
      editResult = await engine.editText(0, hindiObj.id, "हिंदी दस्तावेज़ का सटीक संपादन।");
    } catch (err) {
      refusalError = err instanceof Error ? err : new Error(String(err));
    }

    if (refusalError) {
      const afterBmp = engine.renderPage(0, 1.5);
      expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba)).toBe(0);
    } else {
      // Engine reported success — prove it did not print .notdef tofu boxes!
      expect(editResult).not.toBeNull();
      expect(
        countMissingGlyphs("हिंदी दस्तावेज़ का सटीक संपादन।", editResult!.fontReport.resolvedFontName),
      ).toBe(0);
    }
  });

  it("[BiDi Safety — EXPECTED FAIL] Mixed LTR-base + Urdu quote does not turn English letters into .notdef tofu boxes", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "29-chrome-bidi-ltr-base.pdf")));
    await engine.openDocument(bytes, "29-chrome-bidi-ltr-base.pdf");

    const pageInfo = engine.inspectPage(0);
    const target = pageInfo.textObjects.find((o) => o.text.includes("REG-402"))!;
    expect(target).toBeDefined();

    const replacement = 'The registry records the Urdu title "مرکزی کتب خانہ" alongside reference ID REG-905.';
    const res = await engine.editText(0, target.id, replacement);
    expect(countMissingGlyphs(replacement, res.fontReport.resolvedFontName)).toBe(0);
  });
});
