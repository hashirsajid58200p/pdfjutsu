#!/usr/bin/env node
/**
 * Phase 0 Real-World Shareable PDF Test Corpus Generator (45 PDFs)
 *
 * Produces 100% redistributable (MIT / CC0 self-authored) PDFs using real PDF
 * engines available on this machine:
 *   - Chromium Print-to-PDF (Skia PDF)
 *   - LibreOffice Writer & Calc headless (from real OOXML .docx & .csv)
 *   - Ghostscript (pdfwrite re-distillation & 150-DPI rasterized scans)
 *   - qpdf (AES-256 user-password & owner-restricted encryption)
 *   - pdf-lib + OpenSSL CMS (AcroForm interactive forms, PKCS#7 detached signatures,
 *     and realistic legacy non-Unicode Urdu stripped/scrambled ToUnicode CMaps)
 *
 * Writes fixtures/corpus/manifest.json with ground-truth audit metadata and actual
 * `pdfinfo` Producer strings for every file.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const engineReq = createRequire(path.resolve(__dirname, "../../packages/engine/package.json"));
const {
  PDFDocument,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFHexString,
  PDFString,
  PDFRawStream,
  StandardFonts,
  rgb,
} = engineReq("pdf-lib");
const OUT_DIR = __dirname;
const PY_OFFICE_BUILDER = path.join(__dirname, "build_office_docs.py");

function findChromeExecutable() {
  const candidates = [];
  const pwCache = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(pwCache)) {
    for (const entry of fs.readdirSync(pwCache)) {
      const p = path.join(pwCache, entry, "chrome-linux64", "chrome");
      if (fs.existsSync(p)) candidates.push(p);
    }
  }
  candidates.push("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function readPdfInfo(filePath, password = "") {
  const args = [];
  if (password) args.push("-upw", password);
  args.push(filePath);
  try {
    const out = execFileSync("pdfinfo", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const info = {};
    for (const line of out.split("\n")) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        info[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
    return {
      producer: info.Producer || "Unknown",
      creator: info.Creator || "",
      pdfVersion: info["PDF version"] || "",
      pages: Number(info.Pages || 1),
      encrypted: info.Encrypted || "no",
    };
  } catch (err) {
    return {
      producer: "Encrypted / Unreadable without password",
      creator: "",
      pdfVersion: "",
      pages: 0,
      encrypted: "yes",
    };
  }
}

async function renderHtmlToPdf(browser, html, outPath, pdfOpts = {}) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "18mm", bottom: "18mm", left: "18mm", right: "18mm" },
      ...pdfOpts,
    });
    fs.writeFileSync(outPath, bytes);
  } finally {
    await page.close();
  }
}

function wrapHtml(body, extraCss = "", dir = "ltr", lang = "en") {
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    color: #111827;
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    font-size: 13px;
    line-height: 1.55;
    background: #ffffff;
  }
  h1 { font-size: 20px; margin: 0 0 10px 0; color: #0f172a; }
  h2 { font-size: 14px; margin: 14px 0 6px 0; color: #1e293b; }
  p { margin: 0 0 10px 0; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: start; }
  th { background: #f1f5f9; font-weight: 700; }
  .muted { color: #64748b; font-size: 11px; }
  ${extraCss}
</style>
</head>
<body>
${body}
</body>
</html>`;
}

/**
 * Builds all Chromium Print-to-PDF specs (real Skia PDF output with subsetted CID fonts
 * and genuine HarfBuzz glyph shaping).
 */
function getChromiumSpecs() {
  return [
    // 01 — Directly reproduces all 5 rows of the Phase 0 audit table on one page!
    {
      id: "01-chrome-audit-suite",
      file: "01-chrome-audit-suite.pdf",
      category: "audit-suite",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <div class="label">[0] CHROMIUM PRINT AUDIT FIXTURE</div>
        <div class="block">
          <div class="label">[1] ENGLISH SUBSET LINE (NO DIGIT 9, NO UPPERCASE A IN THIS FONT)</div>
          <div class="en-subset">Quarterly budget review for northern depot: $2,400 due on 12 May 2026.</div>
        </div>
        <div class="block">
          <div class="label">[2] URDU SENTENCE (NASKH)</div>
          <div class="ur-naskh" dir="rtl" lang="ur">پاکستان میں دستاویزات کی درست ترمیم اب براؤزر میں ممکن ہے۔</div>
        </div>
        <div class="block">
          <div class="label">[3] HINDI LINE (DEVANAGARI)</div>
          <div class="hi-line" lang="hi">भारत में दस्तावेज़ संपादन अब सीधे ब्राउज़र में सुरक्षित रूप से उपलब्ध है।</div>
        </div>
        <div class="block">
          <div class="label">[4] CHINESE LINE (SIMPLIFIED CJK)</div>
          <div class="zh-line" lang="zh-CN">本地浏览器文档编辑工具支持中文段落的无损修改与导出。</div>
        </div>
        <div class="block">
          <div class="label">[5] WRAPPED PARAGRAPH (4 LINES)</div>
          <div class="wrapped-para">When a user revises an existing paragraph inside a printed report, the editor should group all four lines into one reflowable block so adding extra words wraps cleanly without overlapping the next line or overflowing the right margin.</div>
        </div>
        `,
        `
        .label { font-family: "Liberation Mono", monospace; font-size: 9px; color: #64748b; margin-bottom: 4px; letter-spacing: 0.04em; }
        .block { margin-bottom: 22px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
        .en-subset { font-family: "DejaVu Serif", serif; font-size: 13.5px; color: #111827; }
        .ur-naskh { font-family: "Noto Naskh Arabic", serif; font-size: 16px; line-height: 1.9; text-align: right; }
        .hi-line { font-family: "Noto Sans Devanagari", sans-serif; font-size: 14px; line-height: 1.7; }
        .zh-line { font-family: "Noto Sans CJK SC", sans-serif; font-size: 14px; line-height: 1.7; }
        .wrapped-para { font-family: "Liberation Sans", sans-serif; font-size: 12.5px; line-height: 1.5; width: 410px; }
        `,
      ),
      auditCases: [
        {
          label: "English subset line (adds missing '9' and 'A')",
          script: "latin",
          expectedSourceText: "Quarterly budget review for northern depot: $2,400 due on 12 May 2026.",
          expectedExtractProbe: "Quarterly budget review",
          replacementText: "Annual budget review for northern depot: $9,400 due on 19 May 2026.",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "Quarterly budget",
        },
        {
          label: "Urdu sentence (Naskh)",
          script: "urdu-naskh",
          expectedSourceText: "پاکستان میں دستاویزات کی درست ترمیم اب براؤزر میں ممکن ہے۔",
          expectedExtractProbe: "پاکستان",
          replacementText: "اردو دستاویز کی درست تبدیلی مکمل ہوگئی ہے۔",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "پاکستان",
          anchorLabel: "[2] URDU SENTENCE",
          nextAnchorLabel: "[3] HINDI LINE",
        },
        {
          label: "Hindi line (Devanagari)",
          script: "hindi",
          expectedSourceText: "भारत में दस्तावेज़ संपादन अब सीधे ब्राउज़र में सुरक्षित रूप से उपलब्ध है।",
          expectedExtractProbe: "भारत",
          replacementText: "हिंदी दस्तावेज़ का सटीक संपादन अब पूरी तरह तैयार है।",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "भारत",
          anchorLabel: "[3] HINDI LINE",
          nextAnchorLabel: "[4] CHINESE LINE",
        },
        {
          label: "Chinese line (Simplified CJK)",
          script: "chinese",
          expectedSourceText: "本地浏览器文档编辑工具支持中文段落的无损修改与导出。",
          expectedExtractProbe: "本地浏览器",
          replacementText: "中文文档现已支持离线精准排版与无损保存。",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "本地",
          anchorLabel: "[4] CHINESE LINE",
          nextAnchorLabel: "[5] WRAPPED PARAGRAPH",
        },
        {
          label: "Wrapped paragraph (4 lines, reflow check)",
          script: "latin",
          expectedSourceText:
            "When a user revises an existing paragraph inside a printed report, the editor should group all four lines into one reflowable block so adding extra words wraps cleanly without overlapping the next line or overflowing the right margin.",
          expectedExtractProbe: "When a user revises",
          replacementText:
            "When a team member significantly expands and revises an existing paragraph inside a printed quarterly report, the PDF editor must automatically reflow every remaining word across lines cleanly.",
          expectedUnit: "paragraph",
          expectedLineCount: 4,
          matchHint: "When a user revises",
          anchorLabel: "[5] WRAPPED PARAGRAPH",
        },
      ],
    },

    // 02 — English tight subset
    {
      id: "02-chrome-latin-subset",
      file: "02-chrome-latin-subset.pdf",
      category: "latin",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 style="font-family:'DejaVu Sans',sans-serif">Operations Summary</h1>
        <p style="font-family:'DejaVu Sans',sans-serif">Monthly server check passed with low error counts on 14 June 2026.</p>
        <p style="font-family:'DejaVu Sans',sans-serif">Total fee due: $1,240 before closing time.</p>
        `,
      ),
      auditCases: [
        {
          label: "Subsetted DejaVu Sans edit introducing missing glyphs (A, Q, Z, 9, 8)",
          script: "latin",
          expectedSourceText: "Total fee due: $1,240 before closing time.",
          expectedExtractProbe: "Total fee due",
          replacementText: "Adjusted Quota Zone fee: $9,840 before closing time.",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "Total fee due",
        },
      ],
    },

    // 03 — Wrapped multi-paragraph English article
    {
      id: "03-chrome-latin-wrapped",
      file: "03-chrome-latin-wrapped.pdf",
      category: "latin",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1>Field Maintenance Handbook</h1>
        <p class="col">Regular inspection of optical sensors prevents unexpected calibration drift during peak operating hours. Technicians should log baseline voltage readings at the start of every Monday shift and record ambient humidity next to the serial number.</p>
        <p class="col">If any connector shows surface oxidation, disconnect the primary power rail before applying contact cleaner. Allow ten full minutes for evaporation prior to restoring standby load across the cabinet.</p>
        `,
        `.col { width: 430px; text-align: justify; }`,
      ),
      auditCases: [
        {
          label: "Justified 4-line wrapped paragraph reflow",
          script: "latin",
          expectedSourceText: "Regular inspection of optical sensors prevents unexpected calibration drift during peak operating hours.",
          expectedExtractProbe: "Regular inspection",
          replacementText: "Weekly scheduled inspection of precision optical sensors prevents unexpected calibration drift across every regional depot during peak operating hours.",
          expectedUnit: "paragraph",
          expectedLineCount: 4,
          matchHint: "Regular inspection",
        },
      ],
    },

    // 04 — Multi-column newsletter
    {
      id: "04-chrome-latin-multicolumn",
      file: "04-chrome-latin-multicolumn.pdf",
      category: "multicolumn",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1>Regional Dispatch — Two-Column Issue</h1>
        <div class="grid">
          <div>
            <h2>North Branch Update</h2>
            <p>North deliveries reached 98.4% on-time arrival across twenty-two routes this month.</p>
            <p>Cold-chain telemetry stayed within target range on every truck.</p>
          </div>
          <div>
            <h2>South Branch Update</h2>
            <p>South warehouse expanded sorting capacity by forty percent after rack installation.</p>
            <p>Weekend dispatch hours now begin at 06:00 local time.</p>
          </div>
        </div>
        `,
        `.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 12px; }`,
      ),
      auditCases: [
        {
          label: "Left column line isolated from right column",
          script: "latin",
          expectedSourceText: "North Branch Update",
          expectedExtractProbe: "North Branch Update",
          replacementText: "North Hub Weekly Status",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "North Branch",
        },
      ],
    },

    // 05 — Financial table
    {
      id: "05-chrome-latin-table",
      file: "05-chrome-latin-table.pdf",
      category: "table",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1>Quarterly Expense Ledger</h1>
        <table>
          <thead><tr><th>Code</th><th>Category</th><th>Q3 Actual</th><th>Q4 Forecast</th><th>Owner</th></tr></thead>
          <tbody>
            <tr><td>EXP-01</td><td>Cloud Hosting</td><td>$4,120</td><td>$4,350</td><td>Infra</td></tr>
            <tr><td>EXP-02</td><td>Font Licensing</td><td>$1,800</td><td>$0</td><td>Design</td></tr>
            <tr><td>EXP-03</td><td>Test Hardware</td><td>$2,640</td><td>$3,100</td><td>QA</td></tr>
            <tr><td>EXP-04</td><td>Security Audit</td><td>$5,500</td><td>$5,500</td><td>SecOps</td></tr>
          </tbody>
        </table>
        `,
      ),
      auditCases: [
        {
          label: "Single table cell edit without merging adjacent columns",
          script: "latin",
          expectedSourceText: "Cloud Hosting",
          expectedExtractProbe: "Cloud Hosting",
          replacementText: "Edge Hosting",
          expectedUnit: "cell",
          expectedLineCount: 1,
          matchHint: "Cloud Hosting",
        },
      ],
    },

    // 06 — Styled & rotated text
    {
      id: "06-chrome-latin-styled-rotated",
      file: "06-chrome-latin-styled-rotated.pdf",
      category: "styled",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 style="color:#b91c1c">Confidential Draft — Review Copy</h1>
        <p>Standard body copy with <strong style="color:#1d4ed8">bold blue emphasis</strong> and <em>italic commentary</em> on the same baseline.</p>
        <div class="stamp">APPROVED FOR ARCHIVE</div>
        <div class="rot">ROTATED MARGIN LABEL -15 DEG</div>
        `,
        `
        .stamp { margin-top: 32px; display: inline-block; border: 2px solid #047857; color: #047857; padding: 8px 16px; font-weight: 700; transform: rotate(-12deg); }
        .rot { margin-top: 56px; color: #7c3aed; font-weight: 700; transform: rotate(-15deg); transform-origin: left center; }
        `,
      ),
      auditCases: [
        {
          label: "Colored heading edit preserving color & font size",
          script: "latin",
          expectedSourceText: "Confidential Draft — Review Copy",
          expectedExtractProbe: "Confidential Draft",
          replacementText: "Final Release — Approved Copy",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "Confidential Draft",
        },
      ],
    },

    // 07 — Chromium Urdu Naskh
    {
      id: "07-chrome-urdu-naskh",
      file: "07-chrome-urdu-naskh.pdf",
      category: "urdu-naskh",
      script: "urdu-naskh",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ur">تجارتی معاہدہ اور شرائط</h1>
        <p class="ur">یہ معاہدہ فریقین کے مابین باہمی رضامندی سے طے پایا ہے۔</p>
        <p class="ur">تمام ادائیگیاں مقررہ تاریخ تک بینک کھاتے میں جمع کرائی جائیں گی۔</p>
        <p class="ur">کسی بھی تبدیلی کی صورت میں تحریری اطلاع لازم ہوگی۔</p>
        `,
        `.ur { font-family: "Noto Naskh Arabic", serif; font-size: 16px; line-height: 2; } h1.ur { font-size: 22px; }`,
        "rtl",
        "ur",
      ),
      auditCases: [
        {
          label: "Urdu Naskh sentence replacement",
          script: "urdu-naskh",
          expectedSourceText: "یہ معاہدہ فریقین کے مابین باہمی رضامندی سے طے پایا ہے۔",
          expectedExtractProbe: "معاہدہ",
          replacementText: "یہ نیا معاہدہ مکمل تصدیق کے بعد نافذ العمل ہے۔",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "معاہدہ",
        },
      ],
    },

    // 08 — Chromium Urdu Nastaliq
    {
      id: "08-chrome-urdu-nastaliq",
      file: "08-chrome-urdu-nastaliq.pdf",
      category: "urdu-nastaliq",
      script: "urdu-nastaliq",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="nas">سرکاری اعلامیہ — محکمہ تعلیم</h1>
        <p class="nas">تمام طلبہ اور اساتذہ کو مطلع کیا جاتا ہے کہ سالانہ امتحانات مارچ میں شروع ہوں گے۔</p>
        <p class="nas">داخلہ فارم جمع کرانے کی آخری تاریخ پندرہ فروری مقرر کی گئی ہے۔</p>
        `,
        `.nas { font-family: "Noto Nastaliq Urdu", serif; font-size: 16px; line-height: 2.5; } h1.nas { font-size: 20px; }`,
        "rtl",
        "ur",
      ),
      auditCases: [
        {
          label: "Urdu Nastaliq sentence edit (tests diagonal GPOS + Nastaliq preservation)",
          script: "urdu-nastaliq",
          expectedSourceText: "تمام طلبہ اور اساتذہ کو مطلع کیا جاتا ہے کہ سالانہ امتحانات مارچ میں شروع ہوں گے۔",
          expectedExtractProbe: "امتحانات",
          replacementText: "سالانہ امتحانات کا نیا شیڈول یکم اپریل سے نافذ ہوگا۔",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "امتحانات",
        },
      ],
    },

    // 09 — Chromium Urdu Nastaliq wrapped paragraph
    {
      id: "09-chrome-urdu-nastaliq-wrapped",
      file: "09-chrome-urdu-nastaliq-wrapped.pdf",
      category: "urdu-nastaliq",
      script: "urdu-nastaliq",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="nas">اداریہ — مقامی سافٹ ویئر کا مستقبل</h1>
        <p class="nas wrap">موجودہ دور میں اردو دستاویزات کو براؤزر کے اندر محفوظ طریقے سے ترمیم کرنا ایک اہم ضرورت بن چکا ہے۔ جب صارف کسی جملے میں تبدیلی کرے تو پورے پیراگراف کی ترتیب اور خط نستعلیق کی خوبصورتی برقرار رہنی چاہیے تاکہ فائل خراب نہ ہو۔</p>
        `,
        `.nas { font-family: "Noto Nastaliq Urdu", serif; font-size: 14px; line-height: 2.5; } .wrap { width: 390px; }`,
        "rtl",
        "ur",
      ),
      auditCases: [
        {
          label: "Wrapped Urdu Nastaliq multi-line paragraph",
          script: "urdu-nastaliq",
          expectedSourceText: "موجودہ دور میں اردو دستاویزات کو براؤزر کے اندر محفوظ طریقے سے ترمیم کرنا ایک اہم ضرورت بن چکا ہے۔",
          expectedExtractProbe: "دستاویزات",
          replacementText: "جدید دور میں اردو پی ڈی ایف فائلوں کی درست ترمیم اب ممکن ہے۔",
          expectedUnit: "paragraph",
          expectedLineCount: 4,
          matchHint: "دستاویزات",
        },
      ],
    },

    // 12 — Chromium Urdu RTL table
    {
      id: "12-chrome-urdu-table",
      file: "12-chrome-urdu-table.pdf",
      category: "table",
      script: "urdu-naskh",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ur">تجارتی رسید — لاہور</h1>
        <table class="ur">
          <thead><tr><th>تفصیل</th><th>تعداد</th><th>فی یونٹ</th><th>کل رقم</th></tr></thead>
          <tbody>
            <tr><td>کاغذ کا رم (A4)</td><td>10</td><td>1,450</td><td>14,500</td></tr>
            <tr><td>سیاہی کارتوس</td><td>4</td><td>3,200</td><td>12,800</td></tr>
            <tr><td>جلد سازی خدمات</td><td>2</td><td>2,500</td><td>5,000</td></tr>
          </tbody>
        </table>
        `,
        `.ur { font-family: "Noto Naskh Arabic", serif; font-size: 14px; } th, td { text-align: right; }`,
        "rtl",
        "ur",
      ),
      auditCases: [
        {
          label: "Urdu table cell edit",
          script: "urdu-naskh",
          expectedSourceText: "سیاہی کارتوس",
          expectedExtractProbe: "سیاہی",
          replacementText: "پرنٹر ٹونر پیک",
          expectedUnit: "cell",
          expectedLineCount: 1,
          matchHint: "سیاہی",
        },
      ],
    },

    // 13 — Chromium Urdu BiDi mixed
    {
      id: "13-chrome-urdu-bidi-mixed",
      file: "13-chrome-urdu-bidi-mixed.pdf",
      category: "bidi",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ur">مخلوط اردو اور انگریزی رپورٹ (ISO-27001)</h1>
        <p class="ur">کل بل کی رقم PKR 52,500 مقرر ہے اور رابطہ نمبر +92-300-1234567 درج ہے۔</p>
        <p class="ur">سسٹم PDFJutsu ورژن 2.4 تاریخ 2026-12-27 کو مکمل جانچ کے بعد جاری ہوا۔</p>
        `,
        `.ur { font-family: "Noto Naskh Arabic", "Liberation Sans", serif; font-size: 15px; line-height: 2; }`,
        "rtl",
        "ur",
      ),
      auditCases: [
        {
          label: "Mixed BiDi Urdu + currency + phone number",
          script: "bidi",
          expectedSourceText: "کل بل کی رقم PKR 52,500 مقرر ہے اور رابطہ نمبر +92-300-1234567 درج ہے۔",
          expectedExtractProbe: "52,500",
          replacementText: "کل بل کی رقم PKR 68,900 مقرر ہے اور رابطہ نمبر +92-321-7654321 درج ہے۔",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "52,500",
        },
      ],
    },

    // 14 — Chromium Arabic Naskh
    {
      id: "14-chrome-arabic-naskh",
      file: "14-chrome-arabic-naskh.pdf",
      category: "arabic",
      script: "arabic",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ar">اتفاقية تقديم الخدمات التقنية</h1>
        <p class="ar">يلتزم المزود بتسليم جميع الوثائق الإلكترونية في الموعد المتفق عليه دون تأخير.</p>
        <p class="ar">لا يجوز تعديل البنود الأساسية إلا بموافقة خطية من الطرفين.</p>
        `,
        `.ar { font-family: "Noto Naskh Arabic", serif; font-size: 16px; line-height: 2; }`,
        "rtl",
        "ar",
      ),
      auditCases: [
        {
          label: "Arabic Naskh sentence with Lam-Alef ligatures",
          script: "arabic",
          expectedSourceText: "لا يجوز تعديل البنود الأساسية إلا بموافقة خطية من الطرفين.",
          expectedExtractProbe: "تعديل",
          replacementText: "يسمح بتحديث البنود بعد المراجعة القانونية الكاملة.",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "تعديل",
        },
      ],
    },

    // 15 — Chromium Arabic with full diacritics (tashkeel)
    {
      id: "15-chrome-arabic-diacritics",
      file: "15-chrome-arabic-diacritics.pdf",
      category: "arabic",
      script: "arabic",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ar">نَصٌّ عَرَبِيٌّ مَشْكُولٌ بِالكَامِلِ</h1>
        <p class="ar">يُحَافِظُ المُحَرِّرُ عَلَى التَّشْكِيلِ وَالحَرَكَاتِ وَالشَّدَّةِ دُونَ تَشْوِيهٍ.</p>
        <p class="ar">العِلْمُ نُورٌ يُضِيءُ طَرِيقَ الإِنْسَانِ فِي كُلِّ زَمَانٍ وَمَكَانٍ.</p>
        `,
        `.ar { font-family: "Noto Naskh Arabic", serif; font-size: 17px; line-height: 2.2; }`,
        "rtl",
        "ar",
      ),
      auditCases: [
        {
          label: "Vocalized Arabic with combining harakat marks",
          script: "arabic",
          expectedSourceText: "يُحَافِظُ المُحَرِّرُ عَلَى التَّشْكِيلِ وَالحَرَكَاتِ وَالشَّدَّةِ دُونَ تَشْوِيهٍ.",
          expectedExtractProbe: "التَّشْكِيلِ",
          replacementText: "تَمَّ تَحْدِيثُ النَّصِّ المَشْكُولِ بِنَجَاحٍ تَامٍّ.",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "المُحَر",
        },
      ],
    },

    // 16 — Chromium Arabic BiDi mixed
    {
      id: "16-chrome-arabic-bidi-mixed",
      file: "16-chrome-arabic-bidi-mixed.pdf",
      category: "bidi",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ar">تقرير الأداء التقني — Q4 2026</h1>
        <p class="ar">يدعم محرك PDFJutsu معالجة ملفات PDF محلياً بنسبة 100% لعام ٢٠٢٦ دون اتصال.</p>
        `,
        `.ar { font-family: "Noto Naskh Arabic", "Liberation Sans", serif; font-size: 15px; line-height: 2; }`,
        "rtl",
        "ar",
      ),
      auditCases: [
        {
          label: "Arabic + English + Western & Arabic-Indic digits",
          script: "bidi",
          expectedSourceText: "يدعم محرك PDFJutsu معالجة ملفات PDF محلياً بنسبة 100% لعام ٢٠٢٦ دون اتصال.",
          expectedExtractProbe: "PDFJutsu",
          replacementText: "يوفر نظام PDFJutsu تحريراً آمناً بنسبة 100% لعام ٢٠٢٧ محلياً.",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "PDFJutsu",
        },
      ],
    },

    // 18 — Chromium Arabic table
    {
      id: "18-chrome-arabic-table",
      file: "18-chrome-arabic-table.pdf",
      category: "table",
      script: "arabic",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="ar">جدول الأسعار والخدمات</h1>
        <table class="ar">
          <thead><tr><th>الخدمة</th><th>المدة</th><th>التكلفة</th></tr></thead>
          <tbody>
            <tr><td>مراجعة المستندات القانونية</td><td>3 أيام</td><td>1,200 ريال</td></tr>
            <tr><td>الترجمة المعتمدة للعقود</td><td>5 أيام</td><td>2,400 ريال</td></tr>
          </tbody>
        </table>
        `,
        `.ar { font-family: "Noto Naskh Arabic", serif; font-size: 14px; } th, td { text-align: right; }`,
        "rtl",
        "ar",
      ),
      auditCases: [
        {
          label: "Arabic table cell edit",
          script: "arabic",
          expectedSourceText: "الترجمة المعتمدة للعقود",
          expectedExtractProbe: "الترجمة",
          replacementText: "التدقيق اللغوي الفوري",
          expectedUnit: "cell",
          expectedLineCount: 1,
          matchHint: "الترجمة",
        },
      ],
    },

    // 19 — Chromium Hindi Sans Devanagari
    {
      id: "19-chrome-hindi-sans",
      file: "19-chrome-hindi-sans.pdf",
      category: "hindi",
      script: "hindi",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="hi">प्रशासनिक सूचना — देवनागरी लिपि</h1>
        <p class="hi">कृपया ध्यान दें कि सभी आवेदन पत्र ऑनलाइन पोर्टल के माध्यम से स्वीकार किए जाएंगे।</p>
        <p class="hi">संयुक्त अक्षर जैसे क्षत्रिय, विज्ञान, और प्रदर्शन का सही प्रतिपादन अनिवार्य है।</p>
        `,
        `.hi { font-family: "Noto Sans Devanagari", sans-serif; font-size: 15px; line-height: 1.85; }`,
        "ltr",
        "hi",
      ),
      auditCases: [
        {
          label: "Hindi Devanagari conjuncts & matras edit",
          script: "hindi",
          expectedSourceText: "संयुक्त अक्षर जैसे क्षत्रिय, विज्ञान, और प्रदर्शन का सही प्रतिपादन अनिवार्य है।",
          expectedExtractProbe: "विज्ञान",
          replacementText: "देवनागरी लिपि में सभी मात्राओं और संयुक्ताक्षरों का सही मुद्रण आवश्यक है।",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "संयुक्त",
        },
      ],
    },

    // 20 — Chromium Hindi Serif wrapped paragraph
    {
      id: "20-chrome-hindi-serif",
      file: "20-chrome-hindi-serif.pdf",
      category: "hindi",
      script: "hindi",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="hi">वार्षिक शिक्षा प्रतिवेदन</h1>
        <p class="hi wrap">इस वर्ष ग्रामीण क्षेत्रों के विद्यालयों में डिजिटल पुस्तकालय की स्थापना से छात्रों की पठन क्षमता में उल्लेखनीय सुधार दर्ज किया गया है। शिक्षकों के लिए नियमित प्रशिक्षण कार्यशालाएँ आयोजित की गईं ताकि आधुनिक शिक्षण सामग्री का प्रभावी उपयोग सुनिश्चित हो सके।</p>
        `,
        `.hi { font-family: "Noto Serif Devanagari", serif; font-size: 13.5px; line-height: 1.8; } .wrap { width: 410px; }`,
        "ltr",
        "hi",
      ),
      auditCases: [
        {
          label: "Wrapped Hindi Serif paragraph edit",
          script: "hindi",
          expectedSourceText: "इस वर्ष ग्रामीण क्षेत्रों के विद्यालयों में डिजिटल पुस्तकालय की स्थापना",
          expectedExtractProbe: "पुस्तकालय",
          replacementText: "आगामी सत्र में सभी विद्यालयों में आधुनिक विज्ञान प्रयोगशाला स्थापित की जाएगी।",
          expectedUnit: "paragraph",
          expectedLineCount: 4,
          matchHint: "ग्रामीण",
        },
      ],
    },

    // 21 — Chromium Hindi + Latin mixed
    {
      id: "21-chrome-hindi-mixed-latin",
      file: "21-chrome-hindi-mixed-latin.pdf",
      category: "bidi",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="hi">तकनीकी बिल — API v2.4 सेवा</h1>
        <p class="hi">कुल देय राशि ₹48,900 (INR) है — संदर्भ संख्या DOC-2026-912।</p>
        `,
        `.hi { font-family: "Noto Sans Devanagari", "Liberation Sans", sans-serif; font-size: 14.5px; }`,
        "ltr",
        "hi",
      ),
      auditCases: [
        {
          label: "Mixed Hindi + English + Rupee currency",
          script: "hindi",
          expectedSourceText: "कुल देय राशि ₹48,900 (INR) है — संदर्भ संख्या DOC-2026-912।",
          expectedExtractProbe: "48,900",
          replacementText: "कुल संशोधित राशि ₹54,200 (INR) है — संदर्भ संख्या DOC-2026-999।",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "48,900",
        },
      ],
    },

    // 23 — Chromium Hindi table
    {
      id: "23-chrome-hindi-table",
      file: "23-chrome-hindi-table.pdf",
      category: "table",
      script: "hindi",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="hi">अंकतालिका — सत्र 2026</h1>
        <table class="hi">
          <thead><tr><th>विषय</th><th>पूर्णांक</th><th>प्राप्तांक</th><th>स्थिति</th></tr></thead>
          <tbody>
            <tr><td>गणित</td><td>100</td><td>92</td><td>उत्तीर्ण</td></tr>
            <tr><td>भौतिक विज्ञान</td><td>100</td><td>88</td><td>उत्तीर्ण</td></tr>
            <tr><td>हिंदी साहित्य</td><td>100</td><td>95</td><td>उत्तीर्ण</td></tr>
          </tbody>
        </table>
        `,
        `.hi { font-family: "Noto Sans Devanagari", sans-serif; font-size: 13.5px; }`,
        "ltr",
        "hi",
      ),
      auditCases: [
        {
          label: "Hindi table cell edit",
          script: "hindi",
          expectedSourceText: "भौतिक विज्ञान",
          expectedExtractProbe: "भौतिक",
          replacementText: "रसायन विज्ञान",
          expectedUnit: "cell",
          expectedLineCount: 1,
          matchHint: "भौतिक",
        },
      ],
    },

    // 24 — Chromium Chinese Simplified
    {
      id: "24-chrome-chinese-simplified",
      file: "24-chrome-chinese-simplified.pdf",
      category: "chinese",
      script: "chinese",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="zh">产品规格说明书（简体中文）</h1>
        <p class="zh wrap">本设备采用高精度光学传感模块，支持在零下十度至五十度环境下持续稳定运行。所有校准记录均以标准格式保存在本地存储芯片中，用户无需联网即可随时导出完整报告。</p>
        `,
        `.zh { font-family: "Noto Sans CJK SC", sans-serif; font-size: 14px; line-height: 1.85; } .wrap { width: 410px; }`,
        "ltr",
        "zh-CN",
      ),
      auditCases: [
        {
          label: "Simplified Chinese line edit",
          script: "chinese",
          expectedSourceText: "产品规格说明书（简体中文）",
          expectedExtractProbe: "产品规格",
          replacementText: "新版设备技术手册（修订版）",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "产品规格",
        },
      ],
    },

    // 25 — Chromium Chinese Traditional
    {
      id: "25-chrome-chinese-traditional",
      file: "25-chrome-chinese-traditional.pdf",
      category: "chinese",
      script: "chinese",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="zh">正式公告 — 系統維護通知</h1>
        <p class="zh">本公司將於本週六凌晨二時進行資料庫備份與安全更新作業。</p>
        <p class="zh">維護期間所有離線檔案編輯功能均可正常運作，不受任何影響。</p>
        `,
        `.zh { font-family: "Noto Serif CJK TC", serif; font-size: 14.5px; line-height: 1.85; }`,
        "ltr",
        "zh-TW",
      ),
      auditCases: [
        {
          label: "Traditional Chinese Serif sentence edit",
          script: "chinese",
          expectedSourceText: "本公司將於本週六凌晨二時進行資料庫備份與安全更新作業。",
          expectedExtractProbe: "資料庫",
          replacementText: "系統安全升級作業已提前於週五晚間順利完成。",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "資料庫",
        },
      ],
    },

    // 26 — Chromium Chinese + Latin mixed
    {
      id: "26-chrome-chinese-mixed-latin",
      file: "26-chrome-chinese-mixed-latin.pdf",
      category: "chinese",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1 class="zh">订单确认单 — SKU-9082</h1>
        <p class="zh">商品编号 SKU-9082 实付总额 ¥12,800 CNY，预计 2026-12-30 送达。</p>
        `,
        `.zh { font-family: "Noto Sans CJK SC", "Liberation Sans", sans-serif; font-size: 14px; }`,
        "ltr",
        "zh-CN",
      ),
      auditCases: [
        {
          label: "Mixed Chinese + SKU + Yen amount",
          script: "chinese",
          expectedSourceText: "商品编号 SKU-9082 实付总额 ¥12,800 CNY，预计 2026-12-30 送达。",
          expectedExtractProbe: "SKU-9082",
          replacementText: "商品编号 SKU-9099 实付总额 ¥15,600 CNY，预计 2027-01-05 送达。",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "SKU-9082",
        },
      ],
    },

    // 28 — Multi-script 4-language document
    {
      id: "28-chrome-multiscript-4lang",
      file: "28-chrome-multiscript-4lang.pdf",
      category: "bidi",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1>Multilingual Safety Notice</h1>
        <p><strong>English:</strong> Keep emergency exits clear at all times during operating hours.</p>
        <p class="ur" dir="rtl" lang="ur"><strong>اردو:</strong> ہنگامی راستوں کو ہر وقت کھلا اور محفوظ رکھیں۔</p>
        <p class="ar" dir="rtl" lang="ar"><strong>العربية:</strong> يرجى إبقاء مخارج الطوارئ مفتوحة في جميع الأوقات.</p>
        <p class="hi" lang="hi"><strong>हिंदी:</strong> आपातकालीन निकास द्वार को हर समय बाधा-मुक्त रखें।</p>
        <p class="zh" lang="zh-CN"><strong>中文：</strong>营业期间请始终保持紧急出口畅通无阻。</p>
        `,
        `
        .ur { font-family: "Noto Nastaliq Urdu", serif; font-size: 14px; line-height: 2.4; text-align: right; }
        .ar { font-family: "Noto Naskh Arabic", serif; font-size: 15px; line-height: 2; text-align: right; }
        .hi { font-family: "Noto Sans Devanagari", sans-serif; font-size: 14px; }
        .zh { font-family: "Noto Sans CJK SC", sans-serif; font-size: 14px; }
        `,
      ),
      auditCases: [
        {
          label: "Urdu Nastaliq line inside 5-script notice",
          script: "urdu-nastaliq",
          expectedSourceText: "ہنگامی راستوں کو ہر وقت کھلا اور محفوظ رکھیں۔",
          expectedExtractProbe: "ہنگامی",
          replacementText: "ہنگامی اخراج کے تمام دروازے کھلے رکھیں۔",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "ہنگامی",
        },
      ],
    },

    // 29 — LTR English base with embedded RTL Urdu & Arabic quotes
    {
      id: "29-chrome-bidi-ltr-base",
      file: "29-chrome-bidi-ltr-base.pdf",
      category: "bidi",
      script: "mixed",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <h1>Bidirectional Citation Sample</h1>
        <p class="mix">The registry records the Urdu title "<span dir="rtl" class="ur">قومی کتاب خانہ</span>" alongside reference ID REG-402.</p>
        <p class="mix">In Arabic archives, the entry appears as "<span dir="rtl" class="ar">المكتبة الوطنية</span>" under shelf B-14.</p>
        `,
        `
        .mix { font-family: "Liberation Sans", sans-serif; font-size: 13.5px; line-height: 1.9; }
        .ur, .ar { font-family: "Noto Naskh Arabic", serif; font-size: 15px; }
        `,
      ),
      auditCases: [
        {
          label: "LTR English sentence containing inline RTL Urdu quote",
          script: "bidi",
          expectedSourceText: 'The registry records the Urdu title "قومی کتاب خانہ" alongside reference ID REG-402.',
          expectedExtractProbe: "REG-402",
          replacementText: 'The registry records the Urdu title "مرکزی کتب خانہ" alongside reference ID REG-905.',
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "REG-402",
        },
      ],
    },

    // 33 — Canva-style SVG/vector promotional flyer
    {
      id: "33-chrome-canva-style-flyer",
      file: "33-chrome-canva-style-flyer.pdf",
      category: "styled",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <div class="poster">
          <svg class="bg-art" viewBox="0 0 600 820" xmlns="http://www.w3.org/2000/svg">
            <rect width="600" height="820" fill="#0f172a"/>
            <circle cx="520" cy="110" r="170" fill="#1d4ed8" fill-opacity="0.35"/>
            <polygon points="0,680 600,560 600,820 0,820" fill="#0ea5e9" fill-opacity="0.22"/>
            <rect x="44" y="44" width="512" height="732" rx="18" fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="2"/>
          </svg>
          <div class="fg">
            <div class="badge">ANNUAL DESIGN SYMPOSIUM 2026</div>
            <div class="hero">TYPOGRAPHY &amp; PRINT CRAFT</div>
            <div class="sub">Two-day studio workshop covering vector layout, multilingual scripts, and archival print production.</div>
            <div class="price-box">
              <div class="price-label">EARLY REGISTRATION PASS</div>
              <div class="price-val">$49 USD — INCLUDES WORKBOOK</div>
            </div>
            <div class="footer">OCTOBER 18–19  |  CENTRAL ARTS HALL  |  LOCAL EDITION</div>
          </div>
        </div>
        `,
        `
        @page { margin: 0; }
        body { margin: 0; padding: 0; }
        .poster { position: relative; width: 210mm; height: 297mm; overflow: hidden; }
        .bg-art { position: absolute; inset: 0; width: 100%; height: 100%; }
        .fg { position: relative; z-index: 2; padding: 72px 64px; color: #f8fafc; font-family: "Liberation Sans", sans-serif; }
        .badge { display: inline-block; background: #0284c7; padding: 6px 14px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; }
        .hero { margin-top: 32px; font-size: 42px; font-weight: 700; line-height: 1.12; letter-spacing: -0.02em; }
        .sub { margin-top: 20px; font-size: 16px; color: #cbd5e1; max-width: 440px; line-height: 1.6; }
        .price-box { margin-top: 48px; background: rgba(15, 23, 42, 0.85); border: 1px solid #38bdf8; border-radius: 12px; padding: 20px 24px; max-width: 380px; }
        .price-label { font-size: 11px; color: #7dd3fc; letter-spacing: 0.08em; }
        .price-val { margin-top: 6px; font-size: 20px; font-weight: 700; color: #ffffff; }
        .footer { margin-top: 120px; font-size: 12px; color: #94a3b8; letter-spacing: 0.08em; }
        `,
      ),
      pdfOpts: { margin: { top: "0", bottom: "0", left: "0", right: "0" } },
      auditCases: [
        {
          label: "Vector poster price edit without disturbing SVG background",
          script: "latin",
          expectedSourceText: "$49 USD — INCLUDES WORKBOOK",
          expectedExtractProbe: "$49 USD",
          replacementText: "$75 USD — FULL STUDIO KIT",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "$49 USD",
        },
      ],
    },

    // 34 — LaTeX-style two-column academic paper
    {
      id: "34-chrome-latex-style-paper",
      file: "34-chrome-latex-style-paper.pdf",
      category: "multicolumn",
      script: "latin",
      expectedEditable: true,
      isLegacyNonUnicode: false,
      html: wrapHtml(
        `
        <div class="title">Deterministic Glyph Positioning in Subsetted PDF Streams</div>
        <div class="authors">A. Rahman, S. Verma, L. Chen — Open Document Systems Lab</div>
        <div class="abstract"><strong>Abstract.</strong> We analyze baseline preservation, OpenType GPOS offset projection, and ToUnicode reconstruction when rewriting complex script text objects inside existing PDF content streams without re-rasterizing unaffected regions.</div>
        <div class="cols">
          <div class="col">
            <h2>1. Introduction</h2>
            <p>Portable Document Format streams store visual glyph indices rather than logical sentences. When complex scripts such as Nastaliq Urdu or Devanagari are exported by modern browsers, a single sentence frequently fragments into dozens of positioned text operators.</p>
            <p class="eq">x<sub>i+1</sub> = x<sub>i</sub> + Δx<sub>adv</sub>(g<sub>i</sub>) · s / U<sub>em</sub></p>
          </div>
          <div class="col">
            <h2>2. Methodology</h2>
            <p>We evaluate candidate editors using pixel-level difference masks and round-trip Unicode extraction across forty-five benchmark documents spanning five writing systems, tables, interactive forms, and encrypted wrappers.</p>
          </div>
        </div>
        `,
        `
        body { font-family: "Liberation Serif", serif; }
        .title { text-align: center; font-size: 19px; font-weight: 700; margin-bottom: 6px; }
        .authors { text-align: center; font-size: 11.5px; color: #334155; margin-bottom: 14px; }
        .abstract { font-size: 11px; margin: 0 28px 18px 28px; text-align: justify; line-height: 1.5; }
        .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
        .col p { font-size: 11.5px; text-align: justify; line-height: 1.5; }
        .eq { font-family: "DejaVu Serif", serif; text-align: center !important; margin: 12px 0; font-style: italic; }
        `,
      ),
      auditCases: [
        {
          label: "Academic paper title edit preserving serif layout",
          script: "latin",
          expectedSourceText: "Deterministic Glyph Positioning in Subsetted PDF Streams",
          expectedExtractProbe: "Deterministic Glyph",
          replacementText: "Verified Glyph Positioning in Multilingual PDF Streams",
          expectedUnit: "line",
          expectedLineCount: 1,
          matchHint: "Deterministic Glyph",
        },
      ],
    },
  ];
}

/**
 * Adds a valid detached PKCS#7 /Sig dictionary using OpenSSL CMS onto any PDF bytes.
 */
async function signPdfBytes(inputBytes, reason, signerName) {
  const doc = await PDFDocument.load(inputBytes);
  const page = doc.getPage(0);
  const SIG_HEX_LEN = 8192;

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
    Contents: PDFHexString.of("0".repeat(SIG_HEX_LEN)),
    Reason: PDFString.of(reason),
    M: PDFString.of("D:20261227100000Z"),
    Name: PDFString.of(signerName),
  });
  const sigRef = doc.context.register(sigDict);

  const widgetDict = doc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Widget"),
    FT: PDFName.of("Sig"),
    Rect: [48, 48, 280, 96],
    V: sigRef,
    T: PDFString.of("Signature1"),
    F: 4,
    P: page.ref,
  });
  const widgetRef = doc.context.register(widgetDict);

  const existingAnnots = page.node.get(PDFName.of("Annots"));
  if (existingAnnots && typeof existingAnnots.push === "function") {
    existingAnnots.push(widgetRef);
  } else {
    page.node.set(PDFName.of("Annots"), doc.context.obj([widgetRef]));
  }
  doc.catalog.set(
    PDFName.of("AcroForm"),
    doc.context.obj({
      SigFlags: 3,
      Fields: [widgetRef],
    }),
  );

  const rawBytes = Buffer.from(await doc.save({ useObjectStreams: false }));
  const rawStr = rawBytes.toString("latin1");
  const placeholderTag = `<${"0".repeat(SIG_HEX_LEN)}>`;
  const contentsStart = rawStr.indexOf(placeholderTag);
  if (contentsStart === -1) throw new Error("Missing /Contents placeholder in signed PDF");
  const contentsEnd = contentsStart + placeholderTag.length;

  const brPattern = /\/ByteRange\s*\[\s*0\s+1000000000\s+1000000000\s+1000000000\s*\]/;
  const brMatch = rawStr.match(brPattern);
  if (!brMatch || brMatch.index === undefined) throw new Error("Missing /ByteRange placeholder");

  const byteRangeValues = [0, contentsStart, contentsEnd, rawBytes.length - contentsEnd];
  const brReplacement = `/ByteRange [ ${byteRangeValues.join(" ")} ]`.padEnd(brMatch[0].length, " ");
  const patched = Buffer.from(rawBytes);
  patched.write(brReplacement, brMatch.index, "latin1");

  const tmpDir = fs.mkdtempSync("/tmp/pdfjutsu-p0-sig-");
  try {
    const keyPath = path.join(tmpDir, "key.pem");
    const certPath = path.join(tmpDir, "cert.pem");
    const dataPath = path.join(tmpDir, "payload.bin");
    const sigOutPath = path.join(tmpDir, "sig.der");
    execFileSync(
      "openssl",
      [
        "req", "-x509", "-newkey", "rsa:2048", "-nodes",
        "-keyout", keyPath, "-out", certPath,
        "-days", "365", "-subj", `/CN=${signerName}/O=PDFJutsu Corpus`,
      ],
      { stdio: "ignore" },
    );
    fs.writeFileSync(
      dataPath,
      Buffer.concat([patched.subarray(0, contentsStart), patched.subarray(contentsEnd)]),
    );
    execFileSync(
      "openssl",
      [
        "cms", "-sign", "-binary", "-in", dataPath,
        "-signer", certPath, "-inkey", keyPath,
        "-outform", "DER", "-out", sigOutPath,
      ],
      { stdio: "ignore" },
    );
    const sigHex = fs.readFileSync(sigOutPath).toString("hex").toUpperCase();
    patched.write(`<${sigHex.padEnd(SIG_HEX_LEN, "0")}>`, contentsStart, "latin1");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return patched;
}

/**
 * Builds interactive AcroForm PDFs using pdf-lib.
 */
async function buildAcroFormPdf(outPath, variant) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();

  if (variant === "application") {
    page.drawText("APPLICANT REGISTRATION FORM", { x: 54, y: 780, size: 17, font: fontBold, color: rgb(0.08, 0.14, 0.28) });
    page.drawText("Complete all fields below and retain a local copy for your records.", { x: 54, y: 758, size: 10.5, font: fontReg, color: rgb(0.35, 0.38, 0.45) });

    page.drawText("Full Legal Name:", { x: 54, y: 715, size: 11, font: fontBold });
    const nameField = form.createTextField("applicant.fullName");
    nameField.setText("Tariq Mahmood");
    nameField.addToPage(page, { x: 175, y: 706, width: 320, height: 22 });

    page.drawText("Email Address:", { x: 54, y: 675, size: 11, font: fontBold });
    const emailField = form.createTextField("applicant.email");
    emailField.setText("tariq@example.org");
    emailField.addToPage(page, { x: 175, y: 666, width: 320, height: 22 });

    page.drawText("Preferred Script:", { x: 54, y: 635, size: 11, font: fontBold });
    const scriptDropdown = form.createDropdown("applicant.script");
    scriptDropdown.addOptions(["Latin", "Urdu", "Arabic", "Hindi", "Chinese"]);
    scriptDropdown.select("Urdu");
    scriptDropdown.addToPage(page, { x: 175, y: 626, width: 180, height: 22 });

    page.drawText("Confirm On-Device Privacy Policy:", { x: 54, y: 590, size: 11, font: fontBold });
    const agreeBox = form.createCheckBox("applicant.agree");
    agreeBox.check();
    agreeBox.addToPage(page, { x: 260, y: 586, width: 16, height: 16 });
  } else {
    page.drawText("TAX & EXPENSE REIMBURSEMENT VOUCHER", { x: 54, y: 780, size: 16, font: fontBold, color: rgb(0.1, 0.22, 0.18) });
    page.drawText("Employee ID:", { x: 54, y: 730, size: 11, font: fontBold });
    const idField = form.createTextField("voucher.empId");
    idField.setText("EMP-2048");
    idField.addToPage(page, { x: 160, y: 722, width: 160, height: 22 });

    page.drawText("Claim Amount (USD):", { x: 54, y: 690, size: 11, font: fontBold });
    const amtField = form.createTextField("voucher.amount");
    amtField.setText("420.50");
    amtField.addToPage(page, { x: 190, y: 682, width: 140, height: 22 });

    page.drawText("Department Notes:", { x: 54, y: 645, size: 11, font: fontBold });
    const notesField = form.createTextField("voucher.notes");
    notesField.enableMultiline();
    notesField.setText("Conference travel & workshop printing supplies.");
    notesField.addToPage(page, { x: 54, y: 560, width: 460, height: 74 });
  }

  form.updateFieldAppearances(fontReg);
  fs.writeFileSync(outPath, await doc.save());
}

/**
 * Rasterizes an existing PDF page via pdftoppm (150 DPI JPEG) and wraps it in an
 * image-only PDF with zero text objects (realistic scanned document!).
 */
async function buildScannedPdfFromSource(sourcePdfPath, outPath) {
  const tmpDir = fs.mkdtempSync("/tmp/pdfjutsu-p0-scan-");
  try {
    const prefix = path.join(tmpDir, "page");
    execFileSync("pdftoppm", ["-jpeg", "-r", "150", "-singlefile", sourcePdfPath, prefix], {
      stdio: "ignore",
    });
    const jpgBytes = fs.readFileSync(`${prefix}.jpg`);
    const doc = await PDFDocument.create();
    const img = await doc.embedJpg(jpgBytes);
    const page = doc.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    fs.writeFileSync(outPath, await doc.save());
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Constructs realistic Legacy Non-Unicode Urdu PDFs from a real Chromium Urdu Nastaliq PDF:
 *  - mode "strip": deletes /ToUnicode from every Type0/CID font dict (visually renders
 *    genuine Urdu Nastaliq glyphs, but extraction produces missing-Unicode / empty / U+FFFD).
 *  - mode "scramble": replaces /ToUnicode CMap bfchar targets with legacy ASCII codes
 *    (simulating old InPage / Noori Nastaliq custom 8-bit encodings where visual Urdu
 *    extracts as Latin ASCII nonsense!).
 */
async function buildLegacyNonUnicodeUrduPdf(sourceNastaliqPdfPath, outPath, mode) {
  const srcBytes = fs.readFileSync(sourceNastaliqPdfPath);
  const doc = await PDFDocument.load(srcBytes);

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict) {
      const type = obj.get(PDFName.of("Type"));
      const hasToUnicode = obj.has(PDFName.of("ToUnicode"));
      if (hasToUnicode && type && type.toString() === "/Font") {
        if (mode === "strip") {
          obj.delete(PDFName.of("ToUnicode"));
        } else if (mode === "scramble") {
          // Build a valid CMap that maps glyph CIDs 0x0001..0x01FF to arbitrary ASCII codes
          const lines = [
            "/CIDInit /ProcSet findresource begin",
            "12 dict begin",
            "begincmap",
            "/CIDSystemInfo << /Registry (LegacyUrdu) /Ordering (InPageLike) /Supplement 0 >> def",
            "/CMapName /LegacyUrdu-AsciiCMap def",
            "/CMapType 2 def",
            "1 begincodespacerange",
            "<0000> <FFFF>",
            "endcodespacerange",
          ];
          const asciiChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*?";
          for (let start = 1; start <= 600; start += 100) {
            const count = Math.min(100, 601 - start);
            lines.push(`${count} beginbfchar`);
            for (let cid = start; cid < start + count; cid++) {
              const ch = asciiChars[(cid * 7 + 3) % asciiChars.length];
              const hexCid = cid.toString(16).padStart(4, "0").toUpperCase();
              const hexAscii = ch.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase();
              lines.push(`<${hexCid}> <${hexAscii}>`);
            }
            lines.push("endbfchar");
          }
          lines.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
          const cmapBytes = Buffer.from(lines.join("\n"), "latin1");
          const stream = PDFRawStream.of(doc.context.obj({ Length: cmapBytes.length }), cmapBytes);
          const streamRef = doc.context.register(stream);
          obj.set(PDFName.of("ToUnicode"), streamRef);
        }
      }
    }
  }

  fs.writeFileSync(outPath, await doc.save({ useObjectStreams: false }));
}

async function main() {
  const chromePath = findChromeExecutable();
  if (!chromePath) {
    throw new Error("Could not locate Chrome/Chromium executable for Chromium Print-to-PDF generation.");
  }
  console.log("Using Chromium:", chromePath);

  const manifestEntries = [];

  // 1. Chromium Print-to-PDF documents (23 files)
  const browser = await chromium.launch({ executablePath: chromePath });
  try {
    for (const spec of getChromiumSpecs()) {
      const outPath = path.join(OUT_DIR, spec.file);
      await renderHtmlToPdf(browser, spec.html, outPath, spec.pdfOpts);
      manifestEntries.push({
        id: spec.id,
        file: spec.file,
        category: spec.category,
        producerType: "chromium-print",
        script: spec.script,
        expectedEditable: spec.expectedEditable,
        isLegacyNonUnicode: spec.isLegacyNonUnicode,
        auditCases: spec.auditCases,
      });
    }

    // Extra Chromium files to reach 45 total with strong multi-page, form-style, & script diversity
    const extraChromium = [
      {
        id: "37-chrome-multipage-5p",
        file: "37-chrome-multipage-5p.pdf",
        category: "latin",
        script: "latin",
        expectedEditable: true,
        isLegacyNonUnicode: false,
        html: wrapHtml(
          [1, 2, 3, 4, 5]
            .map(
              (n) => `
              <section class="pg">
                <h1>Operations Ledger — Page ${n} of 5</h1>
                <p>Section ${n} summarizes verified local inventory checks completed on 27 December 2026.</p>
                <p>Warehouse Lot #LOT-00${n}0 status: VERIFIED — 140 pallets accounted for.</p>
              </section>`,
            )
            .join(""),
          `.pg { page-break-after: always; } .pg:last-child { page-break-after: auto; }`,
        ),
        auditCases: [
          {
            label: "Multi-page document page 1 line edit",
            script: "latin",
            expectedSourceText: "Warehouse Lot #LOT-0010 status: VERIFIED — 140 pallets accounted for.",
            expectedExtractProbe: "LOT-0010",
            replacementText: "Warehouse Lot #LOT-0010 status: AUDITED — 165 pallets accounted for.",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "LOT-0010",
          },
        ],
      },
      {
        id: "46-chrome-urdu-kufi-poster",
        file: "46-chrome-urdu-kufi-poster.pdf",
        category: "urdu-naskh",
        script: "urdu-naskh",
        expectedEditable: true,
        isLegacyNonUnicode: false,
        html: wrapHtml(
          `
          <h1 class="kufi">سالانہ کتاب میلہ — کراچی</h1>
          <p class="kufi">مقام: ایکسپو سینٹر کراچی — داخلہ بالکل مفت ہے۔</p>
          <p class="kufi">اوقات: صبح دس بجے سے رات نو بجے تک۔</p>
          `,
          `.kufi { font-family: "Noto Kufi Arabic", sans-serif; font-size: 16px; line-height: 2.1; }`,
          "rtl",
          "ur",
        ),
        auditCases: [
          {
            label: "Urdu Noto Kufi Arabic line edit",
            script: "urdu-naskh",
            expectedSourceText: "مقام: ایکسپو سینٹر کراچی — داخلہ بالکل مفت ہے۔",
            expectedExtractProbe: "کراچی",
            replacementText: "مقام: الحمرا ہال لاہور — داخلہ مفت ہے۔",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "کراچی",
          },
        ],
      },
      {
        id: "47-chrome-arabic-sans",
        file: "47-chrome-arabic-sans.pdf",
        category: "arabic",
        script: "arabic",
        expectedEditable: true,
        isLegacyNonUnicode: false,
        html: wrapHtml(
          `
          <h1 class="ars">دليل المستخدم السريع</h1>
          <p class="ars">افتح أي ملف مستند مباشرة من جهازك دون الحاجة لإنشاء حساب.</p>
          <p class="ars">يتم حفظ النسخة المعدلة بصيغة قياسية متوافقة مع جميع القارئات.</p>
          `,
          `.ars { font-family: "Noto Sans Arabic", sans-serif; font-size: 15px; line-height: 2; }`,
          "rtl",
          "ar",
        ),
        auditCases: [
          {
            label: "Arabic Noto Sans Arabic sentence edit",
            script: "arabic",
            expectedSourceText: "افتح أي ملف مستند مباشرة من جهازك دون الحاجة لإنشاء حساب.",
            expectedExtractProbe: "مستند",
            replacementText: "يمكنك تحرير المستندات محلياً بسرعة وأمان كامل.",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "مستند",
          },
        ],
      },
      {
        id: "48-chrome-hindi-narrow-cols",
        file: "48-chrome-hindi-narrow-cols.pdf",
        category: "multicolumn",
        script: "hindi",
        expectedEditable: true,
        isLegacyNonUnicode: false,
        html: wrapHtml(
          `
          <h1 class="hi">द्वि-स्तंभ समाचार पत्रिका</h1>
          <div class="cols hi">
            <div>
              <h2>उत्तरी क्षेत्र</h2>
              <p>नई रेलवे लाइन का परीक्षण कार्य इस माह सफलतापूर्वक पूरा हुआ।</p>
            </div>
            <div>
              <h2>दक्षिणी क्षेत्र</h2>
              <p>सौर ऊर्जा संयंत्र से उत्पादन क्षमता में तीस प्रतिशत वृद्धि हुई।</p>
            </div>
          </div>
          `,
          `.hi { font-family: "Noto Sans Devanagari", sans-serif; font-size: 13.5px; } .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }`,
          "ltr",
          "hi",
        ),
        auditCases: [
          {
            label: "Hindi two-column isolation & edit",
            script: "hindi",
            expectedSourceText: "उत्तरी क्षेत्र",
            expectedExtractProbe: "उत्तरी",
            replacementText: "पश्चिमी क्षेत्र",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "उत्तरी",
          },
        ],
      },
      {
        id: "49-chrome-chinese-table",
        file: "49-chrome-chinese-table.pdf",
        category: "table",
        script: "chinese",
        expectedEditable: true,
        isLegacyNonUnicode: false,
        html: wrapHtml(
          `
          <h1 class="zh">月度物料采购清单</h1>
          <table class="zh">
            <thead><tr><th>编号</th><th>物料名称</th><th>数量</th><th>单价</th></tr></thead>
            <tbody>
              <tr><td>M-01</td><td>工业级光学镜片</td><td>20</td><td>¥340</td></tr>
              <tr><td>M-02</td><td>铝合金散热支架</td><td>50</td><td>¥120</td></tr>
              <tr><td>M-03</td><td>高精度温控传感器</td><td>15</td><td>¥480</td></tr>
            </tbody>
          </table>
          `,
          `.zh { font-family: "Noto Sans CJK SC", sans-serif; font-size: 13.5px; }`,
          "ltr",
          "zh-CN",
        ),
        auditCases: [
          {
            label: "Chinese table cell edit",
            script: "chinese",
            expectedSourceText: "铝合金散热支架",
            expectedExtractProbe: "铝合金",
            replacementText: "碳纤维支撑框架",
            expectedUnit: "cell",
            expectedLineCount: 1,
            matchHint: "铝合金",
          },
        ],
      },
    ];

    for (const spec of extraChromium) {
      const outPath = path.join(OUT_DIR, spec.file);
      await renderHtmlToPdf(browser, spec.html, outPath);
      manifestEntries.push({
        id: spec.id,
        file: spec.file,
        category: spec.category,
        producerType: "chromium-print",
        script: spec.script,
        expectedEditable: spec.expectedEditable,
        isLegacyNonUnicode: spec.isLegacyNonUnicode,
        auditCases: spec.auditCases,
      });
    }
  } finally {
    await browser.close();
  }

  // 2. LibreOffice Writer (.docx -> PDF) & Calc (.csv -> PDF) — 8 real Office PDFs
  const loTmp = fs.mkdtempSync("/tmp/pdfjutsu-p0-lo-");
  const loProfile = path.join(loTmp, "profile");
  try {
    execFileSync("python3", [PY_OFFICE_BUILDER, loTmp], { stdio: "inherit" });
    const officeSources = [
      {
        src: "10-libreoffice-urdu-naskh.docx",
        id: "10-libreoffice-urdu-naskh",
        category: "urdu-naskh",
        producerType: "libreoffice-writer-docx",
        script: "urdu-naskh",
        auditCases: [
          {
            label: "LibreOffice DOCX Urdu Naskh sentence",
            script: "urdu-naskh",
            expectedSourceText: "یہ دستاویز لبرے آفس کے ذریعے اردو نسخ خط میں تیار کی گئی ہے۔",
            expectedExtractProbe: "دستاویز",
            replacementText: "یہ دستاویز کامیابی سے ترمیم کر دی گئی ہے۔",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "دستاویز",
          },
        ],
      },
      {
        src: "11-libreoffice-urdu-nastaliq.docx",
        id: "11-libreoffice-urdu-nastaliq",
        category: "urdu-nastaliq",
        producerType: "libreoffice-writer-docx",
        script: "urdu-nastaliq",
        auditCases: [
          {
            label: "LibreOffice DOCX Urdu Nastaliq sentence",
            script: "urdu-nastaliq",
            expectedSourceText: "پاکستان میں دفتری خط و کتابت کے لیے نستعلیق خط سب سے زیادہ استعمال ہوتا ہے۔",
            expectedExtractProbe: "نستعلیق",
            replacementText: "نستعلیق خط میں اردو تحریر کی درست تبدیلی۔",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "نستعلیق",
          },
        ],
      },
      {
        src: "17-libreoffice-arabic-docx.docx",
        id: "17-libreoffice-arabic-docx",
        category: "arabic",
        producerType: "libreoffice-writer-docx",
        script: "arabic",
        auditCases: [
          {
            label: "LibreOffice DOCX Arabic sentence",
            script: "arabic",
            expectedSourceText: "نؤكد استلام الطلب التجاري ومراجعة جميع البنود المالية بدقة تامة.",
            expectedExtractProbe: "التجاري",
            replacementText: "تمت الموافقة النهائية على جميع البنود المالية.",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "التجاري",
          },
        ],
      },
      {
        src: "22-libreoffice-hindi-docx.docx",
        id: "22-libreoffice-hindi-docx",
        category: "hindi",
        producerType: "libreoffice-writer-docx",
        script: "hindi",
        auditCases: [
          {
            label: "LibreOffice DOCX Hindi sentence",
            script: "hindi",
            expectedSourceText: "सभी विभागों को सूचित किया जाता है कि वार्षिक लेखा परीक्षा अगले सप्ताह प्रारंभ होगी।",
            expectedExtractProbe: "वार्षिक",
            replacementText: "वार्षिक लेखा परीक्षा अब अगले माह प्रारंभ की जाएगी।",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "वार्षिक",
          },
        ],
      },
      {
        src: "27-libreoffice-chinese-docx.docx",
        id: "27-libreoffice-chinese-docx",
        category: "chinese",
        producerType: "libreoffice-writer-docx",
        script: "chinese",
        auditCases: [
          {
            label: "LibreOffice DOCX Simplified Chinese sentence",
            script: "chinese",
            expectedSourceText: "本文件用于测试简体中文段落的提取、选择与无损文本替换能力。",
            expectedExtractProbe: "简体中文",
            replacementText: "所有简体中文内容均已在本地完成无损更新。",
            expectedUnit: "line",
            expectedLineCount: 1,
            matchHint: "简体中文",
          },
        ],
      },
      {
        src: "30-libreoffice-word-memo.docx",
        id: "30-libreoffice-word-memo",
        category: "latin",
        producerType: "libreoffice-writer-docx",
        script: "latin",
        auditCases: [
          {
            label: "LibreOffice DOCX Latin wrapped paragraph",
            script: "latin",
            expectedSourceText: "Please review the quarterly infrastructure budget before Friday afternoon.",
            expectedExtractProbe: "quarterly infrastructure",
            replacementText: "Please review the updated annual infrastructure budget before Monday noon.",
            expectedUnit: "paragraph",
            expectedLineCount: 3,
            matchHint: "quarterly infrastructure",
          },
        ],
      },
      {
        src: "31-libreoffice-word-table.docx",
        id: "31-libreoffice-word-table",
        category: "table",
        producerType: "libreoffice-writer-docx",
        script: "latin",
        auditCases: [
          {
            label: "LibreOffice DOCX table total cell",
            script: "latin",
            expectedSourceText: "$2,450.00",
            expectedExtractProbe: "$2,450.00",
            replacementText: "$3,890.00",
            expectedUnit: "cell",
            expectedLineCount: 1,
            matchHint: "$2,450.00",
          },
        ],
      },
      {
        src: "32-libreoffice-calc-sheet.csv",
        id: "32-libreoffice-calc-sheet",
        category: "table",
        producerType: "libreoffice-calc",
        script: "latin",
        auditCases: [
          {
            label: "LibreOffice Calc spreadsheet cell",
            script: "latin",
            expectedSourceText: "Design Studio",
            expectedExtractProbe: "Design Studio",
            replacementText: "Product Design",
            expectedUnit: "cell",
            expectedLineCount: 1,
            matchHint: "Design Studio",
          },
        ],
      },
    ];

    const srcPaths = officeSources.map((s) => path.join(loTmp, s.src));
    execFileSync(
      "libreoffice",
      [
        `-env:UserInstallation=file://${loProfile}`,
        "--headless",
        "--convert-to",
        "pdf",
        "--outdir",
        OUT_DIR,
        ...srcPaths,
      ],
      { stdio: "inherit" },
    );

    for (const s of officeSources) {
      manifestEntries.push({
        id: s.id,
        file: `${s.id}.pdf`,
        category: s.category,
        producerType: s.producerType,
        script: s.script,
        expectedEditable: true,
        isLegacyNonUnicode: false,
        auditCases: s.auditCases,
      });
    }
  } finally {
    fs.rmSync(loTmp, { recursive: true, force: true });
  }

  // 3. Ghostscript re-distilled PDFs (2 files: Latin & Urdu)
  execFileSync(
    "gs",
    [
      "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.5",
      `-sOutputFile=${path.join(OUT_DIR, "35-gs-redistilled-latin.pdf")}`,
      path.join(OUT_DIR, "30-libreoffice-word-memo.pdf"),
    ],
    { stdio: "ignore" },
  );
  manifestEntries.push({
    id: "35-gs-redistilled-latin",
    file: "35-gs-redistilled-latin.pdf",
    category: "latin",
    producerType: "ghostscript-pdfwrite",
    script: "latin",
    expectedEditable: true,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Ghostscript pdfwrite re-distilled Latin heading",
        script: "latin",
        expectedSourceText: "INTERNAL MEMORANDUM — Q4 OPERATIONS",
        expectedExtractProbe: "INTERNAL MEMORANDUM",
        replacementText: "EXTERNAL BULLETIN — Q1 OPERATIONS",
        expectedUnit: "line",
        expectedLineCount: 1,
        matchHint: "INTERNAL MEMORANDUM",
      },
    ],
  });

  // 4. Interactive AcroForm PDFs (2 files)
  await buildAcroFormPdf(path.join(OUT_DIR, "36-acroform-application.pdf"), "application");
  manifestEntries.push({
    id: "36-acroform-application",
    file: "36-acroform-application.pdf",
    category: "form",
    producerType: "pdf-lib-acroform",
    script: "latin",
    expectedEditable: true,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "AcroForm static heading + interactive form field presence",
        script: "latin",
        expectedSourceText: "APPLICANT REGISTRATION FORM",
        expectedExtractProbe: "APPLICANT REGISTRATION",
        replacementText: "CANDIDATE ENROLLMENT FORM",
        expectedUnit: "field",
        expectedLineCount: 1,
        matchHint: "APPLICANT REGISTRATION",
      },
    ],
  });

  await buildAcroFormPdf(path.join(OUT_DIR, "44-acroform-voucher.pdf"), "voucher");
  manifestEntries.push({
    id: "44-acroform-voucher",
    file: "44-acroform-voucher.pdf",
    category: "form",
    producerType: "pdf-lib-acroform",
    script: "latin",
    expectedEditable: true,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "AcroForm reimbursement voucher heading",
        script: "latin",
        expectedSourceText: "TAX & EXPENSE REIMBURSEMENT VOUCHER",
        expectedExtractProbe: "REIMBURSEMENT VOUCHER",
        replacementText: "TRAVEL & EXPENSE CLAIM VOUCHER",
        expectedUnit: "field",
        expectedLineCount: 1,
        matchHint: "REIMBURSEMENT VOUCHER",
      },
    ],
  });

  // 5. Realistic Rasterized Scanned PDFs (2 files: 150 DPI Latin & Urdu Nastaliq)
  await buildScannedPdfFromSource(
    path.join(OUT_DIR, "31-libreoffice-word-table.pdf"),
    path.join(OUT_DIR, "38-scan-latin-150dpi.pdf"),
  );
  manifestEntries.push({
    id: "38-scan-latin-150dpi",
    file: "38-scan-latin-150dpi.pdf",
    category: "scan",
    producerType: "raster-scan-150dpi",
    script: "latin",
    expectedEditable: false,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Scanned Latin invoice (image-only; must detect as scanned, no direct text edit)",
        script: "latin",
        expectedSourceText: "",
        expectedExtractProbe: "",
        replacementText: "",
        expectedUnit: "none",
        expectedLineCount: 0,
      },
    ],
  });

  await buildScannedPdfFromSource(
    path.join(OUT_DIR, "08-chrome-urdu-nastaliq.pdf"),
    path.join(OUT_DIR, "39-scan-urdu-150dpi.pdf"),
  );
  manifestEntries.push({
    id: "39-scan-urdu-150dpi",
    file: "39-scan-urdu-150dpi.pdf",
    category: "scan",
    producerType: "raster-scan-150dpi",
    script: "urdu-nastaliq",
    expectedEditable: false,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Scanned Urdu Nastaliq notice (image-only; must detect as scanned)",
        script: "urdu-nastaliq",
        expectedSourceText: "",
        expectedExtractProbe: "",
        replacementText: "",
        expectedUnit: "none",
        expectedLineCount: 0,
      },
    ],
  });

  // 6. Digitally Signed PKCS#7 PDFs (2 files: Latin & Urdu)
  const signedLatin = await signPdfBytes(
    fs.readFileSync(path.join(OUT_DIR, "30-libreoffice-word-memo.pdf")),
    "Signed Operations Memo Approval",
    "PDFJutsu Corpus Signer",
  );
  fs.writeFileSync(path.join(OUT_DIR, "40-signed-latin-pkcs7.pdf"), signedLatin);
  manifestEntries.push({
    id: "40-signed-latin-pkcs7",
    file: "40-signed-latin-pkcs7.pdf",
    category: "signed",
    producerType: "pkcs7-signed-libreoffice",
    script: "latin",
    expectedEditable: false,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Digitally signed Latin PDF (must detect signature & warn before editing)",
        script: "latin",
        expectedSourceText: "INTERNAL MEMORANDUM — Q4 OPERATIONS",
        expectedExtractProbe: "INTERNAL MEMORANDUM",
        replacementText: "MODIFIED MEMORANDUM",
        expectedUnit: "line",
        expectedLineCount: 1,
        matchHint: "INTERNAL MEMORANDUM",
      },
    ],
  });

  const signedUrdu = await signPdfBytes(
    fs.readFileSync(path.join(OUT_DIR, "07-chrome-urdu-naskh.pdf")),
    "Signed Urdu Contract Approval",
    "PDFJutsu Urdu Signer",
  );
  fs.writeFileSync(path.join(OUT_DIR, "41-signed-urdu-pkcs7.pdf"), signedUrdu);
  manifestEntries.push({
    id: "41-signed-urdu-pkcs7",
    file: "41-signed-urdu-pkcs7.pdf",
    category: "signed",
    producerType: "pkcs7-signed-chromium",
    script: "urdu-naskh",
    expectedEditable: false,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Digitally signed Urdu Naskh PDF (must detect signature & warn)",
        script: "urdu-naskh",
        expectedSourceText: "تجارتی معاہدہ اور شرائط",
        expectedExtractProbe: "تجارتی",
        replacementText: "ترمیم شدہ معاہدہ",
        expectedUnit: "line",
        expectedLineCount: 1,
        matchHint: "تجارتی",
      },
    ],
  });

  // 7. Password-Protected Encrypted PDFs via qpdf (2 files)
  execFileSync(
    "qpdf",
    [
      "--encrypt", "pdfjutsu-test", "owner-secret", "256", "--",
      path.join(OUT_DIR, "02-chrome-latin-subset.pdf"),
      path.join(OUT_DIR, "42-password-user-aes256.pdf"),
    ],
    { stdio: "ignore" },
  );
  manifestEntries.push({
    id: "42-password-user-aes256",
    file: "42-password-user-aes256.pdf",
    category: "password",
    producerType: "qpdf-aes256-user-pw",
    script: "latin",
    password: "pdfjutsu-test",
    expectedEditable: true,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "AES-256 user-password PDF (reject without password, open with password)",
        script: "latin",
        expectedSourceText: "Operations Summary",
        expectedExtractProbe: "Operations Summary",
        replacementText: "Operations Audit 2026",
        expectedUnit: "line",
        expectedLineCount: 1,
        matchHint: "Operations Summary",
      },
    ],
  });

  execFileSync(
    "qpdf",
    [
      "--encrypt", "", "owner-secret", "256", "--modify=none", "--extract=n", "--",
      path.join(OUT_DIR, "05-chrome-latin-table.pdf"),
      path.join(OUT_DIR, "43-password-owner-restricted.pdf"),
    ],
    { stdio: "ignore" },
  );
  manifestEntries.push({
    id: "43-password-owner-restricted",
    file: "43-password-owner-restricted.pdf",
    category: "password",
    producerType: "qpdf-aes256-owner-restricted",
    script: "latin",
    expectedEditable: false,
    isLegacyNonUnicode: false,
    auditCases: [
      {
        label: "Owner-password restricted PDF (empty user password, modify=none)",
        script: "latin",
        expectedSourceText: "Quarterly Expense Ledger",
        expectedExtractProbe: "Quarterly Expense",
        replacementText: "Modified Expense Ledger",
        expectedUnit: "line",
        expectedLineCount: 1,
        matchHint: "Quarterly Expense",
      },
    ],
  });

  // 8. Legacy Non-Unicode Urdu PDFs (2 files — recorded separately in docs/BASELINE.md!)
  await buildLegacyNonUnicodeUrduPdf(
    path.join(OUT_DIR, "08-chrome-urdu-nastaliq.pdf"),
    path.join(OUT_DIR, "45-legacy-urdu-no-tounicode.pdf"),
    "strip",
  );
  manifestEntries.push({
    id: "45-legacy-urdu-no-tounicode",
    file: "45-legacy-urdu-no-tounicode.pdf",
    category: "legacy-non-unicode-urdu",
    producerType: "legacy-urdu-stripped-tounicode",
    script: "urdu-nastaliq",
    expectedEditable: false,
    isLegacyNonUnicode: true,
    legacyNote:
      "Simulates legacy Urdu PDFs (e.g. old InPage / Noori Nastaliq print drivers) with missing /ToUnicode CMap: visually renders crisp Nastaliq Urdu, but text extraction fails or emits replacement characters.",
    auditCases: [
      {
        label: "Legacy Urdu without /ToUnicode CMap (visual Urdu, broken extraction)",
        script: "urdu-nastaliq",
        expectedSourceText: "سرکاری اعلامیہ — محکمہ تعلیم",
        expectedExtractProbe: "اعلامیہ",
        replacementText: "نیا اعلامیہ",
        expectedUnit: "line",
        expectedLineCount: 1,
      },
    ],
  });

  await buildLegacyNonUnicodeUrduPdf(
    path.join(OUT_DIR, "08-chrome-urdu-nastaliq.pdf"),
    path.join(OUT_DIR, "50-legacy-urdu-ascii-cmap.pdf"),
    "scramble",
  );
  manifestEntries.push({
    id: "50-legacy-urdu-ascii-cmap",
    file: "50-legacy-urdu-ascii-cmap.pdf",
    category: "legacy-non-unicode-urdu",
    producerType: "legacy-urdu-inpage-style-ascii-cmap",
    script: "urdu-nastaliq",
    expectedEditable: false,
    isLegacyNonUnicode: true,
    legacyNote:
      "Simulates InPage 2000/3.x legacy custom 8-bit font encoding: renders visual Urdu Nastaliq glyphs while /ToUnicode maps CIDs to scrambled Latin ASCII characters.",
    auditCases: [
      {
        label: "Legacy Urdu with InPage-style scrambled ASCII /ToUnicode (extracts gibberish)",
        script: "urdu-nastaliq",
        expectedSourceText: "سرکاری اعلامیہ — محکمہ تعلیم",
        expectedExtractProbe: "اعلامیہ",
        replacementText: "نیا اعلامیہ",
        expectedUnit: "line",
        expectedLineCount: 1,
      },
    ],
  });

  // Sort deterministically by filename and enrich with real pdfinfo metadata + byte size
  manifestEntries.sort((a, b) => a.file.localeCompare(b.file));
  let totalBytes = 0;
  for (const entry of manifestEntries) {
    const fp = path.join(OUT_DIR, entry.file);
    const stat = fs.statSync(fp);
    totalBytes += stat.size;
    const info = readPdfInfo(fp, entry.password || "");
    entry.byteLength = stat.size;
    entry.pdfInfo = info;
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    license: "MIT / CC0 self-authored shareable test corpus",
    totalFiles: manifestEntries.length,
    totalBytes,
    missingExternalProducersNote: [
      "Microsoft Word (Windows/macOS desktop export)",
      "Google Docs (native web Download as PDF export)",
      "Canva (native web PDF Print/Standard export)",
      "LaTeX (TeXLive pdflatex/xelatex/lualatex — not installed in container)",
      "InPage (proprietary legacy Windows Urdu desktop publisher)",
    ],
    files: manifestEntries,
  };

  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    `Generated ${manifestEntries.length} corpus PDFs (${(totalBytes / 1024 / 1024).toFixed(2)} MB total) -> ${path.join(OUT_DIR, "manifest.json")}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
