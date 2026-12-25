import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { PdfJutsuEngine } from "../src/index.js";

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
  engine.registerFallbackFont("sans-bold", {
    name: "Liberation Sans Bold",
    family: "Liberation Sans",
    weight: 700,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Bold.ttf"))),
  });
  engine.registerFallbackFont("serif", {
    name: "Liberation Serif",
    family: "Liberation Serif",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSerif-Regular.ttf"))),
  });
  engine.registerFallbackFont("serif-bold", {
    name: "Liberation Serif Bold",
    family: "Liberation Serif",
    weight: 700,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSerif-Bold.ttf"))),
  });
  engine.registerFallbackFont("mono", {
    name: "Liberation Mono",
    family: "Liberation Mono",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationMono-Regular.ttf"))),
  });
}

async function validateWithPdfJs(bytes: Uint8Array): Promise<{ numPages: number; text: string }> {
  const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const content = await page.getTextContent();
  const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
  const numPages = doc.numPages;
  await task.destroy();
  return { numPages, text };
}

describe("Phase 2 — Core PDF Engine, Honest 5-Tier Font Resolution & Zero Page Corruption", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  const latinFixtures = [
    {
      file: "01-word-business.pdf",
      matchText: "Quarterly Infrastructure",
      replacement: "Q4 Infrastructure & Font Audit",
    },
    {
      file: "02-canva-flyer.pdf",
      matchText: "Early Bird Pass",
      replacement: "Standard Pass: $55 USD — Workshop Kit",
    },
    {
      file: "03-latex-technical.pdf",
      matchText: "Introduction & Notation",
      replacement: "1. Introduction & Core Notation",
    },
    {
      file: "04-browser-print.pdf",
      matchText: "Monthly Uptime",
      replacement: "Quarterly Uptime & Latency Report",
    },
  ];

  for (const fx of latinFixtures) {
    it(`edits ${fx.file} in-place using Tier 1 embedded font with 0% outside-ROI pixel diff`, async () => {
      loadFallbackFonts(engine);
      const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, fx.file)));
      const summary = await engine.openDocument(bytes, fx.file);
      expect(summary.pageCount).toBe(1);

      const pageInfo = engine.inspectPage(0);
      const target = pageInfo.textObjects.find((o) => o.text.includes(fx.matchText));
      expect(target).toBeDefined();

      const res = await engine.editText(0, target!.id, fx.replacement);
      expect(res.fontReport.tier).toBe(1);
      expect(res.fontReport.isExactMatch).toBe(true);
      expect(res.fontReport.wasSubsetMiss).toBe(false);

      const diff = engine.computePageDiff(0, 1.5);
      expect(diff.changedOutsideRoiPixels).toBe(0);
      expect(diff.outsideDiffPercent).toBe(0);
      expect(diff.passed).toBe(true);

      const saved = engine.saveDocument();
      const pj = await validateWithPdfJs(saved);
      expect(pj.numPages).toBe(1);
      expect(pj.text).toContain(fx.replacement.slice(0, 12));
    });
  }

  it("detects subsetted embedded font miss on 05-invoice-subset.pdf and honestly reports Tier 4 / Tier 2 / Tier 5 without silent substitution", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "05-invoice-subset.pdf")));
    await engine.openDocument(bytes, "05-invoice-subset.pdf");

    const pageInfo = engine.inspectPage(0);
    const totalObj = pageInfo.textObjects.find((o) => o.text.includes("$2,400.00"));
    expect(totalObj).toBeDefined();

    // Edit introduces '5' which is absent from the bold subset! ('8' is in INV-2026-0418)
    const tier4Edit = await engine.editText(0, totalObj!.id, "$2,850.00");
    expect(tier4Edit.fontReport.wasSubsetMiss).toBe(true);
    expect(tier4Edit.fontReport.missingChars).toContain("5");
    expect(tier4Edit.fontReport.tier).toBe(4);
    expect(tier4Edit.fontReport.isExactMatch).toBe(false);
    expect(tier4Edit.fontReport.metricScaleWarning).toBeTruthy();

    const diff = engine.computePageDiff(0, 1.5);
    expect(diff.outsideDiffPercent).toBe(0);
    expect(diff.passed).toBe(true);

    const saved = engine.saveDocument();
    const pj = await validateWithPdfJs(saved);
    expect(pj.text).toContain("$2,850.00");

    // Verify Undo restores original "$2,400.00" and Redo brings back "$2,850.00"
    expect(engine.canUndo()).toBe(true);
    engine.undo();
    const afterUndo = engine.inspectPage(0);
    expect(afterUndo.textObjects.some((o) => o.text.includes("$2,400.00"))).toBe(true);

    expect(engine.canRedo()).toBe(true);
    engine.redo();
    const afterRedo = engine.inspectPage(0);
    expect(afterRedo.textObjects.some((o) => o.text.includes("$2,850.00"))).toBe(true);

    // Verify Tier 2 (Local OS FontAdapter) takes precedence over Tier 4 on a subsetted object
    engine.undo(); // revert back to original subsetted "$2,400.00"
    engine.setAdapters({
      fontAdapter: {
        async findLocalFont() {
          return {
            name: "OS-LiberationSans-Bold",
            family: "Liberation Sans",
            weight: 700,
            italic: false,
            tier: 2,
            bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Bold.ttf"))),
          };
        },
      },
    });
    const obj2 = engine.inspectPage(0).textObjects.find((o) => o.text.includes("$2,400.00"));
    const tier2Edit = await engine.editText(0, obj2!.id, "$3,950.00");
    expect(tier2Edit.fontReport.tier).toBe(2);
    expect(tier2Edit.fontReport.resolvedFontName).toBe("OS-LiberationSans-Bold");

    // Verify Tier 5 (User Uploaded Font) works cleanly when selected
    engine.registerUserFont({
      name: "CustomBrandSans",
      family: "CustomBrandSans",
      weight: 700,
      italic: false,
      bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Bold.ttf"))),
    });
    const obj3 = engine.inspectPage(0).textObjects.find((o) => o.text.includes("$3,950.00"));
    const tier5Edit = await engine.editText(0, obj3!.id, "$4,125.00", {
      preferredUserFontName: "CustomBrandSans",
    });
    expect(tier5Edit.fontReport.tier).toBe(5);
    expect(tier5Edit.fontReport.resolvedFontName).toBe("CustomBrandSans");

    engine.setAdapters({});
  });

  it("keeps two-column blocks separated in geometry-aware line grouping on 01-word-business.pdf", async () => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "01-word-business.pdf");
    const pageInfo = engine.inspectPage(0);
    const west = pageInfo.lines.find((l) => l.text.includes("West Region Status"));
    const east = pageInfo.lines.find((l) => l.text.includes("East Region Status"));
    expect(west).toBeDefined();
    expect(east).toBeDefined();
    expect(west!.id).not.toBe(east!.id);
    expect(west!.columnIndex).toBe(0);
    expect(east!.columnIndex).toBe(1);
  });

  it("supports page rotate, merge, reorder, extract, delete, and non-text object move/delete", async () => {
    const docA = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    const docB = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "02-canva-flyer.pdf")));

    await engine.openDocument(docA, "merged.pdf");
    const merged = await engine.mergePdf(docB);
    expect(merged.pageCount).toBe(2);

    const rot = engine.rotatePage(0, 90);
    expect(rot).toBe(90);

    const reordered = await engine.reorderPages([1, 0]);
    expect(reordered.pageCount).toBe(2);
    expect(engine.inspectPage(0).textObjects.some((o) => o.text.includes("AUTUMN PRINT"))).toBe(true);

    const extracted = await engine.extractPages([0]);
    const pjExtracted = await validateWithPdfJs(extracted);
    expect(pjExtracted.numPages).toBe(1);

    // Move and delete a vector path on the Canva flyer page
    const page0 = engine.inspectPage(0);
    const shape = page0.nonTextObjects[0];
    expect(shape).toBeDefined();
    const movedBounds = engine.moveObject(0, shape!.objectIndex, 10, -10);
    expect(movedBounds.left).toBeCloseTo(shape!.bounds.left + 10, 0);

    const deletedObj = engine.deleteObject(0, shape!.objectIndex);
    expect(deletedObj).toBe(true);

    const afterDeletePage = engine.deletePage(1);
    expect(afterDeletePage.pageCount).toBe(1);
  });
});
