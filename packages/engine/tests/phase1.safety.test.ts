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
    family: "Liberation Serif Bold",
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

function countChangedPixels(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (
      Math.abs(a[i]! - b[i]!) > 3 ||
      Math.abs(a[i + 1]! - b[i + 1]!) > 3 ||
      Math.abs(a[i + 2]! - b[i + 2]!) > 3
    ) {
      diff++;
    }
  }
  return diff;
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

async function extractTextPdfJs(bytes: Uint8Array, password?: string): Promise<string> {
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(bytes),
    password: password || undefined,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
  } finally {
    await task.destroy();
  }
}

describe("Phase 1 — Never Break a File (Pre-Edit Shaping Gate, Post-Edit Render Verify, Rollback & Refusals)", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("refuses edits when chosen font lacks shaped glyphs (missing-glyph / .notdef pre-check) with 0 pixel change", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "05-chrome-latin-table.pdf")));
    await engine.openDocument(bytes, "05-chrome-latin-table.pdf");

    const beforeBmp = engine.renderPage(0, 1.5);
    const cell = engine.inspectPage(0).textObjects.find((o) => o.text.includes("Cloud Hosting"));
    expect(cell).toBeDefined();

    // Symbol absent from Liberation Sans / embedded subset (Gothic/Deseret U+10437)
    await expect(engine.editText(0, cell!.id, "Cloud 𐐷 Hosting")).rejects.toThrow(/glyph|not supported|cannot/i);

    const afterBmp = engine.renderPage(0, 1.5);
    expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba)).toBe(0);
    expect(engine.canUndo()).toBe(false);
    expect(engine.inspectPage(0).textObjects.find((o) => o.id === cell!.id)?.text).toContain("Cloud Hosting");
  });

  it("disables and refuses unsupported complex scripts (Urdu, Nastaliq, Arabic, Hindi, Chinese) without damaging pixels", async () => {
    loadProductionFallbackFonts(engine);
    const scriptFiles = [
      { file: "07-chrome-urdu-naskh.pdf", replacement: "نیا معاہدہ" },
      { file: "08-chrome-urdu-nastaliq.pdf", replacement: "نیا اعلامیہ" },
      { file: "10-libreoffice-urdu-naskh.pdf", replacement: "یہ دستاویز کامیابی سے ترمیم کر دی گئی ہے۔" },
      { file: "14-chrome-arabic-naskh.pdf", replacement: "تم تحديث النص العربي." },
      { file: "19-chrome-hindi-sans.pdf", replacement: "हिंदी दस्तावेज़ का सटीक संपादन।" },
      { file: "24-chrome-chinese-simplified.pdf", replacement: "中文文档现已支持离线保存。" },
      { file: "27-libreoffice-chinese-docx.pdf", replacement: "简体中文测试。" },
    ];

    for (const item of scriptFiles) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, item.file)));
      await engine.openDocument(bytes, item.file);
      const pageInfo = engine.inspectPage(0);
      const beforeBmp = engine.renderPage(0, 1.25);

      const target = pageInfo.textObjects.find((o) => o.text.trim().length > 0);
      expect(target, `Target object missing in ${item.file}`).toBeDefined();
      expect(target!.editable, `${item.file} target should be marked editable=false`).toBe(false);
      expect(target!.disabledReason, `${item.file} must explain why editing is disabled`).toBeTruthy();

      await expect(engine.editText(0, target!.id, item.replacement)).rejects.toThrow();

      const afterBmp = engine.renderPage(0, 1.25);
      expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba), `${item.file} pixels altered on refusal`).toBe(0);
      expect(engine.canUndo()).toBe(false);
      engine.closeDocument();
    }
  });

  it("refuses kerning-split fragmented Latin lines instead of overlapping old and new text", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "02-chrome-latin-subset.pdf")));
    await engine.openDocument(bytes, "02-chrome-latin-subset.pdf");

    const pageInfo = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, 1.5);
    const fragmented = pageInfo.textObjects.find((o) => o.text.includes("otal fee due"));
    expect(fragmented).toBeDefined();
    expect(fragmented!.editable).toBe(false);
    expect(fragmented!.disabledCode).toBe("FRAGMENTED_LINE");

    await expect(
      engine.editText(0, fragmented!.id, "Adjusted Quota Zone fee: $9,840 before closing time."),
    ).rejects.toThrow(/split|fragment|multiple objects/i);

    const afterBmp = engine.renderPage(0, 1.5);
    expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba)).toBe(0);
    expect(engine.canUndo()).toBe(false);
  });

  it("rolls back automatically when an edit overflows the page margin (wrapped paragraph without reflow)", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(bytes, "01-chrome-audit-suite.pdf");

    const beforeInfo = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, 1.5);
    const paraBand = getBandObjects(beforeInfo, "[5] WRAPPED PARAGRAPH");
    expect(paraBand.length).toBe(4);
    const line1 = paraBand[0]!;

    const overflowText =
      "When a team member significantly expands and revises an existing paragraph inside a printed quarterly report, the PDF editor must automatically reflow every remaining word across lines cleanly.";

    await expect(engine.editText(0, line1.id, overflowText)).rejects.toThrow(/margin|overflow|reflow|rolled back/i);

    // Rolled back cleanly: rendered pixels identical, original text intact, undo stack untouched!
    const afterBmp = engine.renderPage(0, 1.5);
    expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba)).toBe(0);
    expect(engine.canUndo()).toBe(false);
    const extracted = await extractTextPdfJs(engine.saveDocument());
    expect(extracted).toContain("When a user revises an existing paragraph");
    expect(extracted).not.toContain("significantly expands");
  });

  it("rolls back automatically when edited text collides with a neighboring column object", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "04-chrome-latin-multicolumn.pdf")));
    await engine.openDocument(bytes, "04-chrome-latin-multicolumn.pdf");

    const beforeBmp = engine.renderPage(0, 1.5);
    const leftHeading = engine.inspectPage(0).textObjects.find((o) => o.text.includes("North Branch Update"));
    expect(leftHeading).toBeDefined();

    // Very long replacement that shoots right across the column gutter into "South Branch Update"
    await expect(
      engine.editText(
        0,
        leftHeading!.id,
        "North Branch Comprehensive Regional Logistics Update Expanding Across The Column Gutter",
      ),
    ).rejects.toThrow(/overlap|collide|rolled back/i);

    const afterBmp = engine.renderPage(0, 1.5);
    expect(countChangedPixels(beforeBmp.rgba, afterBmp.rgba)).toBe(0);
    expect(engine.canUndo()).toBe(false);
  });

  it("refuses editing on owner-restricted (modify=none), unconfirmed digitally signed, and legacy non-Unicode Urdu PDFs", async () => {
    loadProductionFallbackFonts(engine);

    // 1. Owner-restricted modify=none
    const restrictedBytes = new Uint8Array(
      fs.readFileSync(path.join(CORPUS_DIR, "43-password-owner-restricted.pdf")),
    );
    const restrictedSummary = await engine.openDocument(restrictedBytes, "43-password-owner-restricted.pdf");
    expect(restrictedSummary.canModify).toBe(false);
    const restrictedBefore = engine.renderPage(0, 1.5);
    const restrictedTarget = engine.inspectPage(0).textObjects[0]!;
    expect(restrictedTarget.editable).toBe(false);
    await expect(engine.editText(0, restrictedTarget.id, "Modified Title")).rejects.toThrow(/permission|read-only|restrict/i);
    expect(countChangedPixels(restrictedBefore.rgba, engine.renderPage(0, 1.5).rgba)).toBe(0);
    engine.closeDocument();

    // 2. Digitally signed PDF (refused by default until user confirms allowSignedEdit)
    const signedBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "40-signed-latin-pkcs7.pdf")));
    await engine.openDocument(signedBytes, "40-signed-latin-pkcs7.pdf");
    const signedBefore = engine.renderPage(0, 1.5);
    const signedTarget = engine.inspectPage(0).textObjects.find((o) => o.text.includes("INTERNAL MEMORANDUM"))!;
    await expect(engine.editText(0, signedTarget.id, "EDITED MEMORANDUM")).rejects.toThrow(/signature|signed/i);
    expect(countChangedPixels(signedBefore.rgba, engine.renderPage(0, 1.5).rgba)).toBe(0);
    engine.closeDocument();

    // 3. Legacy non-Unicode Urdu PDFs (both stripped ToUnicode and InPage-style ASCII CMap)
    for (const legacyFile of ["45-legacy-urdu-no-tounicode.pdf", "50-legacy-urdu-ascii-cmap.pdf"]) {
      const legacyBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, legacyFile)));
      await engine.openDocument(legacyBytes, legacyFile);
      const beforeBmp = engine.renderPage(0, 1.25);
      const target = engine.inspectPage(0).textObjects[0]!;
      expect(target.editable, `${legacyFile} must be marked editable=false`).toBe(false);
      await expect(engine.editText(0, target.id, "Edited Text")).rejects.toThrow();
      expect(countChangedPixels(beforeBmp.rgba, engine.renderPage(0, 1.25).rgba)).toBe(0);
      engine.closeDocument();
    }
  });

  it("Phase 1 Exit Gate: across ALL 50 corpus PDFs, NO file is visibly damaged whether edited or refused", async () => {
    loadProductionFallbackFonts(engine);
    const manifest = JSON.parse(fs.readFileSync(path.join(CORPUS_DIR, "manifest.json"), "utf8")) as {
      files: Array<{
        id: string;
        file: string;
        category: string;
        password?: string;
        auditCases: Array<{
          label: string;
          replacementText: string;
          matchHint?: string;
          anchorLabel?: string;
          nextAnchorLabel?: string;
        }>;
      }>;
    };

    let cleanEdits = 0;
    let cleanRefusals = 0;

    for (const entry of manifest.files) {
      if (entry.category === "scan") continue;
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, entry.file)));
      for (const ac of entry.auditCases) {
        if (!ac.replacementText) continue;
        await engine.openDocument(bytes, entry.file, entry.password ?? "");
        const beforeInfo = engine.inspectPage(0);
        const beforeBmp = engine.renderPage(0, 1.25, { captureBaseline: true });

        let target: EditableTextObject | undefined;
        if (ac.anchorLabel) {
          const band = getBandObjects(beforeInfo, ac.anchorLabel, ac.nextAnchorLabel);
          target = band.find((o) => o.text.trim() === "۔") ?? band[0];
        }
        if (!target && ac.matchHint) {
          target = beforeInfo.textObjects.find((o) => o.text.includes(ac.matchHint!));
        }
        if (!target) {
          target = beforeInfo.textObjects[0];
        }
        expect(target, `Missing target in ${entry.file}`).toBeDefined();

        let succeeded = false;
        let resolvedFontName = "";
        let updatedBounds: PdfRect | null = null;
        try {
          const res = await engine.editText(0, target!.id, ac.replacementText, { baselineScale: 1.25 });
          succeeded = true;
          resolvedFontName = res.fontReport.resolvedFontName;
          updatedBounds = res.updatedBounds;
        } catch {
          succeeded = false;
        }

        const afterBmp = engine.renderPage(0, 1.25);
        if (!succeeded) {
          // Refused -> MUST be pixel-identical to before (zero visible damage!)
          cleanRefusals++;
          expect(
            countChangedPixels(beforeBmp.rgba, afterBmp.rgba),
            `Refused edit left visual damage in ${entry.file} (${ac.label})`,
          ).toBe(0);
        } else {
          // Succeeded -> MUST have zero tofu boxes, zero new overlap, zero margin overflow, zero outside drift
          cleanEdits++;
          const fontBytes = FONT_BYTES_BY_NAME.get(resolvedFontName);
          if (fontBytes) {
            const notdef = shapeWithHarfBuzz(ac.replacementText.replace(/\s+/g, ""), fontBytes).glyphs.filter(
              (g) => g.glyphId === 0,
            ).length;
            expect(notdef, `Tofu boxes printed in ${entry.file} (${ac.label})`).toBe(0);
          }
          const diff = engine.computePageDiff(0, 1.25);
          expect(diff.passed, `Outside-ROI drift in ${entry.file} (${ac.label})`).toBe(true);
          expect(diff.changedInsideRoiPixels, `Edit produced no visual change in ${entry.file}`).toBeGreaterThan(0);

          const afterInfo = engine.inspectPage(0);
          const updatedObj = afterInfo.textObjects.find((o) => o.id === target!.id);
          expect(updatedObj, `Edited object disappeared in ${entry.file}`).toBeDefined();
          expect(updatedBounds!.right, `Margin overflow in ${entry.file}`).toBeLessThanOrEqual(beforeInfo.widthPt - 4);
          const preExistingOverlaps = new Set(
            beforeInfo.textObjects
              .filter((o) => o.id !== target!.id && rectsOverlap(target!.bounds, o.bounds))
              .map((o) => o.id),
          );
          const newOverlaps = afterInfo.textObjects.filter(
            (o) => o.id !== updatedObj!.id && !preExistingOverlaps.has(o.id) && rectsOverlap(updatedObj!.bounds, o.bounds),
          );
          expect(newOverlaps.length, `Overlap created in ${entry.file} (${ac.label})`).toBe(0);
        }

        engine.closeDocument();
      }
    }

    // Sanity check: some clean Latin edits succeeded AND unsupported cases refused cleanly
    expect(cleanEdits).toBeGreaterThanOrEqual(8);
    expect(cleanRefusals).toBeGreaterThanOrEqual(30);
  }, 60_000);
});
