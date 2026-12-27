import {
  type EditRefusalCode,
  type EditableTextObject,
  type PdfRect,
  type RenderedPageBitmap,
  type TextLineGroup,
  type TextParagraphGroup,
} from "@pdfjutsu/shared";
import { findMissingCharsInFont } from "./font-resolver.js";
import { comparePageBitmapsOutsideRoi } from "./pixel-diff.js";
import { shapeWithHarfBuzz } from "./rtl-shaper.js";

const RTL_SCRIPT_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const DEVANAGARI_RE = /[\u0900-\u097F\uA8E0-\uA8FF]/;
const CJK_RE = /[\u3000-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
const OTHER_COMPLEX_SCRIPT_RE = /[\u0980-\u0FFF\u1000-\u109F\u1780-\u17FF]/;
const CONTROL_GARBAGE_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/;
const NON_LATIN_FONT_HINT_RE =
  /nastaliq|noori|inpage|urdu|arabic|naskh|kufi|devanagari|hindi|mangal|cjk|simsun|simhei|mingliu|pingfang|hiragino|meiryo|malgun|gothic|songti|heiti/i;

export interface ScriptSupportCheck {
  supported: boolean;
  scriptName?: string;
  reason?: string;
}

/**
 * Phase 1 script gate: only Latin script is proven safe right now.
 * Urdu/Arabic (RTL), Hindi (Devanagari), Chinese (CJK), and other complex scripts are
 * explicitly refused until Phases 2-4 implement multi-object line replacement, HarfBuzz
 * CID glyph positioning, ToUnicode reconstruction, and script fonts.
 */
export function checkScriptSupport(text: string): ScriptSupportCheck {
  if (RTL_SCRIPT_RE.test(text)) {
    return {
      supported: false,
      scriptName: "Urdu / Arabic (RTL)",
      reason:
        "Urdu and Arabic editing is currently disabled while multi-object line grouping and HarfBuzz glyph positioning are built (Phases 2–3). No changes were made to your file.",
    };
  }
  if (DEVANAGARI_RE.test(text)) {
    return {
      supported: false,
      scriptName: "Hindi (Devanagari)",
      reason:
        "Hindi (Devanagari) text editing is not supported yet (planned for Phases 3–4). Editing was refused so no missing-glyph boxes corrupt your file.",
    };
  }
  if (CJK_RE.test(text)) {
    return {
      supported: false,
      scriptName: "Chinese / CJK",
      reason:
        "Chinese / CJK text editing is not supported yet (planned for Phase 4). Editing was refused so no missing-glyph boxes corrupt your file.",
    };
  }
  if (OTHER_COMPLEX_SCRIPT_RE.test(text)) {
    return {
      supported: false,
      scriptName: "Non-Latin complex script",
      reason:
        "This script is not yet supported for safe PDF text editing. Editing was refused so your file stays intact.",
    };
  }
  return { supported: true };
}

/**
 * Detects legacy non-Unicode encodings (e.g., older InPage / Noori Nastaliq PDFs with
 * stripped or ASCII-scrambled /ToUnicode CMaps) where extracted text does not match visual glyphs.
 */
export function detectLegacyOrBrokenCMap(params: {
  text: string;
  fontName: string;
  fontFamily: string;
  hasUnicodeMapError: boolean;
  pageCmapErrorCount: number;
}): { broken: boolean; reason?: string } {
  const { text, fontName, fontFamily, hasUnicodeMapError, pageCmapErrorCount } = params;
  if (hasUnicodeMapError || CONTROL_GARBAGE_RE.test(text)) {
    return {
      broken: true,
      reason:
        "This text uses a missing or corrupted Unicode map (common in legacy non-Unicode PDFs). Editing is disabled so text is not replaced with unreadable glyphs.",
    };
  }

  if (pageCmapErrorCount > 0 && !fontName.trim() && text.trim().length <= 3) {
    return {
      broken: true,
      reason:
        "This text object belongs to a page with corrupted Unicode mappings and an unnamed glyph font. Editing is disabled to protect the file.",
    };
  }

  const fontLabel = `${fontName} ${fontFamily}`;
  if (NON_LATIN_FONT_HINT_RE.test(fontLabel)) {
    const nonSpace = text.replace(/\s+/g, "");
    const hasNonLatinChars =
      RTL_SCRIPT_RE.test(nonSpace) ||
      DEVANAGARI_RE.test(nonSpace) ||
      CJK_RE.test(nonSpace) ||
      OTHER_COMPLEX_SCRIPT_RE.test(nonSpace);
    if (!hasNonLatinChars && nonSpace.length > 0 && (pageCmapErrorCount > 0 || /[^A-Za-z0-9.,:;()\-'"/$ ]/.test(nonSpace))) {
      return {
        broken: true,
        reason:
          "This text uses a legacy non-Unicode font encoding (visual script does not match extracted characters). Direct editing is disabled to protect the file.",
      };
    }
  }

  return { broken: false };
}

/**
 * Detects whether a text object has closely spaced sibling text objects on the same baseline
 * (e.g., Chromium kerning splits like "T"+"otal" or per-letter complex script runs).
 * Uses a tight inline gap threshold (<= 0.65x fontSize) so distinct table cells, columns,
 * and bullet markers remain editable while fragmented single-line runs are safely refused.
 */
export function hasFragmentedInlineSiblings(
  target: EditableTextObject,
  allObjects: EditableTextObject[],
): boolean {
  const minFsTarget = Math.max(4, target.fontSize || 10);
  for (const other of allObjects) {
    if (other.id === target.id) continue;
    const minFs = Math.min(minFsTarget, Math.max(4, other.fontSize || 10));
    const maxFs = Math.max(minFsTarget, Math.max(4, other.fontSize || 10));
    const yTol = Math.max(3, minFs * 0.45);
    const sameBaseline = Math.abs(target.bounds.bottom - other.bounds.bottom) <= yTol;
    const verticalOverlap =
      Math.min(target.bounds.top, other.bounds.top) - Math.max(target.bounds.bottom, other.bounds.bottom) > 1;
    if (!sameBaseline && !verticalOverlap) continue;
    if (!verticalOverlap && Math.abs(target.fontSize - other.fontSize) > Math.max(2.5, maxFs * 0.35)) continue;

    const gap =
      target.bounds.left <= other.bounds.left
        ? other.bounds.left - target.bounds.right
        : target.bounds.left - other.bounds.right;
    const maxInlineGap = Math.max(5, minFs * 0.65);
    if (gap >= -minFs * 0.65 && gap <= maxInlineGap) {
      return true;
    }
  }
  return false;
}

export interface ObjectEditabilityDecision {
  editable: boolean;
  code?: EditRefusalCode;
  reason?: string;
}

export function evaluateObjectEditability(params: {
  obj: EditableTextObject;
  allObjects: EditableTextObject[];
  pageCmapErrorCount: number;
  canModify: boolean;
  modificationRestrictionReason?: string;
  hasDigitalSignature: boolean;
  allowSignedEdit?: boolean;
}): ObjectEditabilityDecision {
  const {
    obj,
    allObjects,
    pageCmapErrorCount,
    canModify,
    modificationRestrictionReason,
    hasDigitalSignature,
    allowSignedEdit,
  } = params;

  if (!canModify) {
    return {
      editable: false,
      code: "DOCUMENT_READ_ONLY",
      reason:
        modificationRestrictionReason ||
        "This PDF restricts content modification (modify=none). Editing is disabled to respect document permissions.",
    };
  }

  if (hasDigitalSignature && !allowSignedEdit) {
    return {
      editable: false,
      code: "DIGITALLY_SIGNED",
      reason:
        "This PDF is digitally signed. Editing text invalidates the cryptographic signature; confirm editing a copy first.",
    };
  }

  const cmapCheck = detectLegacyOrBrokenCMap({
    text: obj.text,
    fontName: obj.fontName,
    fontFamily: obj.fontFamily,
    hasUnicodeMapError: obj.hasUnicodeMapError,
    pageCmapErrorCount,
  });
  if (cmapCheck.broken) {
    return {
      editable: false,
      code: "LEGACY_CMAP_UNREADABLE",
      reason: cmapCheck.reason,
    };
  }

  const scriptCheck = checkScriptSupport(obj.text);
  if (!scriptCheck.supported) {
    return {
      editable: false,
      code: "UNSUPPORTED_SCRIPT",
      reason: scriptCheck.reason,
    };
  }

  if (NON_LATIN_FONT_HINT_RE.test(`${obj.fontName} ${obj.fontFamily}`)) {
    return {
      editable: false,
      code: "UNSUPPORTED_SCRIPT",
      reason:
        "This text uses a non-Latin complex-script font that is not yet supported for safe editing. No changes were made.",
    };
  }

  if (hasFragmentedInlineSiblings(obj, allObjects)) {
    return {
      editable: false,
      code: "FRAGMENTED_LINE",
      reason:
        "This line is split across multiple PDF text objects (e.g., kerning or glyph runs). Editing a single fragment would overlap old text; full-line editing is coming in Phase 2.",
    };
  }

  return { editable: true };
}

/**
 * Phase 2 whole-line editability evaluation:
 * Unlike single-object editText(), editLine() removes ALL objects in `line.objectIds`,
 * so multi-object / kerning-split Latin lines ARE safely editable at the line level!
 * Complex scripts (Urdu, Arabic, Hindi, Chinese), read-only docs, unconfirmed signed docs,
 * and unreliable legacy CMaps remain safely disabled until Phases 3-4.
 */
export function evaluateLineEditability(params: {
  line: TextLineGroup;
  canModify: boolean;
  modificationRestrictionReason?: string;
  hasDigitalSignature: boolean;
  allowSignedEdit?: boolean;
}): ObjectEditabilityDecision {
  const { line, canModify, modificationRestrictionReason, hasDigitalSignature, allowSignedEdit } = params;

  if (!canModify) {
    return {
      editable: false,
      code: "DOCUMENT_READ_ONLY",
      reason:
        modificationRestrictionReason ||
        "This PDF restricts content modification (modify=none). Editing is disabled to respect document permissions.",
    };
  }
  if (hasDigitalSignature && !allowSignedEdit) {
    return {
      editable: false,
      code: "DIGITALLY_SIGNED",
      reason:
        "This PDF is digitally signed. Editing text invalidates the cryptographic signature; confirm editing a copy first.",
    };
  }
  if (!line.extractionReliable) {
    return {
      editable: false,
      code: "LEGACY_CMAP_UNREADABLE",
      reason:
        line.extractionNote ||
        "Extracted text for this line is unreliable (legacy or missing Unicode map). Direct editing is currently disabled to protect the file.",
    };
  }
  const scriptCheck = checkScriptSupport(line.text);
  if (!scriptCheck.supported) {
    return {
      editable: false,
      code: "UNSUPPORTED_SCRIPT",
      reason: scriptCheck.reason,
    };
  }
  if (NON_LATIN_FONT_HINT_RE.test(`${line.fontName} ${line.fontFamily ?? ""}`)) {
    return {
      editable: false,
      code: "UNSUPPORTED_SCRIPT",
      reason:
        "This line uses a non-Latin complex-script font that is not yet supported for safe editing. No changes were made.",
    };
  }
  return { editable: true };
}

export function evaluateParagraphEditability(params: {
  paragraph: TextParagraphGroup;
  lines: TextLineGroup[];
  canModify: boolean;
  modificationRestrictionReason?: string;
  hasDigitalSignature: boolean;
  allowSignedEdit?: boolean;
}): ObjectEditabilityDecision {
  const { paragraph, lines, canModify, modificationRestrictionReason, hasDigitalSignature, allowSignedEdit } = params;
  const memberLines = lines.filter((l) => paragraph.lineIds.includes(l.id));
  for (const line of memberLines) {
    const dec = evaluateLineEditability({
      line,
      canModify,
      modificationRestrictionReason,
      hasDigitalSignature,
      allowSignedEdit,
    });
    if (!dec.editable) return dec;
  }
  return { editable: true };
}

/**
 * Post-edit verification for multi-object line & paragraph edits (editLine / editParagraph).
 * Verifies every original object was replaced, no new overlaps or margin/bottom overflows occurred,
 * pixels inside the edited union changed with visible ink, and outside pixels stayed untouched.
 */
export function verifyPostEditMultiObjectLayout(params: {
  beforeBmp: RenderedPageBitmap;
  afterBmp: RenderedPageBitmap;
  pageWidthPt: number;
  pageHeightPt: number;
  previousText: string;
  newText: string;
  styleOrMatrixChanged: boolean;
  removedObjectIds: string[];
  createdObjectIds: string[];
  oldBounds: PdfRect;
  newLineBounds: PdfRect[];
  beforeObjects: EditableTextObject[];
  afterObjects: EditableTextObject[];
}): PostEditVerificationResult {
  const {
    beforeBmp,
    afterBmp,
    pageWidthPt,
    pageHeightPt,
    previousText,
    newText,
    styleOrMatrixChanged,
    removedObjectIds,
    createdObjectIds,
    oldBounds,
    newLineBounds,
    beforeObjects,
    afterObjects,
  } = params;

  const expectedCount = beforeObjects.length - removedObjectIds.length + createdObjectIds.length;
  if (afterObjects.length !== expectedCount) {
    return {
      ok: false,
      code: "OLD_TEXT_REMAINS",
      reason:
        "Post-edit check found unexpected leftover or missing text objects after multi-object replacement. Changes were rolled back.",
    };
  }

  const createdSet = new Set(createdObjectIds);
  const removedSet = new Set(removedObjectIds);
  const createdObjs = afterObjects.filter((o) => createdSet.has(o.id));

  if (newText.trim().length > 0 && createdObjs.length === 0) {
    return {
      ok: false,
      code: "RENDER_VERIFICATION_FAILED",
      reason: "Post-edit check could not read back created line objects. Changes were rolled back.",
    };
  }
  for (const cObj of createdObjs) {
    if (cObj.hasUnicodeMapError || cObj.text.includes("\uFFFD")) {
      return {
        ok: false,
        code: "RENDER_VERIFICATION_FAILED",
        reason: "Post-edit check detected broken Unicode mapping after writing. Changes were rolled back.",
      };
    }
  }

  const unionNew = newLineBounds.reduce<PdfRect>(
    (acc, r) => ({
      left: Math.min(acc.left, r.left),
      bottom: Math.min(acc.bottom, r.bottom),
      right: Math.max(acc.right, r.right),
      top: Math.max(acc.top, r.top),
    }),
    { left: Infinity, bottom: Infinity, right: -Infinity, top: -Infinity },
  );

  // Page margin & bottom-edge check
  const rightEdgeLimit = Math.max(pageWidthPt - 6, oldBounds.right + 4);
  if (
    unionNew.right > rightEdgeLimit ||
    unionNew.left < Math.min(-2, oldBounds.left - 2) ||
    unionNew.bottom < 12
  ) {
    return {
      ok: false,
      code: "MARGIN_OVERFLOW",
      reason: `Edited text overflows page margins (${Math.round(unionNew.right)} pt right, ${Math.round(unionNew.bottom)} pt bottom). Changes were rolled back so your file was not damaged.`,
    };
  }

  // Check collisions between newly created line boxes and ALL remaining untouched page objects
  const untouchedBefore = beforeObjects.filter((o) => !removedSet.has(o.id));
  const preExistingOverlapCoords = untouchedBefore.filter((o) => rectsOverlap(oldBounds, o.bounds, 0.5));
  const remainingOtherAfter = afterObjects.filter((o) => !createdSet.has(o.id));

  for (const nb of newLineBounds) {
    for (const other of remainingOtherAfter) {
      if (!rectsOverlap(nb, other.bounds, 0.5)) continue;
      const wasPreExisting = preExistingOverlapCoords.some(
        (p) =>
          Math.abs(p.bounds.left - other.bounds.left) < 1 &&
          Math.abs(p.bounds.bottom - other.bounds.bottom) < 1,
      );
      if (!wasPreExisting) {
        return {
          ok: false,
          code: "OVERLAP_DETECTED",
          reason: `Edited text would collide with neighboring text ("${other.text.trim().slice(0, 32)}"). Changes were rolled back so your file was not damaged.`,
        };
      }
    }
  }

  // Pixel verification inside union ROI + outside drift check
  const roiUnion: PdfRect = {
    left: Math.min(oldBounds.left, unionNew.left),
    bottom: Math.min(oldBounds.bottom, unionNew.bottom),
    right: Math.max(oldBounds.right, unionNew.right),
    top: Math.max(oldBounds.top, unionNew.top),
  };
  const stepDiff = comparePageBitmapsOutsideRoi(beforeBmp, afterBmp, pageHeightPt, [roiUnion], {
    padPx: 14,
    maxAllowedOutsidePct: 0.05,
  });

  if (!stepDiff.passed) {
    return {
      ok: false,
      code: "OUTSIDE_DRIFT_DETECTED",
      reason: `Post-edit render check detected unexpected changes outside the edited area (${stepDiff.outsideDiffPercent}%). Changes were rolled back.`,
    };
  }

  const textChanged = newText.replace(/\s+/g, " ").trim() !== previousText.replace(/\s+/g, " ").trim();
  if ((textChanged || styleOrMatrixChanged) && stepDiff.changedInsideRoiPixels === 0) {
    return {
      ok: false,
      code: "RENDER_VERIFICATION_FAILED",
      reason: "Post-edit render check detected zero visual change in the edited region. Changes were rolled back.",
    };
  }

  if (newText.trim().length > 0 && countVisibleInkPixelsInRect(afterBmp, pageHeightPt, unionNew) === 0) {
    return {
      ok: false,
      code: "RENDER_VERIFICATION_FAILED",
      reason: "Post-edit render check found no visible glyphs rendered. Changes were rolled back.",
    };
  }

  return { ok: true };
}

/**
 * Pre-edit HarfBuzz shaping + OpenType cmap glyph coverage check.
 * Rejects any edit where even a single non-whitespace glyph shapes to `.notdef` (glyphId === 0).
 */
export function verifyShapedGlyphCoverage(
  text: string,
  fontBytes: Uint8Array,
): { ok: boolean; missingChars: string[]; notdefCount: number } {
  const cmapMissing = findMissingCharsInFont(text, fontBytes);
  const stripped = text.replace(/[\r\n\t]/g, "");
  const nonSpaceChars = Array.from(stripped).filter((c) => !/\s/.test(c));
  if (nonSpaceChars.length === 0) {
    return { ok: true, missingChars: [], notdefCount: 0 };
  }

  // Run real HarfBuzz shaping on the non-whitespace runs so GSUB/ligature outputs are also checked
  const missingSet = new Set<string>(cmapMissing);
  let notdefCount = 0;

  // Map UTF-16 code-unit offsets (HarfBuzz cluster indices) to characters for clear error reporting
  const shaped = shapeWithHarfBuzz(stripped, fontBytes);
  for (const g of shaped.glyphs) {
    if (g.glyphId === 0) {
      const ch = stripped.slice(g.cluster, g.cluster + 2);
      const firstCp = ch ? String.fromCodePoint(ch.codePointAt(0)!) : "";
      if (firstCp && /\s/.test(firstCp)) continue;
      notdefCount++;
      if (firstCp) missingSet.add(firstCp);
    }
  }

  const missingChars = Array.from(missingSet);
  return {
    ok: notdefCount === 0 && missingChars.length === 0,
    missingChars,
    notdefCount,
  };
}

export function rectsOverlap(a: PdfRect, b: PdfRect, shrinkPt = 0.5): boolean {
  return !(
    a.right - shrinkPt <= b.left ||
    b.right - shrinkPt <= a.left ||
    a.top - shrinkPt <= b.bottom ||
    b.top - shrinkPt <= a.bottom
  );
}

/**
 * Counts visible pixels inside a PDF rect that differ from the local background corners
 * (used to prove rendered replacement text actually drew ink instead of blank/invisible glyphs).
 */
function countVisibleInkPixelsInRect(
  bmp: RenderedPageBitmap,
  pageHeightPt: number,
  rect: PdfRect,
): number {
  const { width, height, scale, rgba } = bmp;
  const x0 = Math.max(0, Math.floor(rect.left * scale) - 2);
  const x1 = Math.min(width - 1, Math.ceil(rect.right * scale) + 2);
  const y0 = Math.max(0, Math.floor((pageHeightPt - rect.top) * scale) - 2);
  const y1 = Math.min(height - 1, Math.ceil((pageHeightPt - rect.bottom) * scale) + 2);
  if (x0 > x1 || y0 > y1) return 0;

  // Sample background from top-left corner of the padded box
  const bgIdx = (y0 * width + x0) * 4;
  const bgR = rgba[bgIdx] ?? 255;
  const bgG = rgba[bgIdx + 1] ?? 255;
  const bgB = rgba[bgIdx + 2] ?? 255;

  let ink = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * width;
    for (let x = x0; x <= x1; x++) {
      const idx = (row + x) * 4;
      const dr = Math.abs((rgba[idx] ?? 255) - bgR);
      const dg = Math.abs((rgba[idx + 1] ?? 255) - bgG);
      const db = Math.abs((rgba[idx + 2] ?? 255) - bgB);
      if (dr + dg + db > 45) ink++;
    }
  }
  return ink;
}

export interface PostEditVerificationResult {
  ok: boolean;
  code?: EditRefusalCode;
  reason?: string;
}

/**
 * Post-edit verification run after FPDFPage_GenerateContent:
 * Confirms old text is replaced, nothing newly overlaps, text does not overflow page margins,
 * pixels inside the edited area changed with visible ink, and pixels outside remained intact.
 */
export function verifyPostEditRenderAndLayout(params: {
  beforeBmp: RenderedPageBitmap;
  afterBmp: RenderedPageBitmap;
  pageWidthPt: number;
  pageHeightPt: number;
  previousText: string;
  newText: string;
  styleOrMatrixChanged: boolean;
  targetObjId: string;
  oldBounds: PdfRect;
  updatedBounds: PdfRect;
  beforeObjects: EditableTextObject[];
  afterObjects: EditableTextObject[];
}): PostEditVerificationResult {
  const {
    beforeBmp,
    afterBmp,
    pageWidthPt,
    pageHeightPt,
    previousText,
    newText,
    styleOrMatrixChanged,
    targetObjId,
    oldBounds,
    updatedBounds,
    beforeObjects,
    afterObjects,
  } = params;

  const updatedObj = afterObjects.find((o) => o.id === targetObjId);
  const textChanged = newText.trim() !== previousText.trim();

  // 1. Confirm updated text exists and old text was replaced
  if (newText.trim().length > 0) {
    if (!updatedObj) {
      return {
        ok: false,
        code: "RENDER_VERIFICATION_FAILED",
        reason:
          "Post-edit check could not read back the edited text object. Changes were rolled back so your PDF was not damaged.",
      };
    }
    if (updatedObj.hasUnicodeMapError || updatedObj.text.includes("\uFFFD")) {
      return {
        ok: false,
        code: "RENDER_VERIFICATION_FAILED",
        reason:
          "Post-edit check detected broken Unicode mapping after writing the edit. Changes were rolled back.",
      };
    }
    if (textChanged && updatedObj.text.trim() === previousText.trim()) {
      return {
        ok: false,
        code: "OLD_TEXT_REMAINS",
        reason:
          "Post-edit check found the original text still present unchanged. Changes were rolled back.",
      };
    }
  }

  // 2. Confirm no margin / page-edge overflow (e.g., wrapped paragraph expanding off-page!)
  const rightEdgeLimit = Math.max(pageWidthPt - 6, oldBounds.right + 4);
  if (updatedBounds.right > rightEdgeLimit || updatedBounds.left < Math.min(-2, oldBounds.left - 2)) {
    return {
      ok: false,
      code: "MARGIN_OVERFLOW",
      reason: `Edited text overflows the page margin (${Math.round(updatedBounds.right)} pt > ${Math.round(pageWidthPt)} pt page width; automatic paragraph reflow is coming in Phase 2). Edit was rolled back so your file was not damaged.`,
    };
  }

  // 3. Confirm nothing newly overlaps neighboring text objects (columns, tables, lines)
  const preExistingOverlapIds = new Set(
    beforeObjects
      .filter((o) => o.id !== targetObjId && rectsOverlap(oldBounds, o.bounds, 0.5))
      .map((o) => o.id),
  );
  const newCollisions = afterObjects.filter(
    (o) =>
      o.id !== targetObjId &&
      !preExistingOverlapIds.has(o.id) &&
      rectsOverlap(updatedBounds, o.bounds, 0.5),
  );
  if (newCollisions.length > 0) {
    const sample = newCollisions[0]!.text.trim().slice(0, 32);
    return {
      ok: false,
      code: "OVERLAP_DETECTED",
      reason: `Edited text would collide with neighboring text ("${sample}"). Edit was rolled back so your file was not damaged.`,
    };
  }

  // 4. Render-area pixel verification: old area changed, new area shows ink, outside area untouched
  const roiUnion: PdfRect = {
    left: Math.min(oldBounds.left, updatedBounds.left),
    bottom: Math.min(oldBounds.bottom, updatedBounds.bottom),
    right: Math.max(oldBounds.right, updatedBounds.right),
    top: Math.max(oldBounds.top, updatedBounds.top),
  };
  const stepDiff = comparePageBitmapsOutsideRoi(beforeBmp, afterBmp, pageHeightPt, [roiUnion], {
    padPx: 12,
    maxAllowedOutsidePct: 0.05,
  });

  if (!stepDiff.passed) {
    return {
      ok: false,
      code: "OUTSIDE_DRIFT_DETECTED",
      reason: `Post-edit render verification detected unexpected changes outside the edited area (${stepDiff.outsideDiffPercent}%). Edit was rolled back.`,
    };
  }

  if ((textChanged || styleOrMatrixChanged) && stepDiff.changedInsideRoiPixels === 0) {
    return {
      ok: false,
      code: "RENDER_VERIFICATION_FAILED",
      reason:
        "Post-edit render check detected zero visual change in the edited region. Edit was rolled back.",
    };
  }

  if (newText.trim().length > 0) {
    const inkPixels = countVisibleInkPixelsInRect(afterBmp, pageHeightPt, updatedBounds);
    if (inkPixels === 0) {
      return {
        ok: false,
        code: "RENDER_VERIFICATION_FAILED",
        reason:
          "Post-edit render check found no visible glyphs rendered for the replacement text. Edit was rolled back.",
      };
    }
  }

  return { ok: true };
}
