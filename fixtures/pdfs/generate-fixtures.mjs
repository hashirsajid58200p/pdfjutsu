#!/usr/bin/env node
/**
 * PDFJutsu 9-Category Real-World PDF Fixture Generator
 *
 * Generates redistributable, deterministic test PDFs across all 9 mandatory
 * categories using MIT/SIL-OFL libraries and system open-source fonts:
 *   1. 01-word-business.pdf       — Multi-paragraph Word/LibreOffice business memo
 *   2. 02-canva-flyer.pdf         — Design flyer with colored vector shapes & custom fonts
 *   3. 03-latex-technical.pdf     — Technical/academic layout with tight serif kerning
 *   4. 04-browser-print.pdf       — Browser Print-to-PDF webpage with tables & headers
 *   5. 05-invoice-subset.pdf      — Business invoice with strictly subsetted embedded font
 *   6. 06-urdu-rtl.pdf            — Urdu RTL document (Noto Naskh/Nastaliq + mixed digits)
 *   7. 07-arabic-rtl.pdf          — Arabic RTL document (diacritics + inline English)
 *   8. 08-scanned-image-only.pdf  — Raster image-only scanned PDF (zero text objects)
 *   9. 09-digitally-signed.pdf    — Digitally signed PDF with valid /Sig & /ByteRange
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const engineReq = createRequire(path.resolve(__dirname, "../../packages/engine/package.json"));
const { PDFDocument, PDFName, PDFHexString, PDFNumber, PDFString, rgb } = engineReq("pdf-lib");
const fontkit = engineReq("@pdf-lib/fontkit");
const { PNG } = engineReq("pngjs");
const OUT_DIR = __dirname;

const FONT_PATHS = {
  sansRegular: "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
  sansBold: "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
  serifRegular: "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
  serifBold: "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
  monoRegular: "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
  arabicRegular: "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf",
  arabicBold: "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
  urduRegular: "/usr/share/fonts/truetype/noto/NotoNastaliqUrdu-Regular.ttf",
};

function readFont(key) {
  const p = FONT_PATHS[key];
  if (!fs.existsSync(p)) {
    throw new Error(`Missing required system font for fixture generation: ${p}`);
  }
  return fs.readFileSync(p);
}

/**
 * 1. Word / LibreOffice multi-paragraph business doc
 */
async function generateWordBusiness() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Q4 Product Operations Memo");
  doc.setAuthor("PDFJutsu Fixture Generator");
  doc.setCreator("LibreOffice Writer 24.8 (Fixture)");

  const sans = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const sansBold = await doc.embedFont(readFont("sansBold"), { subset: false });
  const serif = await doc.embedFont(readFont("serifRegular"), { subset: false });

  const page = doc.addPage([612, 792]); // US Letter
  page.drawRectangle({ x: 0, y: 740, width: 612, height: 52, color: rgb(0.08, 0.09, 0.11) });
  page.drawText("ACME PRECISION SYSTEMS", {
    x: 54, y: 760, size: 15, font: sansBold, color: rgb(0.97, 0.96, 0.94),
  });
  page.drawText("INTERNAL OPERATIONS MEMORANDUM", {
    x: 380, y: 762, size: 9, font: sans, color: rgb(0.75, 0.77, 0.8),
  });

  page.drawText("Quarterly Infrastructure & Licensing Review", {
    x: 54, y: 696, size: 20, font: sansBold, color: rgb(0.09, 0.1, 0.12),
  });
  page.drawText("Prepared by: Engineering Operations   |   Date: December 25, 2026", {
    x: 54, y: 672, size: 10, font: sans, color: rgb(0.35, 0.38, 0.43),
  });

  page.drawLine({ start: { x: 54, y: 658 }, end: { x: 558, y: 658 }, thickness: 1, color: rgb(0.84, 0.85, 0.87) });

  const paragraphs = [
    "Executive Summary: All regional workstation fleets completed migration to offline-first document tools ahead of the Q4 compliance window.",
    "Key Operational Finding: Legacy cloud editors silently replaced corporate typography during routine PDF revisions, causing print rejects across three offices.",
    "Action Item 1: Standardize local editing workflows using embedded font preservation and pre-save visual diff checks.",
    "Action Item 2: Retain original archive copies for every digitally signed vendor agreement prior to making annotations or text updates.",
  ];

  let y = 626;
  for (const text of paragraphs) {
    const words = text.split(" ");
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (serif.widthOfTextAtSize(test, 11.5) > 495) {
        page.drawText(line, { x: 54, y, size: 11.5, font: serif, color: rgb(0.12, 0.13, 0.16) });
        y -= 17;
        line = w;
      } else {
        line = test;
      }
    }
    if (line) {
      page.drawText(line, { x: 54, y, size: 11.5, font: serif, color: rgb(0.12, 0.13, 0.16) });
      y -= 28;
    }
  }

  // Two-column summary block (tests column separation!)
  page.drawRectangle({ x: 54, y: 310, width: 240, height: 110, color: rgb(0.96, 0.96, 0.95), borderColor: rgb(0.84, 0.85, 0.87), borderWidth: 1 });
  page.drawText("West Region Status", { x: 68, y: 396, size: 11, font: sansBold, color: rgb(0.09, 0.1, 0.12) });
  page.drawText("Workstations migrated: 412", { x: 68, y: 374, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });
  page.drawText("Font mismatches logged: 0", { x: 68, y: 356, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });
  page.drawText("Lead: Sana Tariq", { x: 68, y: 334, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });

  page.drawRectangle({ x: 318, y: 310, width: 240, height: 110, color: rgb(0.96, 0.96, 0.95), borderColor: rgb(0.84, 0.85, 0.87), borderWidth: 1 });
  page.drawText("East Region Status", { x: 332, y: 396, size: 11, font: sansBold, color: rgb(0.09, 0.1, 0.12) });
  page.drawText("Workstations migrated: 389", { x: 332, y: 374, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });
  page.drawText("Font mismatches logged: 0", { x: 332, y: 356, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });
  page.drawText("Lead: Bilal Ahmed", { x: 332, y: 334, size: 10, font: sans, color: rgb(0.22, 0.25, 0.3) });

  page.drawText("Confidential — Internal Distribution Only — Page 1 of 1", {
    x: 54, y: 42, size: 8.5, font: sans, color: rgb(0.45, 0.48, 0.52),
  });

  return doc.save();
}

/**
 * 2. Canva-style design flyer with custom fonts & colored shapes
 */
async function generateCanvaFlyer() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Design Summit Flyer 2026");

  const sansBold = await doc.embedFont(readFont("sansBold"), { subset: false });
  const sans = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const mono = await doc.embedFont(readFont("monoRegular"), { subset: false });

  const page = doc.addPage([595, 842]); // A4
  // Warm paper background + bold ink header block + vermilion accent geometric shapes
  page.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: rgb(0.97, 0.96, 0.93) });
  page.drawRectangle({ x: 0, y: 540, width: 595, height: 302, color: rgb(0.08, 0.08, 0.09) });
  page.drawRectangle({ x: 48, y: 780, width: 84, height: 8, color: rgb(0.86, 0.24, 0.16) });
  page.drawCircle({ x: 510, y: 690, size: 68, color: rgb(0.86, 0.24, 0.16), opacity: 0.92 });
  page.drawCircle({ x: 472, y: 630, size: 36, color: rgb(0.97, 0.96, 0.93), opacity: 0.16 });

  page.drawText("AUTUMN PRINT", { x: 48, y: 720, size: 36, font: sansBold, color: rgb(0.97, 0.96, 0.93) });
  page.drawText("TYPOGRAPHY EXPO", { x: 48, y: 674, size: 36, font: sansBold, color: rgb(0.97, 0.96, 0.93) });
  page.drawText("NOVEMBER 14-16, 2026  •  LAHORE ARTS HALL", {
    x: 48, y: 616, size: 12, font: mono, color: rgb(0.86, 0.24, 0.16),
  });
  page.drawText("Early Bird Pass: $45 USD — Includes Workshop Kit", {
    x: 48, y: 576, size: 13, font: sans, color: rgb(0.88, 0.87, 0.84),
  });

  // Lower feature grid (vector frames must remain untouched when editing top text!)
  page.drawRectangle({ x: 48, y: 310, width: 238, height: 186, color: rgb(1, 1, 1), borderColor: rgb(0.12, 0.12, 0.14), borderWidth: 1.5 });
  page.drawText("01 / KEYNOTE", { x: 68, y: 462, size: 10, font: mono, color: rgb(0.86, 0.24, 0.16) });
  page.drawText("Swiss Grid Craft", { x: 68, y: 432, size: 17, font: sansBold, color: rgb(0.08, 0.08, 0.09) });
  page.drawText("Precision baseline alignment", { x: 68, y: 404, size: 11, font: sans, color: rgb(0.3, 0.3, 0.34) });
  page.drawText("for multi-script documents.", { x: 68, y: 386, size: 11, font: sans, color: rgb(0.3, 0.3, 0.34) });

  page.drawRectangle({ x: 309, y: 310, width: 238, height: 186, color: rgb(1, 1, 1), borderColor: rgb(0.12, 0.12, 0.14), borderWidth: 1.5 });
  page.drawText("02 / LAB", { x: 329, y: 462, size: 10, font: mono, color: rgb(0.86, 0.24, 0.16) });
  page.drawText("Variable Font Metrics", { x: 329, y: 432, size: 17, font: sansBold, color: rgb(0.08, 0.08, 0.09) });
  page.drawText("Zero reflow on press-ready", { x: 329, y: 404, size: 11, font: sans, color: rgb(0.3, 0.3, 0.34) });
  page.drawText("PDF packaging & proofing.", { x: 329, y: 386, size: 11, font: sans, color: rgb(0.3, 0.3, 0.34) });

  page.drawRectangle({ x: 48, y: 92, width: 499, height: 160, color: rgb(0.13, 0.14, 0.16) });
  page.drawText("Register at expo.example.org — Door opens 09:00", {
    x: 72, y: 164, size: 14, font: sansBold, color: rgb(0.97, 0.96, 0.93),
  });

  return doc.save();
}

/**
 * 3. LaTeX academic/technical document with tight kerning
 */
async function generateLatexTechnical() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Glyph Metric Preservation in In-Place PDF Streams");
  doc.setCreator("LaTeX / pdfTeX Fixture");

  const serif = await doc.embedFont(readFont("serifRegular"), { subset: false });
  const serifBold = await doc.embedFont(readFont("serifBold"), { subset: false });
  const mono = await doc.embedFont(readFont("monoRegular"), { subset: false });

  const page = doc.addPage([612, 792]);
  page.drawText("Deterministic Glyph Advance Preservation in ISO 32000-2", {
    x: 72, y: 716, size: 16, font: serifBold, color: rgb(0.05, 0.05, 0.05),
  });
  page.drawText("H. Sajid, A. Rahman — Systems Typography Lab (2026)", {
    x: 158, y: 692, size: 10.5, font: serif, color: rgb(0.2, 0.2, 0.2),
  });

  page.drawText("Abstract", { x: 280, y: 654, size: 11, font: serifBold, color: rgb(0.05, 0.05, 0.05) });
  page.drawText("Modifying positioned text runs inside portable documents frequently introduces", {
    x: 96, y: 634, size: 10, font: serif, color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText("kerning drift when editors synthesize fallback Type1 fonts instead of querying", {
    x: 96, y: 619, size: 10, font: serif, color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText("embedded glyph tables. We quantify pixel delta outside edited bounding boxes.", {
    x: 96, y: 604, size: 10, font: serif, color: rgb(0.1, 0.1, 0.1),
  });

  page.drawText("1. Introduction & Notation", { x: 72, y: 564, size: 12.5, font: serifBold, color: rgb(0.05, 0.05, 0.05) });
  page.drawText("Let M = [a b c d e f] denote the active text matrix for a PDF text object O_k.", {
    x: 72, y: 542, size: 10.5, font: serif, color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText("For any substitution string S', exact preservation holds iff width(S') <= box_max.", {
    x: 72, y: 525, size: 10.5, font: serif, color: rgb(0.1, 0.1, 0.1),
  });

  page.drawRectangle({ x: 72, y: 446, width: 468, height: 54, color: rgb(0.96, 0.96, 0.97), borderColor: rgb(0.82, 0.82, 0.85), borderWidth: 0.75 });
  page.drawText("delta_px = count(|before[x,y] - after[x,y]| > eps) / area_outside_roi", {
    x: 86, y: 470, size: 9.5, font: mono, color: rgb(0.12, 0.12, 0.15),
  });

  page.drawText("2. Experimental Benchmark Matrix", { x: 72, y: 410, size: 12.5, font: serifBold, color: rgb(0.05, 0.05, 0.05) });
  page.drawText("Table 1 reports non-ROI pixel invariance across nine real document archetypes.", {
    x: 72, y: 388, size: 10.5, font: serif, color: rgb(0.1, 0.1, 0.1),
  });

  return doc.save();
}

/**
 * 4. Browser Print-to-PDF webpage with tables & headers
 */
async function generateBrowserPrint() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Release Telemetry & SLA Report — Print View");

  const sans = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const sansBold = await doc.embedFont(readFont("sansBold"), { subset: false });
  const mono = await doc.embedFont(readFont("monoRegular"), { subset: false });

  const page = doc.addPage([612, 792]);
  // Browser print header/footer chrome
  page.drawText("12/25/2026, 11:45 PM", { x: 36, y: 768, size: 8, font: sans, color: rgb(0.45, 0.45, 0.48) });
  page.drawText("Status Dashboard — Quarterly SLA Export", { x: 220, y: 768, size: 8, font: sans, color: rgb(0.45, 0.45, 0.48) });

  page.drawText("Monthly Uptime & Latency Summary", { x: 48, y: 722, size: 18, font: sansBold, color: rgb(0.08, 0.1, 0.14) });
  page.drawText("Exported directly from local monitoring node — zero third-party cookies.", {
    x: 48, y: 700, size: 10, font: sans, color: rgb(0.35, 0.38, 0.44),
  });

  // Table header
  const tableX = 48;
  let rowY = 650;
  page.drawRectangle({ x: tableX, y: rowY, width: 516, height: 26, color: rgb(0.93, 0.94, 0.96) });
  page.drawText("Service", { x: tableX + 12, y: rowY + 8, size: 10, font: sansBold, color: rgb(0.1, 0.12, 0.16) });
  page.drawText("Region", { x: tableX + 190, y: rowY + 8, size: 10, font: sansBold, color: rgb(0.1, 0.12, 0.16) });
  page.drawText("P95 Latency", { x: tableX + 310, y: rowY + 8, size: 10, font: sansBold, color: rgb(0.1, 0.12, 0.16) });
  page.drawText("Availability", { x: tableX + 426, y: rowY + 8, size: 10, font: sansBold, color: rgb(0.1, 0.12, 0.16) });

  const rows = [
    ["PDFium Worker", "Local WASM", "14.2 ms", "100.00%"],
    ["Font Resolver", "On-Device", "2.8 ms", "100.00%"],
    ["HarfBuzz Shaper", "Local WASM", "3.1 ms", "100.00%"],
    ["Atomic File Save", "Native IPC", "6.4 ms", "99.99%"],
  ];

  for (const [svc, reg, lat, avail] of rows) {
    rowY -= 28;
    page.drawLine({ start: { x: tableX, y: rowY }, end: { x: tableX + 516, y: rowY }, thickness: 0.6, color: rgb(0.84, 0.86, 0.89) });
    page.drawText(svc, { x: tableX + 12, y: rowY + 9, size: 10, font: sans, color: rgb(0.12, 0.14, 0.18) });
    page.drawText(reg, { x: tableX + 190, y: rowY + 9, size: 10, font: sans, color: rgb(0.3, 0.34, 0.4) });
    page.drawText(lat, { x: tableX + 310, y: rowY + 9, size: 10, font: mono, color: rgb(0.12, 0.14, 0.18) });
    page.drawText(avail, { x: tableX + 426, y: rowY + 9, size: 10, font: mono, color: rgb(0.08, 0.5, 0.25) });
  }

  page.drawText("https://status.internal.example/sla-report", { x: 36, y: 24, size: 8, font: mono, color: rgb(0.45, 0.45, 0.48) });
  page.drawText("1/1", { x: 560, y: 24, size: 8, font: sans, color: rgb(0.45, 0.45, 0.48) });

  return doc.save();
}

/**
 * 5. Business invoice with strictly SUBSETTED embedded font
 * Notice: characters like 'Q', 'Z', 'X', 'J' are intentionally omitted from the original text
 * so editing a line to include them triggers real subset-glyph miss detection!
 */
async function generateInvoiceSubset() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Invoice INV-2026-0418");

  // subset: true creates a genuine subsetted TrueType font in the PDF!
  const sans = await doc.embedFont(readFont("sansRegular"), { subset: true });
  const sansBold = await doc.embedFont(readFont("sansBold"), { subset: true });

  const page = doc.addPage([612, 792]);
  page.drawText("INVOICE", { x: 54, y: 720, size: 28, font: sansBold, color: rgb(0.08, 0.08, 0.09) });
  page.drawText("Number: INV-2026-0418", { x: 400, y: 734, size: 11, font: sansBold, color: rgb(0.12, 0.12, 0.14) });
  page.drawText("Date: Dec 25, 2026", { x: 400, y: 716, size: 10.5, font: sans, color: rgb(0.32, 0.34, 0.38) });

  page.drawText("Bill To:", { x: 54, y: 664, size: 10, font: sansBold, color: rgb(0.4, 0.42, 0.46) });
  page.drawText("Northwind Trading Co.", { x: 54, y: 646, size: 12, font: sansBold, color: rgb(0.08, 0.08, 0.09) });
  page.drawText("410 Market Street, Suite 8", { x: 54, y: 628, size: 10.5, font: sans, color: rgb(0.25, 0.27, 0.3) });

  page.drawRectangle({ x: 54, y: 560, width: 504, height: 26, color: rgb(0.09, 0.1, 0.12) });
  page.drawText("Description", { x: 66, y: 569, size: 10, font: sansBold, color: rgb(0.98, 0.98, 0.98) });
  page.drawText("Hours", { x: 350, y: 569, size: 10, font: sansBold, color: rgb(0.98, 0.98, 0.98) });
  page.drawText("Rate", { x: 420, y: 569, size: 10, font: sansBold, color: rgb(0.98, 0.98, 0.98) });
  page.drawText("Amount", { x: 492, y: 569, size: 10, font: sansBold, color: rgb(0.98, 0.98, 0.98) });

  page.drawText("UI Design Audit & Layout Review", { x: 66, y: 534, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("12", { x: 354, y: 534, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("$120.00", { x: 416, y: 534, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("$1,440.00", { x: 486, y: 534, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });

  page.drawLine({ start: { x: 54, y: 518 }, end: { x: 558, y: 518 }, thickness: 0.75, color: rgb(0.85, 0.86, 0.88) });
  page.drawText("Desktop Packaging Setup", { x: 66, y: 496, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("8", { x: 358, y: 496, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("$120.00", { x: 416, y: 496, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("$960.00", { x: 494, y: 496, size: 10.5, font: sans, color: rgb(0.1, 0.1, 0.12) });

  page.drawLine({ start: { x: 350, y: 446 }, end: { x: 558, y: 446 }, thickness: 1.5, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("Total Due:", { x: 380, y: 420, size: 12, font: sansBold, color: rgb(0.1, 0.1, 0.12) });
  page.drawText("$2,400.00", { x: 482, y: 420, size: 12, font: sansBold, color: rgb(0.82, 0.2, 0.14) });

  page.drawText("Payment terms: Net 14 days via bank transfer.", {
    x: 54, y: 340, size: 9.5, font: sans, color: rgb(0.38, 0.4, 0.44),
  });

  return doc.save();
}

/**
 * 6. Urdu RTL document (Noto Naskh Arabic with properly ordered digits + separate Latin font runs)
 */
async function generateUrduRtl() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Urdu Invoice & Notice — PDFJutsu Fixture");

  const arabicFont = await doc.embedFont(readFont("arabicRegular"), { subset: false });
  const arabicBold = await doc.embedFont(readFont("arabicBold"), { subset: false });
  const latin = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const latinBold = await doc.embedFont(readFont("sansBold"), { subset: false });

  const page = doc.addPage([595, 842]);
  page.drawRectangle({ x: 40, y: 744, width: 515, height: 56, color: rgb(0.08, 0.09, 0.11) });
  page.drawText("PDFJutsu — Urdu RTL Document Fixture", {
    x: 58, y: 766, size: 12, font: latinBold, color: rgb(0.95, 0.95, 0.93),
  });

  const drawRightAligned = (text, y, size, font, color) => {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: Math.max(48, 548 - w), y, size, font, color });
  };

  drawRightAligned("تجارتی رسید اور ادائیگی کی تفصیلات", 684, 20, arabicBold, rgb(0.08, 0.08, 0.1));
  page.drawLine({ start: { x: 48, y: 668 }, end: { x: 548, y: 668 }, thickness: 1, color: rgb(0.84, 0.85, 0.87) });
  drawRightAligned("یہ دستاویز مکمل طور پر آف لائن ترمیم کے لیے تیار کی گئی ہے۔", 634, 14, arabicFont, rgb(0.14, 0.15, 0.18));
  // Draw mixed currency/date line cleanly using Latin font for ASCII & Arabic font for Urdu
  page.drawText("PKR 45,000  |  25 Dec 2026", { x: 48, y: 600, size: 13.5, font: latinBold, color: rgb(0.82, 0.22, 0.15) });
  drawRightAligned("کل قابل ادا رقم اور ادائیگی کی تاریخ:", 600, 14, arabicBold, rgb(0.82, 0.22, 0.15));
  drawRightAligned("اصلی فونٹ اور دائیں سے بائیں ترتیب محفوظ رہتی ہے۔", 566, 14, arabicFont, rgb(0.14, 0.15, 0.18));

  page.drawRectangle({ x: 48, y: 430, width: 500, height: 96, color: rgb(0.96, 0.96, 0.94), borderColor: rgb(0.84, 0.84, 0.82), borderWidth: 1 });
  drawRightAligned("گاہک کا نام: حشیر ساجد — لاہور، پاکستان", 494, 13, arabicFont, rgb(0.12, 0.12, 0.14));
  page.drawText("INV-UR-2026-09", { x: 66, y: 460, size: 12, font: latinBold, color: rgb(0.3, 0.32, 0.36) });
  drawRightAligned("رسید نمبر:", 460, 13, arabicFont, rgb(0.3, 0.32, 0.36));

  return doc.save();
}

/**
 * 7. Arabic RTL document (connected script + diacritics + clean English runs)
 */
async function generateArabicRtl() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Arabic BiDi Technical Notice — PDFJutsu Fixture");

  const arabicFont = await doc.embedFont(readFont("arabicRegular"), { subset: false });
  const arabicBold = await doc.embedFont(readFont("arabicBold"), { subset: false });
  const latin = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const latinBold = await doc.embedFont(readFont("sansBold"), { subset: false });

  const page = doc.addPage([595, 842]);
  page.drawText("PDFJutsu — Arabic RTL + Diacritics + BiDi Fixture", {
    x: 48, y: 786, size: 11, font: latinBold, color: rgb(0.35, 0.38, 0.42),
  });

  const drawRightAligned = (text, y, size, font, color) => {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: Math.max(48, 548 - w), y, size, font, color });
  };

  drawRightAligned("مُحَرِّرُ المَلَفَّاتِ بِدُونِ تَغْيِيرِ الخَطِّ", 726, 20, arabicBold, rgb(0.08, 0.08, 0.1));
  drawRightAligned("يَدْعَمُ البَرْنَامَجُ النُّصُوصَ العَرَبِيَّةَ وَالمُعَالَجَةَ المَحَلِّيَّةَ بِالكَامِلِ.", 680, 14, arabicFont, rgb(0.12, 0.14, 0.18));
  page.drawText("ISO-32000-2 / 2026", { x: 48, y: 646, size: 12.5, font: latin, color: rgb(0.25, 0.28, 0.32) });
  drawRightAligned("المِعْيَارُ القِيَاسِيُّ بِدُونِ رَفْعٍ لِلمَلَفَّاتِ:", 646, 14, arabicFont, rgb(0.12, 0.14, 0.18));
  drawRightAligned("لا تَتَفَكَّكُ الحُرُوفُ وَلا يَنْعَكِسُ اتِّجَاهُ الكَلِمَاتِ عِنْدَ الحِفْظِ.", 612, 14, arabicBold, rgb(0.09, 0.44, 0.28));

  return doc.save();
}

/**
 * 8. Scanned image-only PDF (raster PNG embedded inside PDF — ZERO text objects!)
 */
async function generateScannedImageOnly() {
  const doc = await PDFDocument.create();
  doc.setTitle("Scanned Receipt 2026-12-25 (Image Only)");

  // Synthesize a clean raster "scanned paper" PNG with horizontal simulated ink lines & stamp
  const width = 600;
  const height = 800;
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (width * y + x) << 2;
      // Subtle warm paper grain
      const grain = ((x * 37 + y * 17) % 9) - 4;
      let r = 246 + grain;
      let g = 244 + grain;
      let b = 238 + grain;

      // Simulated dark border + scanned text bars (pure pixels, zero PDF text operators)
      const isBorder = x >= 40 && x <= 560 && y >= 40 && y <= 760 && (x < 43 || x > 557 || y < 43 || y > 757);
      const isHeaderBlock = x >= 70 && x <= 380 && y >= 90 && y <= 116;
      const isLine1 = x >= 70 && x <= 510 && y >= 170 && y <= 182 && ((x % 23) < 18);
      const isLine2 = x >= 70 && x <= 470 && y >= 210 && y <= 222 && ((x % 19) < 15);
      const isLine3 = x >= 70 && x <= 500 && y >= 250 && y <= 262 && ((x % 29) < 23);
      const isStamp = (x - 450) ** 2 + (y - 620) ** 2 <= 48 ** 2 && (x - 450) ** 2 + (y - 620) ** 2 >= 40 ** 2;

      if (isBorder || isHeaderBlock || isLine1 || isLine2 || isLine3) {
        r = 38; g = 40; b = 44;
      } else if (isStamp) {
        r = 188; g = 48; b = 36;
      }

      png.data[idx] = Math.max(0, Math.min(255, r));
      png.data[idx + 1] = Math.max(0, Math.min(255, g));
      png.data[idx + 2] = Math.max(0, Math.min(255, b));
      png.data[idx + 3] = 255;
    }
  }

  const pngBytes = PNG.sync.write(png);
  const embeddedImg = await doc.embedPng(pngBytes);
  const page = doc.addPage([612, 792]);
  page.drawImage(embeddedImg, { x: 6, y: 6, width: 600, height: 780 });

  return doc.save();
}

/**
 * 9. Digitally signed PDF (real self-signed PKCS#7 detached signature + /Sig + /ByteRange)
 */
async function generateDigitallySigned() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Signed Vendor Agreement — Fixture");

  const sans = await doc.embedFont(readFont("sansRegular"), { subset: false });
  const sansBold = await doc.embedFont(readFont("sansBold"), { subset: false });

  const page = doc.addPage([612, 792]);
  page.drawText("MUTUAL CONFIDENTIALITY AGREEMENT", { x: 54, y: 724, size: 18, font: sansBold, color: rgb(0.08, 0.08, 0.1) });
  page.drawText("Agreement ID: NDA-2026-8841 — Digitally Signed Original", {
    x: 54, y: 698, size: 11, font: sans, color: rgb(0.32, 0.34, 0.38),
  });
  page.drawText("This document carries a cryptographic PKCS#7 detached signature in /Sig /ByteRange.", {
    x: 54, y: 656, size: 11, font: sans, color: rgb(0.12, 0.14, 0.18),
  });
  page.drawText("Editing this file must warn the user and default to saving an edited copy.", {
    x: 54, y: 636, size: 11, font: sans, color: rgb(0.12, 0.14, 0.18),
  });
  page.drawRectangle({ x: 54, y: 520, width: 280, height: 74, borderColor: rgb(0.12, 0.45, 0.25), borderWidth: 1.2, color: rgb(0.94, 0.98, 0.95) });
  page.drawText("Digitally Signed By: PDFJutsu Test CA", { x: 68, y: 566, size: 10.5, font: sansBold, color: rgb(0.08, 0.34, 0.18) });
  page.drawText("Reason: Fixture Verification Test", { x: 68, y: 546, size: 9.5, font: sans, color: rgb(0.15, 0.35, 0.22) });
  page.drawText("Date: 2026-12-25T18:00:00Z", { x: 68, y: 530, size: 9, font: sans, color: rgb(0.2, 0.38, 0.26) });

  // Attach a compliant AcroForm /Sig widget with /ByteRange and /Contents placeholder, then sign with openssl
  const SIG_PLACEHOLDER_HEX_LEN = 8192; // 4096 bytes hex
  const sigDict = doc.context.obj({
    Type: PDFName.of("Sig"),
    Filter: PDFName.of("Adobe.PPKLite"),
    SubFilter: PDFName.of("adbe.pkcs7.detached"),
    ByteRange: [
      PDFNumber.of(0),
      PDFNumber.of(1000000000),
      PDFNumber.of(1000000000),
      PDFNumber.of(1000000000),
    ],
    Contents: PDFHexString.of("0".repeat(SIG_PLACEHOLDER_HEX_LEN)),
    Reason: PDFString.of("PDFJutsu Fixture Verification Signature"),
    M: PDFString.of("D:20261225180000Z"),
    Name: PDFString.of("PDFJutsu Test Signer"),
  });
  const sigRef = doc.context.register(sigDict);

  const widgetDict = doc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Widget"),
    FT: PDFName.of("Sig"),
    Rect: [54, 520, 334, 594],
    V: sigRef,
    T: PDFString.of("Signature1"),
    F: 4,
    P: page.ref,
  });
  const widgetRef = doc.context.register(widgetDict);

  page.node.set(PDFName.of("Annots"), doc.context.obj([widgetRef]));
  doc.catalog.set(
    PDFName.of("AcroForm"),
    doc.context.obj({
      SigFlags: 3,
      Fields: [widgetRef],
    }),
  );

  // Save with useObjectStreams: false so ByteRange & Contents are plain byte offsets
  const rawBytes = Buffer.from(await doc.save({ useObjectStreams: false }));
  const rawStr = rawBytes.toString("latin1");

  const placeholderTag = `<${"0".repeat(SIG_PLACEHOLDER_HEX_LEN)}>`;
  const contentsStart = rawStr.indexOf(placeholderTag);
  if (contentsStart === -1) {
    throw new Error("Could not locate /Contents hex placeholder in signed PDF fixture");
  }
  const contentsEnd = contentsStart + placeholderTag.length;

  // Replace the placeholder ByteRange with exact padded offsets of the same length
  const brPattern = /\/ByteRange\s*\[\s*0\s+1000000000\s+1000000000\s+1000000000\s*\]/;
  const brMatch = rawStr.match(brPattern);
  if (!brMatch || brMatch.index === undefined) {
    throw new Error("Could not locate /ByteRange placeholder in signed PDF fixture");
  }

  const byteRangeValues = [0, contentsStart, contentsEnd, rawBytes.length - contentsEnd];
  const brReplacement = `/ByteRange [ ${byteRangeValues.join(" ")} ]`.padEnd(brMatch[0].length, " ");
  if (brReplacement.length !== brMatch[0].length) {
    throw new Error("ByteRange replacement exceeded placeholder width");
  }

  const patched = Buffer.from(rawBytes);
  patched.write(brReplacement, brMatch.index, "latin1");

  // Compute genuine PKCS#7 detached signature via openssl over the two ByteRange slices
  const tmpDir = fs.mkdtempSync("/tmp/pdfjutsu-sig-");
  try {
    const keyPath = path.join(tmpDir, "key.pem");
    const certPath = path.join(tmpDir, "cert.pem");
    const dataPath = path.join(tmpDir, "payload.bin");
    const sigOutPath = path.join(tmpDir, "sig.der");

    execFileSync("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes",
      "-keyout", keyPath, "-out", certPath,
      "-days", "365", "-subj", "/CN=PDFJutsu Test Signer/O=PDFJutsu",
    ], { stdio: "ignore" });

    const payload = Buffer.concat([
      patched.subarray(0, contentsStart),
      patched.subarray(contentsEnd),
    ]);
    fs.writeFileSync(dataPath, payload);

    execFileSync("openssl", [
      "cms", "-sign", "-binary", "-in", dataPath,
      "-signer", certPath, "-inkey", keyPath,
      "-outform", "DER", "-out", sigOutPath,
    ], { stdio: "ignore" });

    const sigHex = fs.readFileSync(sigOutPath).toString("hex").toUpperCase();
    if (sigHex.length > SIG_PLACEHOLDER_HEX_LEN) {
      throw new Error(`Signature hex (${sigHex.length}) exceeds placeholder (${SIG_PLACEHOLDER_HEX_LEN})`);
    }
    const paddedHex = sigHex.padEnd(SIG_PLACEHOLDER_HEX_LEN, "0");
    patched.write(`<${paddedHex}>`, contentsStart, "latin1");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return patched;
}

async function main() {
  const generators = [
    ["01-word-business.pdf", generateWordBusiness],
    ["02-canva-flyer.pdf", generateCanvaFlyer],
    ["03-latex-technical.pdf", generateLatexTechnical],
    ["04-browser-print.pdf", generateBrowserPrint],
    ["05-invoice-subset.pdf", generateInvoiceSubset],
    ["06-urdu-rtl.pdf", generateUrduRtl],
    ["07-arabic-rtl.pdf", generateArabicRtl],
    ["08-scanned-image-only.pdf", generateScannedImageOnly],
    ["09-digitally-signed.pdf", generateDigitallySigned],
  ];

  for (const [filename, fn] of generators) {
    const bytes = await fn();
    const outPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(outPath, bytes);
    console.log(`Generated ${filename} (${(bytes.length / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
