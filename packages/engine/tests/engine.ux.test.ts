import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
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
}

describe("Web Studio UX Engine Upgrades", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("previewFontMatch detects subset miss read-only without mutating document or undo stack", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "05-invoice-subset.pdf")));
    await engine.openDocument(bytes, "05-invoice-subset.pdf");

    const page0 = engine.inspectPage(0);
    const totalObj = page0.textObjects.find((o) => o.text.includes("$2,400.00"));
    expect(totalObj).toBeDefined();

    const preview = await engine.previewFontMatch(0, totalObj!.id, "$2,850.00");
    expect(preview.wasSubsetMiss).toBe(true);
    expect(preview.missingChars).toContain("5");
    expect(preview.tier).toBe(4);
    expect(engine.canUndo()).toBe(false);

    // Original text must remain completely untouched
    const after = engine.inspectPage(0).textObjects.find((o) => o.id === totalObj!.id);
    expect(after?.text).toContain("$2,400.00");
  });

  it("editText applies custom fontSize and fillColor cleanly and remains undoable", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    await engine.openDocument(bytes, "01-word-business.pdf");

    const target = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Quarterly Infrastructure"));
    expect(target).toBeDefined();
    const origSize = target!.fontSize;
    const customSize = Number((origSize + 4).toFixed(1));
    const customColor = { r: 200, g: 50, b: 35, a: 255 };

    const res = await engine.editText(0, target!.id, "Q4 Infrastructure Plan", {
      fontSize: customSize,
      fillColor: customColor,
    });
    expect(res.fontSize).toBeCloseTo(customSize, 1);
    expect(res.fillColor).toEqual(customColor);

    const updated = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Q4 Infrastructure Plan"));
    expect(updated).toBeDefined();
    expect(updated!.fillColor.r).toBe(200);
    expect(updated!.fillColor.g).toBe(50);
    expect(updated!.fillColor.b).toBe(35);

    expect(engine.canUndo()).toBe(true);
    engine.undo();
    const reverted = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Quarterly Infrastructure"));
    expect(reverted).toBeDefined();
  });

  it("computePageDiff and getBaselineBitmap work accurately at a different zoom scale after editing", async () => {
    loadFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "05-invoice-subset.pdf")));
    await engine.openDocument(bytes, "05-invoice-subset.pdf");

    const totalObj = engine.inspectPage(0).textObjects.find((o) => o.text.includes("$2,400.00"));
    expect(totalObj).toBeDefined();

    // Edit at scale 1.5
    await engine.editText(0, totalObj!.id, "$2,850.00", { baselineScale: 1.5 });

    // Query baseline & diff at a brand-new zoom scale (2.0)
    const baseline2x = engine.getBaselineBitmap(0, 2.0);
    expect(baseline2x).not.toBeNull();
    expect(baseline2x!.scale).toBe(2.0);

    const diff2x = engine.computePageDiff(0, 2.0);
    expect(diff2x.changedInsideRoiPixels).toBeGreaterThan(0);
    expect(diff2x.outsideDiffPercent).toBe(0);
    expect(diff2x.passed).toBe(true);
  });

  it("searchText finds matching text objects across multiple pages", async () => {
    const docA = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "01-word-business.pdf")));
    const docB = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "02-canva-flyer.pdf")));

    await engine.openDocument(docA, "multi.pdf");
    await engine.mergePdf(docB);

    const hitsPage0 = engine.searchText("quarterly");
    expect(hitsPage0.length).toBeGreaterThan(0);
    expect(hitsPage0.every((h) => h.pageIndex === 0)).toBe(true);

    const hitsPage1 = engine.searchText("autumn print");
    expect(hitsPage1.length).toBeGreaterThan(0);
    expect(hitsPage1.every((h) => h.pageIndex === 1)).toBe(true);

    expect(engine.searchText("   ")).toEqual([]);
    expect(engine.searchText("nonexistent-xyz-token")).toEqual([]);
  });
});
