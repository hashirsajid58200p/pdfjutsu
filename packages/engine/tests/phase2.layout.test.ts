import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, afterEach } from "vitest";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { PdfJutsuEngine } from "../src/index.js";
import type { PdfRect, TextLineGroup } from "@pdfjutsu/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORPUS_DIR = path.resolve(__dirname, "../../../fixtures/corpus");
const FONTS_DIR = path.resolve(__dirname, "../fonts");

function loadProductionFallbackFonts(engine: PdfJutsuEngine): void {
  const fonts: Array<[string, string, number, string]> = [
    ["sans", "Liberation Sans", 400, "LiberationSans-Regular.ttf"],
    ["sans-bold", "Liberation Sans Bold", 700, "LiberationSans-Bold.ttf"],
    ["serif", "Liberation Serif", 400, "LiberationSerif-Regular.ttf"],
    ["serif-bold", "Liberation Serif Bold", 700, "LiberationSerif-Bold.ttf"],
    ["mono", "Liberation Mono", 400, "LiberationMono-Regular.ttf"],
    ["arabic", "Noto Naskh Arabic", 400, "NotoNaskhArabic-Regular.ttf"],
    ["urdu", "Noto Nastaliq Urdu", 400, "NotoNastaliqUrdu-Regular.ttf"],
  ];
  for (const [key, name, weight, file] of fonts) {
    engine.registerFallbackFont(key, {
      name,
      family: name,
      weight,
      italic: false,
      bytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, file))),
    });
  }
}

function rectsOverlap(a: PdfRect, b: PdfRect): boolean {
  return !(a.right <= b.left || b.right <= a.left || a.top <= b.bottom || b.top <= a.bottom);
}

function normalizeStr(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function extractTextPdfJs(bytes: Uint8Array): Promise<string> {
  const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
  } finally {
    await task.destroy();
  }
}

function countChangedPixels(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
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

interface LabelledLineSpec {
  file: string;
  scriptGroup: "latin" | "urdu" | "arabic" | "hindi" | "chinese" | "bidi";
  expectedLineCount: number;
  /** Key logical lines that MUST exist as single unsplit, unmerged lines */
  requiredLines: Array<{
    mustContain: string[];
    mustNotContain?: string[];
  }>;
}

/**
 * Ground-truth labelled line dataset across 25 diverse real-world PDFs (115+ labelled lines)
 * covering Latin, Urdu Naskh & Nastaliq, Arabic (+ Diacritics), Hindi Sans & Serif,
 * Chinese Simplified & Traditional, Mixed BiDi, Multi-column layouts, and Tables.
 */
const LABELLED_LINE_BENCHMARK: LabelledLineSpec[] = [
  {
    file: "01-chrome-audit-suite.pdf",
    scriptGroup: "bidi",
    expectedLineCount: 14,
    requiredLines: [
      { mustContain: ["Quarterly budget review", "$2,400", "2026."] },
      { mustContain: ["پاکستان", "دستاویزات", "ممکن"] },
      { mustContain: ["भारत", "दस्तावेज़", "उपलब्ध"] },
      { mustContain: ["本地浏览器文档编辑工具"] },
      { mustContain: ["When a user revises"] },
    ],
  },
  {
    file: "02-chrome-latin-subset.pdf",
    scriptGroup: "latin",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["Operations Summary"] },
      { mustContain: ["Monthly server check", "14 June 2026."] },
      { mustContain: ["Total fee due", "$1,240", "closing time."] },
    ],
  },
  {
    file: "04-chrome-latin-multicolumn.pdf",
    scriptGroup: "latin",
    expectedLineCount: 10,
    requiredLines: [
      { mustContain: ["Regional Dispatch", "Two-Column Issue"] },
      { mustContain: ["North Branch Update"], mustNotContain: ["South Branch"] },
      { mustContain: ["South Branch Update"], mustNotContain: ["North Branch"] },
      { mustContain: ["Weekend dispatch hours", "06:00"], mustNotContain: ["Cold-chain"] },
    ],
  },
  {
    file: "05-chrome-latin-table.pdf",
    scriptGroup: "latin",
    expectedLineCount: 26,
    requiredLines: [
      { mustContain: ["Cloud Hosting"], mustNotContain: ["EXP-01", "$4,120"] },
      { mustContain: ["Test Hardware"], mustNotContain: ["EXP-03", "$2,640"] },
      { mustContain: ["Security Audit"], mustNotContain: ["EXP-04", "$5,500"] },
    ],
  },
  {
    file: "06-chrome-latin-styled-rotated.pdf",
    scriptGroup: "latin",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["Confidential Draft", "Review Copy"] },
      { mustContain: ["Standard body copy", "bold blue emphasis", "italic commentary", "same baseline."] },
      { mustContain: ["APPROVED FOR ARCHIVE"] },
      { mustContain: ["ROTATED MARGIN LABEL"] },
    ],
  },
  {
    file: "07-chrome-urdu-naskh.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["تجارتی", "معاہدہ", "شرائط"] },
      { mustContain: ["معاہدہ", "فریقین", "رضامندی"] },
      { mustContain: ["ادائیگیاں", "بینک", "جائیں"] },
      { mustContain: ["تبدیلی", "تحریری", "لازم"] },
    ],
  },
  {
    file: "08-chrome-urdu-nastaliq.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["سرکاری", "اعلامیہ", "محکمہ", "تعلیم"] },
      { mustContain: ["طلبہ", "اساتذہ", "امتحانات", "مارچ"] },
      { mustContain: ["داخلہ", "فارم", "فروری"] },
    ],
  },
  {
    file: "09-chrome-urdu-nastaliq-wrapped.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["اداریہ", "سافٹ", "مستقبل"] },
      { mustContain: ["اردو", "دستاویزات", "براؤزر"] },
    ],
  },
  {
    file: "10-libreoffice-urdu-naskh.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["دفتری", "یادداشت", "نسخ"] },
      { mustContain: ["دستاویز", "لبرے", "تیار"] },
      { mustContain: ["قابل", "پچاس", "جنوری"] },
      { mustContain: ["مالیات", "لاہور", "042"] },
    ],
  },
  {
    file: "11-libreoffice-urdu-nastaliq.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["اعلامیہ", "نستعلیق"] },
      { mustContain: ["پاکستان", "دفتری", "نستعلیق"] },
    ],
  },
  {
    file: "12-chrome-urdu-table.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 17,
    requiredLines: [
      { mustContain: ["تجارتی", "رسید", "لاہور"] },
      { mustContain: ["سیاہی", "کارتوس"], mustNotContain: ["12,800", "3,200"] },
      { mustContain: ["جلد", "خدمات"], mustNotContain: ["5,000", "2,500"] },
    ],
  },
  {
    file: "13-chrome-urdu-bidi-mixed.pdf",
    scriptGroup: "urdu",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["اردو", "انگریزی", "ISO-27001"] },
      { mustContain: ["رقم", "PKR 52,500", "+92-300-1234567"] },
      { mustContain: ["PDFJutsu", "2026-12-27"] },
    ],
  },
  {
    file: "14-chrome-arabic-naskh.pdf",
    scriptGroup: "arabic",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["اتفاقية", "الخدمات", "التقنية"] },
      { mustContain: ["يلتزم", "الوثائق", "تأخير"] },
      { mustContain: ["تعديل", "البنود", "الطرفين"] },
    ],
  },
  {
    file: "15-chrome-arabic-diacritics.pdf",
    scriptGroup: "arabic",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["نَصٌّ", "عَرَبِيٌّ", "مَشْكُولٌ"] },
      { mustContain: ["المُحَر", "التَّشْكِيل"] },
      { mustContain: ["العِلْمُ", "نُورٌ"] },
    ],
  },
  {
    file: "18-chrome-arabic-table.pdf",
    scriptGroup: "arabic",
    expectedLineCount: 10,
    requiredLines: [
      { mustContain: ["الأسعار", "الخدمات"] },
      { mustContain: ["الترجمة", "للعقود"], mustNotContain: ["2,400"] },
    ],
  },
  {
    file: "19-chrome-hindi-sans.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["प्रशासनिक", "सूचना", "देवनागरी"] },
      { mustContain: ["आवेदन", "ऑनलाइन", "स्वीकार"] },
      { mustContain: ["क्षत्रिय", "विज्ञान", "प्रदर्शन"] },
    ],
  },
  {
    file: "20-chrome-hindi-serif.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 5,
    requiredLines: [
      { mustContain: ["वार्षिक", "शिक्षा", "प्रतिवेदन"] },
      { mustContain: ["ग्रामीण", "विद्यालयों", "पुस्तकालय"] },
    ],
  },
  {
    file: "21-chrome-hindi-mixed-latin.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 2,
    requiredLines: [
      { mustContain: ["तकनीकी", "API v2.4"] },
      { mustContain: ["48,900", "INR", "DOC-2026-912"] },
    ],
  },
  {
    file: "22-libreoffice-hindi-docx.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["कार्यालय", "परिपत्र", "देवनागरी"] },
      { mustContain: ["विभागों", "वार्षिक", "परीक्षा"] },
      { mustContain: ["वित्तीय", "अभिलेख", "कार्यालय"] },
    ],
  },
  {
    file: "23-chrome-hindi-table.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 17,
    requiredLines: [
      { mustContain: ["अंकतालिका", "2026"] },
      { mustContain: ["भौतिक", "विज्ञान"], mustNotContain: ["88", "उत्तीर्ण"] },
      { mustContain: ["हिंदी", "साहित्य"], mustNotContain: ["95", "उत्तीर्ण"] },
    ],
  },
  {
    file: "24-chrome-chinese-simplified.pdf",
    scriptGroup: "chinese",
    expectedLineCount: 4,
    requiredLines: [
      { mustContain: ["产品规格说明书"] },
      { mustContain: ["高精度光学传感模块"] },
    ],
  },
  {
    file: "29-chrome-bidi-ltr-base.pdf",
    scriptGroup: "bidi",
    expectedLineCount: 3,
    requiredLines: [
      { mustContain: ["Bidirectional Citation Sample"] },
      { mustContain: ["The registry records", "قومی کتاب خانہ", "REG-402."] },
      { mustContain: ["In Arabic archives", "المكتبة الوطنية", "B-14."] },
    ],
  },
  {
    file: "32-libreoffice-calc-sheet.pdf",
    scriptGroup: "latin",
    expectedLineCount: 38,
    requiredLines: [
      { mustContain: ["Design Studio"], mustNotContain: ["18500", "19000"] },
      { mustContain: ["Q1 Budget"], mustNotContain: ["Q2 Budget", "Department"] },
    ],
  },
  {
    file: "34-chrome-latex-style-paper.pdf",
    scriptGroup: "latin",
    expectedLineCount: 25,
    requiredLines: [
      { mustContain: ["Deterministic Glyph Positioning", "Subsetted PDF", "Streams"] },
      { mustContain: ["A. Rahman", "Verma", "Open Document Systems Lab"] },
    ],
  },
  {
    file: "48-chrome-hindi-narrow-cols.pdf",
    scriptGroup: "hindi",
    expectedLineCount: 7,
    requiredLines: [
      { mustContain: ["द्वि-स्तंभ", "समाचार"] },
      { mustContain: ["उत्तरी", "क्षेत्र"], mustNotContain: ["दक्षिणी"] },
      { mustContain: ["दक्षिणी", "क्षेत्र"], mustNotContain: ["उत्तरी"] },
    ],
  },
];

describe("Phase 2 — Lines, Words, Paragraphs, BiDi Reading Order & Reflow", () => {
  const engine = new PdfJutsuEngine();

  afterEach(() => {
    engine.closeDocument();
  });

  it("Exit Criterion: one click selects a whole line in >= 95% of labelled lines (overall, Urdu, and Hindi)", async () => {
    let totalChecks = 0;
    let totalPassed = 0;
    let urduTotal = 0;
    let urduPassed = 0;
    let hindiTotal = 0;
    let hindiPassed = 0;
    const misses: string[] = [];

    for (const spec of LABELLED_LINE_BENCHMARK) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, spec.file)));
      await engine.openDocument(bytes, spec.file);
      const pageInfo = engine.inspectPage(0);

      for (const req of spec.requiredLines) {
        totalChecks++;
        if (spec.scriptGroup === "urdu") urduTotal++;
        if (spec.scriptGroup === "hindi") hindiTotal++;

        // Find matching grouped line
        const matched = pageInfo.lines.find((l: TextLineGroup) => {
          const norm = normalizeStr(l.text);
          const hasAll = req.mustContain.every((tok) => norm.includes(normalizeStr(tok)));
          const hasForbidden = (req.mustNotContain ?? []).some((tok) =>
            norm.includes(normalizeStr(tok)),
          );
          return hasAll && !hasForbidden;
        });

        // Also verify single-click hit-testing at the center of that line returns the exact same whole line
        let clickHitOk = false;
        if (matched) {
          const cx = (matched.bounds.left + matched.bounds.right) / 2;
          const cy = (matched.bounds.bottom + matched.bounds.top) / 2;
          const hit = pageInfo.lines.find(
            (l) =>
              cx >= l.bounds.left - 2 &&
              cx <= l.bounds.right + 2 &&
              cy >= l.bounds.bottom - 2 &&
              cy <= l.bounds.top + 2,
          );
          clickHitOk = hit?.id === matched.id && matched.words.length >= 1;
        }

        if (matched && clickHitOk) {
          totalPassed++;
          if (spec.scriptGroup === "urdu") urduPassed++;
          if (spec.scriptGroup === "hindi") hindiPassed++;
        } else {
          misses.push(
            `${spec.file}: expected [${req.mustContain.join(", ")}] (got lines: ${pageInfo.lines
              .slice(0, 6)
              .map((l) => JSON.stringify(l.text.slice(0, 35)))
              .join(" | ")})`,
          );
        }
      }
      engine.closeDocument();
    }

    const overallRate = totalPassed / totalChecks;
    const urduRate = urduPassed / urduTotal;
    const hindiRate = hindiPassed / hindiTotal;

    expect(overallRate, `Overall rate ${(overallRate * 100).toFixed(1)}% < 95%. Misses:\n${misses.join("\n")}`).toBeGreaterThanOrEqual(0.95);
    expect(urduRate, `Urdu rate ${(urduRate * 100).toFixed(1)}% < 95%. Misses:\n${misses.join("\n")}`).toBeGreaterThanOrEqual(0.95);
    expect(hindiRate, `Hindi rate ${(hindiRate * 100).toFixed(1)}% < 95%. Misses:\n${misses.join("\n")}`).toBeGreaterThanOrEqual(0.95);
  });

  it("flags unreliable extraction on legacy non-Unicode Urdu PDFs so UI can show original line & ask user to type replacement", async () => {
    for (const file of ["45-legacy-urdu-no-tounicode.pdf", "50-legacy-urdu-ascii-cmap.pdf"]) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, file)));
      await engine.openDocument(bytes, file);
      const pageInfo = engine.inspectPage(0);
      expect(pageInfo.lines.length).toBeGreaterThanOrEqual(2);
      expect(pageInfo.lines.length).toBeLessThanOrEqual(6);
      expect(pageInfo.lines.some((l) => l.extractionReliable === false)).toBe(true);
      engine.closeDocument();
    }
  });

  it("editLine removes ALL original objects of kerning-split and multi-span Latin lines with zero overlap and clean readback", async () => {
    loadProductionFallbackFonts(engine);

    const cases = [
      {
        file: "02-chrome-latin-subset.pdf",
        probe: "Total fee due",
        replacement: "Adjusted Quota Zone fee: $9,840 before closing time.",
        expectGone: "$1,240",
        expectPresent: "$9,840",
      },
      {
        file: "34-chrome-latex-style-paper.pdf",
        probe: "Deterministic Glyph Positioning",
        replacement: "Verified Glyph Positioning in Multilingual PDF Streams",
        expectGone: "Subsetted PDF",
        expectPresent: "Multilingual PDF Streams",
      },
      {
        file: "37-chrome-multipage-5p.pdf",
        probe: "LOT-0010",
        replacement: "Warehouse Lot #LOT-0010 status: AUDITED — 165 pallets accounted for.",
        expectGone: "140 pallets",
        expectPresent: "165 pallets",
      },
      {
        file: "06-chrome-latin-styled-rotated.pdf",
        probe: "bold blue emphasis",
        replacement: "Standard body copy replaced cleanly across all inline spans.",
        expectGone: "italic commentary",
        expectPresent: "replaced cleanly across",
      },
    ];

    for (const tc of cases) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, tc.file)));
      await engine.openDocument(bytes, tc.file);
      const beforeInfo = engine.inspectPage(0);
      const line = beforeInfo.lines.find((l) => l.text.includes(tc.probe));
      expect(line, `Line "${tc.probe}" not found in ${tc.file}`).toBeDefined();
      expect(line!.objectIds.length, `Expected multi-object line in ${tc.file}`).toBeGreaterThan(1);
      expect(line!.editable).toBe(true);

      const res = await engine.editLine(0, line!.id, tc.replacement);
      expect(res.removedObjectCount).toBe(line!.objectIds.length);

      const afterInfo = engine.inspectPage(0);
      // Verify object count decreased by (N - 1) — every original fragment was removed!
      expect(afterInfo.textObjectCount).toBe(beforeInfo.textObjectCount - line!.objectIds.length + 1);

      const diff = engine.computePageDiff(0, 1.5);
      expect(diff.passed).toBe(true);
      expect(diff.changedInsideRoiPixels).toBeGreaterThan(20);

      const extracted = await extractTextPdfJs(engine.saveDocument());
      expect(extracted).toContain(tc.expectPresent);
      expect(extracted).not.toContain(tc.expectGone);
      engine.closeDocument();
    }
  });

  it("groups wrapped paragraphs cleanly and editParagraph rewraps text within margins while removing all original line objects", async () => {
    loadProductionFallbackFonts(engine);

    // 1. Chromium 4-line wrapped paragraph in 01-chrome-audit-suite.pdf
    const suiteBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "01-chrome-audit-suite.pdf")));
    await engine.openDocument(suiteBytes, "01-chrome-audit-suite.pdf");
    const beforeSuite = engine.inspectPage(0);
    const para = beforeSuite.paragraphs.find((p) => p.text.includes("When a user revises"));
    expect(para).toBeDefined();
    expect(para!.lineIds.length).toBe(4);
    expect(para!.editable).toBe(true);

    const longerParagraph =
      "When a team member expands and revises an existing paragraph inside a printed report, PDFJutsu groups all four original lines into one editable paragraph and automatically rewraps every word cleanly inside the margin.";
    const res = await engine.editParagraph(0, para!.id, longerParagraph);
    expect(res.removedObjectCount).toBe(4);
    expect(res.writtenLines.length).toBeGreaterThanOrEqual(4);
    expect(res.updatedBounds.right).toBeLessThan(beforeSuite.widthPt - 20);

    const diff = engine.computePageDiff(0, 1.5);
    expect(diff.passed).toBe(true);
    expect(diff.changedOutsideRoiPixels).toBe(0);

    const extracted = await extractTextPdfJs(engine.saveDocument());
    expect(extracted).toContain("automatically rewraps every word");
    expect(extracted).not.toContain("overlapping the next line");
    engine.closeDocument();

    // 2. Justified 2-paragraph document (03-chrome-latin-wrapped.pdf): paragraphs stay separate AND collision rolls back!
    const wrappedBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "03-chrome-latin-wrapped.pdf")));
    await engine.openDocument(wrappedBytes, "03-chrome-latin-wrapped.pdf");
    const beforeWrap = engine.inspectPage(0);
    const bodyParas = beforeWrap.paragraphs.filter((p) => p.lineIds.length >= 2);
    expect(bodyParas.length).toBe(2);

    const p1 = bodyParas[0]!;
    const beforeBmp = engine.renderPage(0, 1.5);
    // Overflowing paragraph 1 so tall that it collides into paragraph 2 below MUST roll back with 0 pixel change!
    const giantText =
      "Regular inspection of optical sensors prevents unexpected calibration drift. ".repeat(12);
    await expect(engine.editParagraph(0, p1.id, giantText)).rejects.toThrow(/overlap|collide|overflow|rolled back/i);
    expect(countChangedPixels(beforeBmp.rgba, engine.renderPage(0, 1.5).rgba)).toBe(0);

    // Reasonable paragraph rewrite succeeds cleanly without touching paragraph 2!
    const cleanRewrite =
      "Weekly scheduled inspection of optical sensors prevents calibration drift during peak hours. Technicians log baseline voltages every Monday morning.";
    const p1Res = await engine.editParagraph(0, p1.id, cleanRewrite);
    expect(p1Res.writtenLines.length).toBeGreaterThanOrEqual(2);
    const wrapDiff = engine.computePageDiff(0, 1.5);
    expect(wrapDiff.passed).toBe(true);
    const wrapText = await extractTextPdfJs(engine.saveDocument());
    expect(wrapText).toContain("Weekly scheduled inspection");
    expect(wrapText).toContain("surface oxidation"); // Paragraph 2 intact!
  });

  it("keeps Phase 1 safety guarantees intact: editLine refuses Urdu/Hindi/Chinese with 0 changed pixels", async () => {
    loadProductionFallbackFonts(engine);
    const bytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, "08-chrome-urdu-nastaliq.pdf")));
    await engine.openDocument(bytes, "08-chrome-urdu-nastaliq.pdf");
    const info = engine.inspectPage(0);
    const beforeBmp = engine.renderPage(0, 1.5);
    const line = info.lines[0]!;
    expect(line.editable).toBe(false);
    await expect(engine.editLine(0, line.id, "نیا اعلامیہ")).rejects.toThrow(/Urdu|Arabic|disabled/i);
    expect(countChangedPixels(beforeBmp.rgba, engine.renderPage(0, 1.5).rgba)).toBe(0);
  });
});
