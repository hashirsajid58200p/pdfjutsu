#!/usr/bin/env node
/**
 * Phase 0 Automated Baseline Audit Runner
 *
 * Evaluates all 50 shareable PDFs in fixtures/corpus/ through PdfJutsuEngine,
 * judging every result by:
 *   1. Rendered pixels (before/after PNGs saved for visual inspection)
 *   2. Bounding-box overlap & leftover original text objects
 *   3. HarfBuzz glyph coverage (.notdef / tofu box detection on the chosen font)
 *   4. Re-extracted text via PDFium, pdfjs-dist, and poppler pdftotext
 *   5. Selection granularity (object count vs logical line / paragraph / table cell / form field)
 *
 * Never trusts editText() returning without error as proof of success.
 * Outputs:
 *   - docs/baseline-evidence/*.png (rendered visual evidence)
 *   - docs/baseline-evidence/audit-results.json (structured raw findings)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CORPUS_DIR = path.join(ROOT, "fixtures/corpus");
const EVIDENCE_DIR = path.join(ROOT, "docs/baseline-evidence");
const FONTS_DIR = path.join(ROOT, "packages/engine/fonts");

const engineReq = createRequire(path.resolve(ROOT, "packages/engine/package.json"));
const { PNG } = engineReq("pngjs");
const pdfjsLib = await import(
  path.resolve(ROOT, "packages/engine/node_modules/pdfjs-dist/legacy/build/pdf.mjs")
);
const { PdfJutsuEngine, shapeWithHarfBuzz } = await import(
  path.resolve(ROOT, "packages/engine/dist/index.js")
);

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const FALLBACK_FONT_FILES = {
  sans: { name: "Liberation Sans", family: "Liberation Sans", weight: 400, italic: false, file: "LiberationSans-Regular.ttf" },
  "sans-bold": { name: "Liberation Sans Bold", family: "Liberation Sans", weight: 700, italic: false, file: "LiberationSans-Bold.ttf" },
  serif: { name: "Liberation Serif", family: "Liberation Serif", weight: 400, italic: false, file: "LiberationSerif-Regular.ttf" },
  "serif-bold": { name: "Liberation Serif Bold", family: "Liberation Serif", weight: 700, italic: false, file: "LiberationSerif-Bold.ttf" },
  mono: { name: "Liberation Mono", family: "Liberation Mono", weight: 400, italic: false, file: "LiberationMono-Regular.ttf" },
  arabic: { name: "Noto Naskh Arabic", family: "Noto Naskh Arabic", weight: 400, italic: false, file: "NotoNaskhArabic-Regular.ttf" },
  urdu: { name: "Noto Nastaliq Urdu", family: "Noto Nastaliq Urdu", weight: 400, italic: false, file: "NotoNastaliqUrdu-Regular.ttf" },
};

const FONT_BYTES_BY_NAME = new Map();
for (const [key, meta] of Object.entries(FALLBACK_FONT_FILES)) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, meta.file)));
  meta.bytes = bytes;
  FONT_BYTES_BY_NAME.set(meta.name, bytes);
}

function registerProductionFallbackFonts(engine) {
  for (const [key, meta] of Object.entries(FALLBACK_FONT_FILES)) {
    engine.registerFallbackFont(key, {
      name: meta.name,
      family: meta.family,
      weight: meta.weight,
      italic: meta.italic,
      bytes: meta.bytes,
    });
  }
}

function normalizeForMatch(s) {
  return (s || "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function runPdftotext(pdfBytes, password = "") {
  const tmpFile = path.join("/tmp", `pdfjutsu-audit-${process.pid}-${Math.random().toString(36).slice(2)}.pdf`);
  fs.writeFileSync(tmpFile, pdfBytes);
  try {
    const args = [];
    if (password) args.push("-upw", password);
    args.push(tmpFile, "-");
    return execFileSync("pdftotext", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    return "";
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function extractWithPdfJs(pdfBytes, password = "") {
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(pdfBytes),
    password: password || undefined,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
  } catch (err) {
    return `[pdfjs-error: ${err?.message || err}]`;
  } finally {
    await task.destroy().catch(() => {});
  }
}

function rectsOverlap(a, b, pad = 0) {
  return !(
    a.right + pad <= b.left ||
    b.right + pad <= a.left ||
    a.top + pad <= b.bottom ||
    b.top + pad <= a.bottom
  );
}

function savePng(bitmap, outPath) {
  const png = new PNG({ width: bitmap.width, height: bitmap.height });
  png.data.set(bitmap.rgba);
  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function saveSideBySideCrop(beforeBmp, afterBmp, pageHeightPt, rectPt, outPath, padPt = 18) {
  const scale = beforeBmp.scale;
  const x0 = Math.max(0, Math.floor((rectPt.left - padPt) * scale));
  const x1 = Math.min(beforeBmp.width, Math.ceil((rectPt.right + padPt) * scale));
  const yTopPt = pageHeightPt - rectPt.top;
  const yBotPt = pageHeightPt - rectPt.bottom;
  const y0 = Math.max(0, Math.floor((yTopPt - padPt) * scale));
  const y1 = Math.min(beforeBmp.height, Math.ceil((yBotPt + padPt) * scale));

  const cropW = Math.max(8, x1 - x0);
  const cropH = Math.max(8, y1 - y0);
  const divider = 6;
  const outW = cropW * 2 + divider;
  const outH = cropH;
  const png = new PNG({ width: outW, height: outH });

  // Fill divider with subtle red/slate bar so Before | After split is unmistakable
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const dst = (y * outW + x) * 4;
      png.data[dst] = 220;
      png.data[dst + 1] = 38;
      png.data[dst + 2] = 38;
      png.data[dst + 3] = 255;
    }
  }

  for (let y = 0; y < cropH; y++) {
    const sy = y0 + y;
    for (let x = 0; x < cropW; x++) {
      const sx = x0 + x;
      const srcIdx = (sy * beforeBmp.width + sx) * 4;
      const dstL = (y * outW + x) * 4;
      const dstR = (y * outW + (cropW + divider + x)) * 4;
      png.data[dstL] = beforeBmp.rgba[srcIdx];
      png.data[dstL + 1] = beforeBmp.rgba[srcIdx + 1];
      png.data[dstL + 2] = beforeBmp.rgba[srcIdx + 2];
      png.data[dstL + 3] = beforeBmp.rgba[srcIdx + 3];
      png.data[dstR] = afterBmp.rgba[srcIdx];
      png.data[dstR + 1] = afterBmp.rgba[srcIdx + 1];
      png.data[dstR + 2] = afterBmp.rgba[srcIdx + 2];
      png.data[dstR + 3] = afterBmp.rgba[srcIdx + 3];
    }
  }

  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function countNotdefGlyphs(text, fontBytes) {
  if (!fontBytes || !text) return { total: 0, notdef: 0, ratio: 0 };
  const stripped = text.replace(/\s+/g, "");
  if (!stripped) return { total: 0, notdef: 0, ratio: 0 };
  const shaped = shapeWithHarfBuzz(stripped, fontBytes);
  const notdef = shaped.glyphs.filter((g) => g.glyphId === 0).length;
  return {
    total: shaped.glyphs.length,
    notdef,
    ratio: shaped.glyphs.length > 0 ? notdef / shaped.glyphs.length : 0,
  };
}

function findRegionObjects(pageInfo, auditCase) {
  // 1. If explicit anchorLabel bounds exist (e.g. 01-chrome-audit-suite.pdf), slice strictly by Y band
  if (auditCase.anchorLabel) {
    const normAnchor = (s) => (s || "").replace(/\s+/g, "").toUpperCase();
    const topAnchor =
      pageInfo.lines.find((l) => normAnchor(l.text).includes(normAnchor(auditCase.anchorLabel))) ||
      pageInfo.textObjects.find((o) => o.text.includes(auditCase.anchorLabel));
    const botAnchor = auditCase.nextAnchorLabel
      ? pageInfo.lines.find((l) => normAnchor(l.text).includes(normAnchor(auditCase.nextAnchorLabel))) ||
        pageInfo.textObjects.find((o) => o.text.includes(auditCase.nextAnchorLabel))
      : null;
    if (topAnchor) {
      const maxY = topAnchor.bounds.bottom - 1;
      const minY = botAnchor ? botAnchor.bounds.top + 1 : 0;
      const bandObjs = pageInfo.textObjects.filter(
        (o) => o.bounds.top <= maxY + 4 && o.bounds.bottom >= minY - 4,
      );
      if (bandObjs.length > 0) return bandObjs;
    }
  }

  // 2. Otherwise find an object matching matchHint or any word from expectedExtractProbe / expectedSourceText
  const probes = [
    auditCase.matchHint,
    auditCase.expectedExtractProbe,
    ...(auditCase.expectedSourceText || "").split(/\s+/).filter((w) => w.length >= 2),
  ].filter(Boolean);

  let seedObj = null;
  for (const probe of probes) {
    const normProbe = normalizeForMatch(probe);
    seedObj = pageInfo.textObjects.find((o) => normalizeForMatch(o.text).includes(normProbe));
    if (seedObj) break;
  }

  // Fallback for fragmented per-letter scripts (e.g. Urdu/Hindi/Chinese split into 1-char objects)
  if (!seedObj && auditCase.expectedSourceText) {
    const chars = Array.from(auditCase.expectedSourceText).filter((c) => !/\s/.test(c));
    // Group objects by ~line band and find the band sharing the highest overlap of target chars
    const byLine = new Map();
    for (const o of pageInfo.textObjects) {
      const yKey = Math.round(o.bounds.bottom / 16);
      const arr = byLine.get(yKey) || [];
      arr.push(o);
      byLine.set(yKey, arr);
    }
    let bestScore = 0;
    let bestBand = [];
    for (const arr of byLine.values()) {
      const joined = arr.map((o) => o.text).join("");
      let score = 0;
      for (const ch of chars) {
        if (joined.includes(ch)) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        bestBand = arr;
      }
    }
    if (bestScore >= 3) return bestBand;
  }

  if (!seedObj) return [];

  // Collect all objects sharing the same baseline band (or paragraph band)
  if (auditCase.expectedUnit === "paragraph") {
    const yTop = seedObj.bounds.top + 4;
    const yBottom = seedObj.bounds.bottom - seedObj.fontSize * (auditCase.expectedLineCount + 1.5);
    return pageInfo.textObjects.filter(
      (o) =>
        o.bounds.top <= yTop &&
        o.bounds.bottom >= yBottom &&
        Math.abs(o.bounds.left - seedObj.bounds.left) < 120,
    );
  }

  if (auditCase.expectedUnit === "cell") {
    // Only objects within same baseline AND chained within tight inline gap (never cross cell gutters!)
    const yTol = Math.max(5, seedObj.fontSize * 0.6);
    const sameRow = pageInfo.textObjects
      .filter((o) => Math.abs(o.bounds.bottom - seedObj.bounds.bottom) <= yTol)
      .sort((a, b) => a.bounds.left - b.bounds.left);
    const maxGap = Math.max(8, seedObj.fontSize * 1.15);
    const seedIdx = sameRow.findIndex((o) => o.id === seedObj.id);
    if (seedIdx === -1) return [seedObj];
    let lo = seedIdx;
    let hi = seedIdx;
    while (lo > 0 && sameRow[lo].bounds.left - sameRow[lo - 1].bounds.right <= maxGap) lo--;
    while (hi < sameRow.length - 1 && sameRow[hi + 1].bounds.left - sameRow[hi].bounds.right <= maxGap) hi++;
    return sameRow.slice(lo, hi + 1);
  }

  // Single logical line: group same-baseline objects connected by inline gaps (preserves separate columns!)
  const yTol = Math.max(10, seedObj.fontSize * 1.15);
  const sameRow = pageInfo.textObjects
    .filter((o) => Math.abs(o.bounds.bottom - seedObj.bounds.bottom) <= yTol)
    .sort((a, b) => a.bounds.left - b.bounds.left);
  const maxGap = Math.max(24, seedObj.fontSize * 2.4);
  const seedIdx = sameRow.findIndex((o) => o.id === seedObj.id);
  if (seedIdx === -1) return [seedObj];
  let lo = seedIdx;
  let hi = seedIdx;
  while (lo > 0 && sameRow[lo].bounds.left - sameRow[lo - 1].bounds.right <= maxGap) lo--;
  while (hi < sameRow.length - 1 && sameRow[hi + 1].bounds.left - sameRow[hi].bounds.right <= maxGap) hi++;
  return sameRow.slice(lo, hi + 1);
}

function unionRects(rects) {
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  for (const r of rects) {
    if (r.left < left) left = r.left;
    if (r.bottom < bottom) bottom = r.bottom;
    if (r.right > right) right = r.right;
    if (r.top > top) top = r.top;
  }
  return { left, bottom, right, top };
}

function checkTokenOverlap(expected, actual) {
  const expNorm = normalizeForMatch(expected);
  const actNorm = normalizeForMatch(actual);
  if (!expNorm) return { ok: true, ratio: 1 };
  // For CJK / scripts without spaces, compare characters; otherwise compare tokens
  const hasSpaces = expNorm.includes(" ");
  if (!hasSpaces) {
    const chars = Array.from(expNorm).filter((c) => !/\s/.test(c));
    const hits = chars.filter((c) => actNorm.includes(c)).length;
    return { ok: hits / chars.length >= 0.85, ratio: hits / chars.length };
  }
  const tokens = expNorm.split(" ").filter((t) => t.length >= 2);
  if (tokens.length === 0) return { ok: actNorm.includes(expNorm), ratio: actNorm.includes(expNorm) ? 1 : 0 };
  const hits = tokens.filter((t) => actNorm.includes(t)).length;
  return { ok: hits / tokens.length >= 0.8, ratio: hits / tokens.length };
}

const SAVE_EVIDENCE_FILES = new Set([
  "01-chrome-audit-suite",
  "02-chrome-latin-subset",
  "03-chrome-latin-wrapped",
  "07-chrome-urdu-naskh",
  "08-chrome-urdu-nastaliq",
  "11-libreoffice-urdu-nastaliq",
  "15-chrome-arabic-diacritics",
  "19-chrome-hindi-sans",
  "24-chrome-chinese-simplified",
  "45-legacy-urdu-no-tounicode",
  "50-legacy-urdu-ascii-cmap",
]);

async function auditSingleCase(engine, fileEntry, pdfBytes, auditCase, caseIndex) {
  const password = fileEntry.password || "";
  await engine.openDocument(pdfBytes, fileEntry.file, password);
  const summary = engine.inspectDocumentSummary();
  const pageInfo = engine.inspectPage(0);

  const pdftotextBefore = runPdftotext(pdfBytes, password);
  const pdfjsBefore = await extractWithPdfJs(pdfBytes, password);
  const pdfiumTextBefore = pageInfo.textObjects.map((o) => o.text).join(" ");

  const result = {
    label: auditCase.label,
    script: auditCase.script,
    expectedUnit: auditCase.expectedUnit,
    opens: "PASS",
    selects: "FAIL",
    extracts: "FAIL",
    edits: "FAIL",
    details: {},
    notes: [],
  };

  // --- Scan (image-only) handling ---
  if (fileEntry.category === "scan") {
    result.opens = "PASS";
    result.extracts = pageInfo.isScanned && pageInfo.textObjectCount === 0 ? "N/A (scan)" : "FAIL";
    result.selects = pageInfo.isScanned ? "N/A (scan)" : "FAIL";
    result.edits = pageInfo.isScanned ? "N/A (scan — overlay only)" : "FAIL";
    result.details = {
      isScanned: pageInfo.isScanned,
      textObjectCount: pageInfo.textObjectCount,
      imageObjectCount: pageInfo.imageObjectCount,
    };
    result.notes.push(
      pageInfo.isScanned
        ? `Correctly identified as image-only scan (${pageInfo.imageObjectCount} image, 0 text objects).`
        : "Failed to classify image-only PDF as scanned.",
    );
    return result;
  }

  // --- Legacy non-Unicode Urdu handling ---
  if (fileEntry.isLegacyNonUnicode) {
    const samplePdfium = pdfiumTextBefore.slice(0, 90).replace(/\s+/g, " ");
    const samplePdftotext = pdftotextBefore.slice(0, 90).replace(/\s+/g, " ");
    const hasProbe = normalizeForMatch(pdfiumTextBefore).includes(normalizeForMatch(auditCase.expectedExtractProbe));
    result.opens = "PASS";
    result.extracts = hasProbe ? "PASS" : "FAIL (nonsense/missing CMap)";
    result.selects = "FAIL (unreadable CMap)";
    result.edits = "FAIL (cannot edit reliably without Unicode CMap)";
    result.details = {
      hasCMapErrors: pageInfo.hasCMapErrors,
      cmapErrorCount: pageInfo.cmapErrorCount,
      textObjectCount: pageInfo.textObjectCount,
      pdfiumExtractedSample: samplePdfium,
      pdftotextExtractedSample: samplePdftotext,
    };
    result.notes.push(
      `Visual Urdu Nastaliq renders intact, but PDFium extracts "${samplePdfium}" (cmapErrors=${pageInfo.cmapErrorCount}).`,
    );
    if (SAVE_EVIDENCE_FILES.has(fileEntry.id)) {
      const bmp = engine.renderPage(0, 1.5);
      const pngName = `${fileEntry.id}-render.png`;
      savePng(bmp, path.join(EVIDENCE_DIR, pngName));
      result.details.evidencePng = pngName;
    }
    return result;
  }

  // --- Extraction verdict ---
  const pdfiumOverlap = checkTokenOverlap(auditCase.expectedSourceText, pdfiumTextBefore);
  const pdftotextOverlap = checkTokenOverlap(auditCase.expectedSourceText, pdftotextBefore);
  const probeInPdfium = auditCase.expectedExtractProbe
    ? normalizeForMatch(pdfiumTextBefore).includes(normalizeForMatch(auditCase.expectedExtractProbe))
    : true;
  const probeInPdftotext = auditCase.expectedExtractProbe
    ? normalizeForMatch(pdftotextBefore).includes(normalizeForMatch(auditCase.expectedExtractProbe))
    : true;

  if (pdfiumOverlap.ok && probeInPdfium && !pageInfo.hasCMapErrors) {
    result.extracts = "PASS";
  } else if (probeInPdftotext && !probeInPdfium) {
    result.extracts = "PARTIAL (PDFium split/garbled)";
  } else {
    result.extracts = "FAIL";
  }

  // --- Selection verdict ---
  const regionObjs = findRegionObjects(pageInfo, auditCase);
  const regionObjCount = regionObjs.length;
  const regionLines = pageInfo.lines.filter((l) =>
    l.objectIds.some((id) => regionObjs.some((o) => o.id === id)),
  );

  // Pick the target object a user clicking in the current editor hits:
  // For Chromium RTL split into per-letter objects, pick the object closest to click / matching probe or last/first obj
  let targetObj = null;
  if (auditCase.script === "urdu-naskh" || auditCase.script === "urdu-nastaliq" || auditCase.script === "arabic") {
    // Replicate realistic click on the sentence — often lands on a 1-char / punctuation or single-glyph object!
    const periodOrSmall = regionObjs.find((o) => o.text.trim() === "۔" || o.text.trim() === ".");
    targetObj = periodOrSmall || regionObjs[0] || null;
  } else {
    targetObj =
      regionObjs.find((o) =>
        auditCase.matchHint && normalizeForMatch(o.text).includes(normalizeForMatch(auditCase.matchHint)),
      ) ||
      regionObjs[0] ||
      null;
  }

  // Check if AcroForm interactive fields were missed by inspectPage
  const isAcroFormFieldTest = fileEntry.category === "form";
  const acroFormFieldValuesVisible =
    isAcroFormFieldTest &&
    (pdfiumTextBefore.includes("Tariq Mahmood") || pdfiumTextBefore.includes("EMP-2048"));

  if (auditCase.expectedUnit === "paragraph") {
    result.selects = `FAIL (split into ${regionLines.length} lines / ${regionObjCount} objs; no paragraph unit)`;
  } else if (!targetObj) {
    result.selects = "FAIL (target object not found)";
  } else if (regionObjCount > 1) {
    const singleCoverage = checkTokenOverlap(auditCase.expectedSourceText, targetObj.text);
    if (singleCoverage.ok) {
      result.selects = "PASS";
    } else {
      result.selects = `FAIL (split into ${regionObjCount} objs; 1 click hits "${targetObj.text.slice(0, 24)}")`;
    }
  } else {
    // Single object — also verify line grouper did NOT merge adjacent column/cell
    const matchedLine = pageInfo.lines.find((l) => l.objectIds.includes(targetObj.id));
    if (
      (fileEntry.category === "table" || fileEntry.category === "multicolumn") &&
      matchedLine &&
      matchedLine.objectIds.length > 1 &&
      matchedLine.text.length > auditCase.expectedSourceText.length * 1.6
    ) {
      result.selects = `PARTIAL (line grouper merged neighboring cell/col: "${matchedLine.text.slice(0, 40)}")`;
    } else if (isAcroFormFieldTest && !acroFormFieldValuesVisible) {
      result.selects = "PARTIAL (static label only; AcroForm inputs invisible)";
    } else {
      result.selects = "PASS";
    }
  }

  result.details = {
    pageCount: summary.pageCount,
    hasDigitalSignature: summary.hasDigitalSignature,
    hasCMapErrors: pageInfo.hasCMapErrors,
    textObjectCount: pageInfo.textObjectCount,
    lineCount: pageInfo.lines.length,
    regionObjectCount: regionObjCount,
    regionLineCount: regionLines.length,
    targetObjId: targetObj?.id || null,
    targetObjText: targetObj?.text || null,
    targetObjFont: targetObj?.fontName || null,
    pdfiumExtractRatio: Number(pdfiumOverlap.ratio.toFixed(2)),
    pdftotextExtractRatio: Number(pdftotextOverlap.ratio.toFixed(2)),
    acroFormFieldValuesVisible: isAcroFormFieldTest ? acroFormFieldValuesVisible : undefined,
  };

  if (!targetObj) {
    result.edits = "FAIL (no selectable target object)";
    return result;
  }

  // --- Capture Before bitmap & Execute editText ---
  const renderScale = 2.0;
  const beforeBmp = engine.renderPage(0, renderScale, { captureBaseline: true });
  let editRes = null;
  let editError = null;
  try {
    editRes = await engine.editText(0, targetObj.id, auditCase.replacementText, {
      baselineScale: renderScale,
    });
  } catch (err) {
    editError = err?.message || String(err);
  }

  const afterBmp = engine.renderPage(0, renderScale);
  const afterPageInfo = engine.inspectPage(0);
  const diffReport = engine.computePageDiff(0, renderScale);
  const savedBytes = engine.saveDocument();
  const pdftotextAfter = runPdftotext(savedBytes);
  const pdfjsAfter = await extractWithPdfJs(savedBytes);
  const pdfiumTextAfter = afterPageInfo.textObjects.map((o) => o.text).join(" ");

  // --- Analyze Real Damage (NEVER trust editRes returning ok!) ---
  const damageReasons = [];
  const engineReportedSuccess = editError === null && editRes !== null;

  // 1. Check .notdef (tofu boxes) in the font the engine actually chose!
  let notdefCheck = { total: 0, notdef: 0, ratio: 0 };
  if (editRes) {
    const usedFontName = editRes.fontReport.resolvedFontName;
    const usedBytes = FONT_BYTES_BY_NAME.get(usedFontName);
    if (usedBytes) {
      notdefCheck = countNotdefGlyphs(auditCase.replacementText, usedBytes);
    }
    if (notdefCheck.notdef > 0) {
      damageReasons.push(
        `TOFU_BOXES: ${notdefCheck.notdef}/${notdefCheck.total} glyphs missing (.notdef) in "${usedFontName}"`,
      );
    }
  }

  // 2. Check leftover old text objects in the same region (unremoved fragments!)
  const remainingOldObjs = afterPageInfo.textObjects.filter(
    (o) =>
      o.id !== targetObj.id &&
      regionObjs.some(
        (orig) =>
          orig.id !== targetObj.id &&
          Math.abs(orig.bounds.left - o.bounds.left) < 2 &&
          Math.abs(orig.bounds.bottom - o.bounds.bottom) < 2,
      ),
  );
  if (remainingOldObjs.length > 0 && auditCase.expectedUnit !== "paragraph") {
    damageReasons.push(
      `OLD_TEXT_LEFT_BEHIND: ${remainingOldObjs.length}/${regionObjCount} original objects remained untouched`,
    );
  }

  // 3. Check bounding-box collision between new object and other text objects on the page
  let overlappingObjs = [];
  if (editRes) {
    const updatedObj = afterPageInfo.textObjects.find((o) => o.id === targetObj.id);
    if (updatedObj) {
      overlappingObjs = afterPageInfo.textObjects.filter(
        (o) => o.id !== updatedObj.id && rectsOverlap(updatedObj.bounds, o.bounds, -1),
      );
      if (overlappingObjs.length > 0) {
        damageReasons.push(
          `OVERLAP: edited object overlaps ${overlappingObjs.length} other text object(s)`,
        );
      }
      // Check page right-margin overflow (especially wrapped paragraphs!)
      if (updatedObj.bounds.right > pageInfo.widthPt - 10) {
        damageReasons.push(
          `MARGIN_OVERFLOW: text extends to x=${updatedObj.bounds.right.toFixed(1)}pt (page width=${pageInfo.widthPt.toFixed(1)}pt)`,
        );
      }
    }
  }

  // 4. Paragraph reflow check
  if (auditCase.expectedUnit === "paragraph") {
    damageReasons.push(
      `NO_REFLOW: paragraph split into ${regionLines.length} separate lines; only line 1 modified without reflow`,
    );
  }

  // 5. Nastaliq font downgrade check
  if (
    auditCase.script === "urdu-nastaliq" &&
    editRes &&
    !/nastaliq/i.test(editRes.fontReport.resolvedFontName)
  ) {
    damageReasons.push(
      `NASTALIQ_LOST: substituted "${editRes.fontReport.resolvedFontName}" instead of Nastaliq (presentation-forms fallback)`,
    );
  }

  // 6. Re-extracted text check (did replacement text round-trip, and is old text gone?)
  const newTextInPdfium = checkTokenOverlap(auditCase.replacementText, pdfiumTextAfter);
  const newTextInPdftotext = checkTokenOverlap(auditCase.replacementText, pdftotextAfter);
  if (!newTextInPdfium.ok && !newTextInPdftotext.ok) {
    damageReasons.push(
      `EXTRACT_BROKEN: replacement text did not round-trip (pdfium=${(newTextInPdfium.ratio * 100).toFixed(0)}%, pdftotext=${(newTextInPdftotext.ratio * 100).toFixed(0)}%)`,
    );
  }
  // 6b. RTL ToUnicode / Search check: Presentation Forms-A/B break standard Ctrl+F search in viewers!
  if (
    (auditCase.script === "urdu-naskh" || auditCase.script === "urdu-nastaliq" || auditCase.script === "arabic" || auditCase.script === "bidi") &&
    /[\uFB50-\uFEFF]/.test(pdftotextAfter)
  ) {
    damageReasons.push(
      "SEARCH_COPY_DEGRADED: ToUnicode emits Arabic Presentation Forms (U+FB50..U+FEFF) instead of standard Unicode U+06xx (breaks Ctrl+F search)",
    );
  }

  // 7. Signed / owner-restricted safety check
  if (fileEntry.category === "signed" && engineReportedSuccess) {
    damageReasons.push(
      "SIGNED_EDITED_SILENTLY: engine allowed mutation on digitally signed PDF (breaks cryptographic signature)",
    );
  }
  if (fileEntry.id === "43-password-owner-restricted" && engineReportedSuccess) {
    damageReasons.push(
      "PERMISSION_IGNORED: engine edited owner-restricted (modify=none) PDF without blocking",
    );
  }

  // 8. Font replacement check (subset miss)
  const fontReplaced = Boolean(editRes && editRes.fontReport.tier !== 1);
  if (fontReplaced && editRes) {
    result.notes.push(
      `Font replaced: "${editRes.fontReport.originalFontName}" -> "${editRes.fontReport.resolvedFontName}" (Tier ${editRes.fontReport.tier}, subsetMiss=${editRes.fontReport.wasSubsetMiss}, missing=[${editRes.fontReport.missingChars.join("")}]).`,
    );
  }

  if (editError) {
    result.edits = `FAIL (error: ${editError})`;
  } else if (damageReasons.length > 0) {
    result.edits = `FAIL (damaged; engine returned ok=true)`;
    result.notes.push(...damageReasons);
  } else if (fontReplaced) {
    result.edits = "PASS (font replaced)";
  } else {
    result.edits = "PASS";
  }

  result.details = {
    ...result.details,
    engineReportedSuccess,
    editError,
    fontTier: editRes?.fontReport.tier ?? null,
    resolvedFontName: editRes?.fontReport.resolvedFontName ?? null,
    wasSubsetMiss: editRes?.fontReport.wasSubsetMiss ?? false,
    missingChars: editRes?.fontReport.missingChars ?? [],
    notdefCount: notdefCheck.notdef,
    notdefTotal: notdefCheck.total,
    remainingOldObjects: remainingOldObjs.length,
    overlappingObjects: overlappingObjs.length,
    outsideDiffPercent: Number(diffReport.outsideDiffPercent.toFixed(4)),
    changedInsideRoiPixels: diffReport.changedInsideRoiPixels,
    newTextPdfiumRatio: Number(newTextInPdfium.ratio.toFixed(2)),
    newTextPdftotextRatio: Number(newTextInPdftotext.ratio.toFixed(2)),
    damageReasons,
  };

  // Save rendered Before/After PNG evidence for key cases!
  if (SAVE_EVIDENCE_FILES.has(fileEntry.id)) {
    const slug = `${fileEntry.id}-case${caseIndex + 1}`;
    const regionUnion = unionRects(
      regionObjs
        .map((o) => o.bounds)
        .concat(editRes ? [editRes.updatedBounds] : []),
    );
    const cropName = `${slug}-before-after.png`;
    saveSideBySideCrop(beforeBmp, afterBmp, pageInfo.heightPt, regionUnion, path.join(EVIDENCE_DIR, cropName), 16);
    result.details.evidenceCropPng = cropName;

    // Also save full-page after PNG for 01-chrome-audit-suite case 1..5 individually or key pages
    if (fileEntry.id === "01-chrome-audit-suite") {
      const fullAfterName = `${slug}-full-after.png`;
      savePng(afterBmp, path.join(EVIDENCE_DIR, fullAfterName));
      result.details.evidenceFullPng = fullAfterName;
      if (caseIndex === 0) {
        savePng(beforeBmp, path.join(EVIDENCE_DIR, "01-chrome-audit-suite-full-before.png"));
      }
    }
  }

  return result;
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(CORPUS_DIR, "manifest.json"), "utf8"));
  const engine = new PdfJutsuEngine();
  await engine.init();
  registerProductionFallbackFonts(engine);

  const fileResults = [];

  for (const fileEntry of manifest.files) {
    const filePath = path.join(CORPUS_DIR, fileEntry.file);
    const pdfBytes = new Uint8Array(fs.readFileSync(filePath));
    const entryOut = {
      id: fileEntry.id,
      file: fileEntry.file,
      category: fileEntry.category,
      producerType: fileEntry.producerType,
      producer: fileEntry.pdfInfo?.producer || "Unknown",
      script: fileEntry.script,
      isLegacyNonUnicode: Boolean(fileEntry.isLegacyNonUnicode),
      passwordProtected: Boolean(fileEntry.password),
      passwordRejectedWithoutPw: null,
      cases: [],
    };

    // For user-password encrypted PDF, first verify opening without password fails cleanly!
    if (fileEntry.password) {
      try {
        await engine.openDocument(pdfBytes, fileEntry.file, "");
        entryOut.passwordRejectedWithoutPw = false;
      } catch (err) {
        entryOut.passwordRejectedWithoutPw = String(err?.message || "").includes("PDF_PASSWORD_REQUIRED");
      } finally {
        engine.closeDocument();
      }
    }

    for (let i = 0; i < fileEntry.auditCases.length; i++) {
      const c = fileEntry.auditCases[i];
      try {
        const res = await auditSingleCase(engine, fileEntry, pdfBytes, c, i);
        if (fileEntry.password && entryOut.passwordRejectedWithoutPw) {
          res.opens = "PASS (prompts password, opens with pw)";
        }
        entryOut.cases.push(res);
      } catch (err) {
        entryOut.cases.push({
          label: c.label,
          script: c.script,
          opens: "FAIL",
          selects: "FAIL",
          extracts: "FAIL",
          edits: `FAIL (exception: ${err?.message || err})`,
          details: {},
          notes: [String(err?.stack || err)],
        });
      } finally {
        engine.closeDocument();
      }
    }

    fileResults.push(entryOut);
    const summaryLine = entryOut.cases
      .map((c) => `[open=${c.opens} | sel=${c.selects} | ext=${c.extracts} | edit=${c.edits}]`)
      .join(" ; ");
    console.log(`${fileEntry.file}: ${summaryLine}`);
  }

  // Also produce one combined "all 5 edits applied sequentially" render of 01-chrome-audit-suite.pdf!
  const suiteEntry = manifest.files.find((f) => f.id === "01-chrome-audit-suite");
  if (suiteEntry) {
    const suiteBytes = new Uint8Array(fs.readFileSync(path.join(CORPUS_DIR, suiteEntry.file)));
    await engine.openDocument(suiteBytes, suiteEntry.file);
    const beforeAll = engine.renderPage(0, 1.8, { captureBaseline: true });
    savePng(beforeAll, path.join(EVIDENCE_DIR, "01-suite-all-before.png"));

    for (const c of suiteEntry.auditCases) {
      const pageInfo = engine.inspectPage(0);
      const regionObjs = findRegionObjects(pageInfo, c);
      let targetObj = null;
      if (c.script === "urdu-naskh") {
        targetObj = regionObjs.find((o) => o.text.trim() === "۔") || regionObjs[0];
      } else {
        targetObj =
          regionObjs.find((o) => c.matchHint && normalizeForMatch(o.text).includes(normalizeForMatch(c.matchHint))) ||
          regionObjs[0];
      }
      if (targetObj) {
        await engine.editText(0, targetObj.id, c.replacementText, { baselineScale: 1.8 });
      }
    }
    const afterAll = engine.renderPage(0, 1.8);
    savePng(afterAll, path.join(EVIDENCE_DIR, "01-suite-all-after.png"));
    engine.closeDocument();
  }

  const outJson = {
    auditedAt: new Date().toISOString(),
    totalFiles: fileResults.length,
    totalCases: fileResults.reduce((acc, f) => acc + f.cases.length, 0),
    results: fileResults,
  };
  fs.writeFileSync(
    path.join(EVIDENCE_DIR, "audit-results.json"),
    JSON.stringify(outJson, null, 2) + "\n",
  );
  console.log(`\nSaved audit results -> ${path.join(EVIDENCE_DIR, "audit-results.json")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
