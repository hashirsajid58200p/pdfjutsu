import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { PNG } from "pngjs";
import {
  LocalDraftStorageAdapter,
  PdfJutsuEngine,
  proposeSafeCopyFilename,
  shapeArabicContextualForms,
  shapeRtlText,
} from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, "../../../fixtures/pdfs");
const FONTS_DIR = path.resolve(__dirname, "../fonts");

function loadAllFallbackFonts(engine: PdfJutsuEngine) {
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
  engine.registerFallbackFont("arabic", {
    name: "Noto Naskh Arabic",
    family: "Noto Naskh Arabic",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNaskhArabic-Regular.ttf"))),
  });
  engine.registerFallbackFont("urdu", {
    name: "Noto Nastaliq Urdu",
    family: "Noto Nastaliq Urdu",
    weight: 400,
    italic: false,
    bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNastaliqUrdu-Regular.ttf"))),
  });
}

describe("Phase 3 — Urdu & Arabic HarfBuzz RTL Shaping + Real-World Edge-Case Hardening", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("shapes Urdu & Arabic text via HarfBuzz WASM with contextual joining, Lam-Alef ligatures, and intact LTR numbers/English", () => {
    const arFont = new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoNaskhArabic-Regular.ttf")));

    // Verify mandatory Lam-Alef ligature formation ("لا")
    const lamAlef = shapeArabicContextualForms("لاہور");
    expect(lamAlef.codePointAt(0)).toBe(0xfefb); // ISOLATED LAM WITH ALEF

    // Verify Urdu mixed BiDi string keeps LTR "PKR 52,500" unreversed while Urdu letters join
    const urduShaped = shapeRtlText("کل رقم: PKR 52,500 — پاکستان", arFont);
    expect(urduShaped.isRtl).toBe(true);
    expect(urduShaped.isUrdu).toBe(true);
    expect(urduShaped.harfBuzzGlyphs.length).toBeGreaterThan(15);
    expect(urduShaped.visualJoinedText).toContain("PKR 52,500");
    // Ensure Arabic/Urdu letters converted to contextual Presentation Forms (not bare disjointed 0x06xx)
    expect(/[\uFB50-\uFEFF]/.test(urduShaped.visualJoinedText)).toBe(true);

    // Verify Arabic with diacritics + inline English "PDFJutsu"
    const arabicShaped = shapeRtlText("يَدْعَمُ PDFJutsu اللُّغَةَ العَرَبِيَّةَ 2026", arFont);
    expect(arabicShaped.isRtl).toBe(true);
    expect(arabicShaped.harfBuzzGlyphs.length).toBeGreaterThan(20);
    expect(arabicShaped.visualJoinedText).toContain("PDFJutsu");
    expect(arabicShaped.visualJoinedText).toContain("2026");
  });

  it("edits 06-urdu-rtl.pdf & 07-arabic-rtl.pdf in-place with HarfBuzz shaping and 0% outside-ROI corruption", async () => {
    loadAllFallbackFonts(engine);

    // 1. Urdu fixture
    const urduBytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "06-urdu-rtl.pdf")));
    await engine.openDocument(urduBytes, "06-urdu-rtl.pdf");
    const urduPage = engine.inspectPage(0);
    const urduRtlObj = urduPage.textObjects.find((o) => o.isRtl);
    expect(urduRtlObj).toBeDefined();

    const urduEdit = await engine.editText(0, urduRtlObj!.id, "تجارتی رسید — PKR 68,000");
    expect(urduEdit.shapedWithHarfBuzz).toBe(true);
    const urduDiff = engine.computePageDiff(0, 1.5);
    expect(urduDiff.outsideDiffPercent).toBe(0);
    expect(urduDiff.changedInsideRoiPixels).toBeGreaterThan(20);
    expect(urduDiff.passed).toBe(true);

    // Render PNG buffer check (ensures valid RGBA raster output for visual inspection)
    const urduBmp = engine.renderPage(0, 1.5);
    const png = new PNG({ width: urduBmp.width, height: urduBmp.height });
    png.data.set(urduBmp.rgba);
    expect(PNG.sync.write(png).byteLength).toBeGreaterThan(10_000);

    // 2. Arabic fixture
    const arBytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "07-arabic-rtl.pdf")));
    await engine.openDocument(arBytes, "07-arabic-rtl.pdf");
    const arPage = engine.inspectPage(0);
    const arRtlObj = arPage.textObjects.find((o) => o.isRtl);
    expect(arRtlObj).toBeDefined();

    const arEdit = await engine.editText(0, arRtlObj!.id, "تَحْرِيرُ PDFJutsu بِدُونِ تَغْيِيرِ الخَطِّ");
    expect(arEdit.shapedWithHarfBuzz).toBe(true);
    const arDiff = engine.computePageDiff(0, 1.5);
    expect(arDiff.outsideDiffPercent).toBe(0);
    expect(arDiff.changedInsideRoiPixels).toBeGreaterThan(20);
    expect(arDiff.passed).toBe(true);
  });

  it("detects 08-scanned-image-only.pdf accurately and allows honest overlay text addition", async () => {
    loadAllFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "08-scanned-image-only.pdf")));
    const summary = await engine.openDocument(bytes, "08-scanned-image-only.pdf");
    expect(summary.scannedPages).toEqual([0]);

    const pageInfo = engine.inspectPage(0);
    expect(pageInfo.isScanned).toBe(true);
    expect(pageInfo.textObjectCount).toBe(0);
    expect(pageInfo.imageObjectCount).toBe(1);

    // Honest overlay mode adds crisp text on top of scanned page
    const overlay = await engine.addOverlayText(0, "Verified Scanned Receipt #402", 72, 680, 13);
    expect(overlay.newText).toBe("Verified Scanned Receipt #402");
    expect(engine.inspectPage(0).textObjectCount).toBe(1);
  });

  it("detects cryptographic signature on 09-digitally-signed.pdf and proposes safe copy filename", async () => {
    loadAllFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "09-digitally-signed.pdf")));
    const summary = await engine.openDocument(bytes, "agreement.pdf");
    expect(summary.hasDigitalSignature).toBe(true);
    expect(summary.signatures.length).toBe(1);
    expect(summary.signatures[0]!.subFilter).toContain("pkcs7");
    expect(summary.signatures[0]!.byteRange.length).toBe(4);
    expect(proposeSafeCopyFilename("agreement.pdf")).toBe("agreement-edited.pdf");
  });

  it("persists and recovers crash-safe drafts and cached Tier-3 open fonts via LocalDraftStorageAdapter", async () => {
    const storage = new LocalDraftStorageAdapter();
    const sampleBytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, "05-invoice-subset.pdf")));
    await storage.saveDraft("doc-1", sampleBytes, { fileName: "invoice.pdf", pageCount: 1 });
    const drafts = await storage.listDrafts();
    expect(drafts.length).toBe(1);
    expect(drafts[0]!.docId).toBe("doc-1");

    const loaded = await storage.loadDraft("doc-1");
    expect(loaded?.bytes.byteLength).toBe(sampleBytes.byteLength);

    // Test Tier 3 cached open font hit
    const sansBoldBytes = new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LiberationSans-Bold.ttf")));
    await storage.putCachedFont("liberation sans-bold", sansBoldBytes);
    engine.setAdapters({ storageAdapter: storage });
    await engine.openDocument(sampleBytes, "invoice.pdf");
    const totalObj = engine.inspectPage(0).textObjects.find((o) => o.text.includes("$2,400.00"));
    const tier3Edit = await engine.editText(0, totalObj!.id, "$5,550.00");
    expect(tier3Edit.fontReport.tier).toBe(3);
    expect(tier3Edit.fontReport.tierLabel).toBe("Cached Open Font");

    await storage.deleteDraft("doc-1");
    expect(await storage.loadDraft("doc-1")).toBeNull();
    engine.setAdapters({});
  });

  it("handles a 60-page large PDF stress test smoothly without WASM OOM or memory leaks", async () => {
    // Generate a real 60-page PDF in memory
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 60; i++) {
      const p = doc.addPage([612, 792]);
      p.drawText(`PDFJutsu Stress Benchmark — Page ${i + 1} of 60`, {
        x: 54,
        y: 720,
        size: 14,
        font,
        color: rgb(0.1, 0.1, 0.12),
      });
      p.drawText(`Deterministic line check for viewport eviction pass #${i + 1}`, {
        x: 54,
        y: 690,
        size: 10.5,
        font,
        color: rgb(0.25, 0.27, 0.3),
      });
    }
    const bigPdf = await doc.save();

    const startMs = Date.now();
    const summary = await engine.openDocument(bigPdf, "stress-60-pages.pdf");
    expect(summary.pageCount).toBe(60);

    // Render 25 distinct pages (exceeds MAX_CACHED_RENDERS=16 to exercise LRU eviction)
    for (let p = 0; p < 25; p++) {
      const bmp = engine.renderPage(p, 0.75);
      expect(bmp.width).toBeGreaterThan(400);
    }

    // Edit page 59 (last page) and save cleanly
    const lastPage = engine.inspectPage(59);
    expect(lastPage.textObjects.length).toBeGreaterThanOrEqual(2);
    const edit = await engine.editText(59, lastPage.textObjects[0]!.id, "PDFJutsu Stress Benchmark — Page 60 Edited");
    expect(edit.newText).toContain("Page 60 Edited");

    const saved = engine.saveDocument();
    expect(saved.byteLength).toBeGreaterThan(20_000);
    const elapsedMs = Date.now() - startMs;
    expect(elapsedMs).toBeLessThan(10_000);
  });
});
