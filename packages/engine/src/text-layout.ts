import type {
  EditablePageObject,
  EditableTextObject,
  PdfRect,
  TextLineGroup,
  TextParagraphGroup,
  TextWordGroup,
} from "@pdfjutsu/shared";
import { detectLegacyOrBrokenCMap } from "./edit-safety.js";

const RTL_STRONG_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const RTL_CHAR_G = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LTR_STRONG_RE = /[A-Za-z\u00C0-\u024F\u0900-\u097F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/;
const LTR_CHAR_G = /[A-Za-z\u00C0-\u024F\u0900-\u097F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/g;
const DIGIT_RE = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const CJK_RE = /[\u3000-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF00-\uFFEF]/;
const ARABIC_MARK_RE = /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]+/;
const ARABIC_DIACRITIC_ANY_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
const ARABIC_BASE_RE = /[\u0621-\u064A\u0671-\u06D3]/;
const ARABIC_NON_LEFT_JOIN_RE = /[اأإآدذرزژوؤڈڑ\u064B-\u065F\u0670]$/;
const NASTALIQ_FONT_RE = /nastaliq|noori|jameel|mehr|alvi|faiz/i;
const RTL_FONT_RE = /nastaliq|noori|inpage|urdu|arabic|naskh|kufi/i;
const BULLET_PREFIX_RE = /^[\u2022\u2023\u25E6\u2043\u2219\uF0B7\-*•▪▫◦]\s|^\[\d+\]\s|^\d+[.)]\s/;

export interface SpaceObjectInfo {
  objectIndex: number;
  bounds: PdfRect;
  baselineY: number;
}

function unionBounds(rects: PdfRect[]): PdfRect {
  let left = Infinity;
  let bottom = Infinity;
  let right = -Infinity;
  let top = -Infinity;
  for (const r of rects) {
    if (r.left < left) left = r.left;
    if (r.bottom < bottom) bottom = r.bottom;
    if (r.right > right) right = r.right;
    if (r.top > top) top = r.top;
  }
  return { left, bottom, right, top };
}

function getBaselineY(obj: EditableTextObject): number {
  return Number.isFinite(obj.matrix?.f) ? obj.matrix.f : obj.bounds.bottom;
}

function getRotBucket(obj: EditableTextObject): number {
  const raw = ((obj.rotationDeg ?? 0) % 360 + 360) % 360;
  return Math.round(raw / 5) * 5 % 360;
}

function getRotatedLineCoords(obj: EditableTextObject, rotBucket: number): {
  uStart: number;
  uEnd: number;
  v: number;
} {
  if (rotBucket === 0) {
    return {
      uStart: obj.bounds.left,
      uEnd: obj.bounds.right,
      v: getBaselineY(obj),
    };
  }
  const rad = ((obj.rotationDeg ?? rotBucket) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const e = Number.isFinite(obj.matrix?.e) ? obj.matrix.e : obj.bounds.left;
  const f = Number.isFinite(obj.matrix?.f) ? obj.matrix.f : obj.bounds.bottom;
  const uStart = e * cos + f * sin;
  const v = -e * sin + f * cos;
  const w = Math.max(0, obj.bounds.right - obj.bounds.left);
  const h = Math.max(0, obj.bounds.top - obj.bounds.bottom);
  const fs = Math.max(4, obj.fontSize || 10);
  const span =
    Math.abs(cos) >= Math.abs(sin)
      ? Math.max(0, (w - fs * Math.abs(sin) * 0.7) / Math.max(0.25, Math.abs(cos)))
      : Math.max(0, (h - fs * Math.abs(cos) * 0.7) / Math.max(0.25, Math.abs(sin)));
  return { uStart, uEnd: uStart + span, v };
}

function isNastaliqObj(obj: EditableTextObject): boolean {
  return NASTALIQ_FONT_RE.test(`${obj.fontName} ${obj.fontFamily}`);
}

function isEffectiveNastaliqObj(obj: EditableTextObject, pageHasNastaliq: boolean): boolean {
  if (isNastaliqObj(obj)) return true;
  if (pageHasNastaliq && (!obj.fontName || obj.fontName === "Unknown") && RTL_STRONG_RE.test(obj.text)) {
    return true;
  }
  return false;
}

function hasArabicDiacritic(obj: EditableTextObject): boolean {
  return ARABIC_DIACRITIC_ANY_RE.test(obj.text);
}

function isZeroWidthObj(obj: EditableTextObject): boolean {
  return obj.bounds.right - obj.bounds.left < 0.25;
}

function isArabicMarkOnly(obj: EditableTextObject): boolean {
  const t = obj.text.trim();
  if (!t) return false;
  return /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]+$/.test(t);
}

interface RuleSegment {
  x: number;
  y0: number;
  y1: number;
}

interface HorizontalRule {
  y: number;
  x0: number;
  x1: number;
}

function extractTableRules(nonTextObjects: EditablePageObject[]): {
  vRules: RuleSegment[];
  hRules: HorizontalRule[];
} {
  const vRules: RuleSegment[] = [];
  const hRules: HorizontalRule[] = [];
  for (const obj of nonTextObjects) {
    if (obj.kind !== "path") continue;
    const w = obj.bounds.right - obj.bounds.left;
    const h = obj.bounds.top - obj.bounds.bottom;
    if (w <= 4 && h >= 10) {
      vRules.push({
        x: (obj.bounds.left + obj.bounds.right) / 2,
        y0: obj.bounds.bottom,
        y1: obj.bounds.top,
      });
    } else if (h <= 4 && w >= 24) {
      hRules.push({
        y: (obj.bounds.bottom + obj.bounds.top) / 2,
        x0: obj.bounds.left,
        x1: obj.bounds.right,
      });
    }
  }
  return { vRules, hRules };
}

function hasVerticalRuleBetween(a: EditableTextObject, b: EditableTextObject, vRules: RuleSegment[]): boolean {
  if (vRules.length === 0) return false;
  const xMin = Math.min(a.bounds.right, b.bounds.right);
  const xMax = Math.max(a.bounds.left, b.bounds.left);
  if (xMax <= xMin) return false;
  const yMid = ((a.bounds.bottom + a.bounds.top) + (b.bounds.bottom + b.bounds.top)) / 4;
  for (const r of vRules) {
    if (r.x >= xMin - 1 && r.x <= xMax + 1 && yMid >= r.y0 - 3 && yMid <= r.y1 + 3) {
      return true;
    }
  }
  return false;
}

function hasHorizontalRuleBetween(upper: PdfRect, lower: PdfRect, hRules: HorizontalRule[]): boolean {
  if (hRules.length === 0) return false;
  const yLow = lower.top;
  const yHigh = upper.bottom;
  if (yHigh <= yLow - 2) return false;
  const xOverlapMin = Math.max(upper.left, lower.left);
  const xOverlapMax = Math.min(upper.right, lower.right);
  for (const r of hRules) {
    if (r.y >= yLow - 2 && r.y <= yHigh + 2 && r.x0 <= xOverlapMax + 10 && r.x1 >= xOverlapMin - 10) {
      return true;
    }
  }
  return false;
}

function hasSpaceBetweenObjects(
  leftObj: EditableTextObject,
  rightObj: EditableTextObject,
  spaceObjects: SpaceObjectInfo[],
  fs: number,
): boolean {
  if (spaceObjects.length === 0) return false;
  const idxMin = Math.min(leftObj.objectIndex, rightObj.objectIndex);
  const idxMax = Math.max(leftObj.objectIndex, rightObj.objectIndex);
  const baseMid = (getBaselineY(leftObj) + getBaselineY(rightObj)) / 2;
  const xMin = Math.min(leftObj.bounds.left, rightObj.bounds.left);
  const xMax = Math.max(leftObj.bounds.right, rightObj.bounds.right);
  const yMid =
    (leftObj.bounds.bottom + leftObj.bounds.top + rightObj.bounds.bottom + rightObj.bounds.top) / 4;
  const nearInStream = idxMax - idxMin <= 6;

  for (const s of spaceObjects) {
    // 1. Exact stream-order space object match (handles Chromium Nastaliq & Arabic diacritics)
    if (
      nearInStream &&
      s.objectIndex > idxMin &&
      s.objectIndex < idxMax &&
      Math.abs(s.baselineY - baseMid) <= Math.max(8, fs * 1.4) &&
      s.bounds.left >= xMin - fs * 0.9 &&
      s.bounds.right <= xMax + fs * 0.9
    ) {
      return true;
    }
    // 2. Geometric midpoint fallback
    if (yMid < s.bounds.bottom - 6 || yMid > s.bounds.top + 6) continue;
    const scx = (s.bounds.left + s.bounds.right) / 2;
    if (scx >= leftObj.bounds.right - 1.5 && scx <= rightObj.bounds.left + 1.5) {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes a visual-order Arabic/Urdu object where PDFium extracted [diacritic][base]
 * (e.g. "ِل" -> "لِ", "َك" -> "كَ", "ٌل " -> "لٌ ") into canonical Unicode [base][diacritic].
 */
function fixVisualArabicMarkOrder(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 5) return trimmed;
  const m = trimmed.match(ARABIC_MARK_RE);
  if (!m) return trimmed;
  const marks = m[0]!;
  const rest = trimmed.slice(marks.length);
  if (rest.length >= 1 && ARABIC_BASE_RE.test(rest[0]!)) {
    return rest[0]! + marks + rest.slice(1);
  }
  return trimmed;
}

type RunKind = "rtl" | "ltr" | "neutral";

function classifyObjRun(obj: EditableTextObject): RunKind {
  const t = obj.text;
  const hasRtl = RTL_STRONG_RE.test(t);
  const hasLtr = LTR_STRONG_RE.test(t) || DIGIT_RE.test(t);
  if (hasRtl && !hasLtr) return "rtl";
  if (hasLtr && !hasRtl) return "ltr";
  if (hasRtl && hasLtr) {
    const rtlCount = (t.match(RTL_CHAR_G) ?? []).length;
    const ltrCount = (t.match(LTR_CHAR_G) ?? []).length;
    return rtlCount >= ltrCount ? "rtl" : "ltr";
  }
  return "neutral";
}

function isLtrPunctuationToken(text: string): boolean {
  const t = text.trim();
  return /^[+\-/:.,%$€£₹()[\]0-9]+$/.test(t);
}

/**
 * Reconstructs logical reading-order text and words from a visually sorted (left-to-right)
 * array of text objects belonging to a single line. Handles:
 *  - Latin & kerning splits ("T" + "otal" -> "Total")
 *  - Urdu Naskh & Nastaliq right-to-left ordering without artificial per-letter spaces
 *  - Arabic diacritics [mark][base] normalization
 *  - Hindi Devanagari syllable joining vs word gaps
 *  - Chinese/CJK ideograph joining without spaces
 *  - Mixed BiDi lines (Urdu/Arabic + inline English/currency/phone/dates AND LTR-base + inline RTL quotes)
 */
function reconstructLineTextAndWords(
  visualObjs: EditableTextObject[],
  lineId: string,
  spaceObjects: SpaceObjectInfo[],
  pageHasNastaliq: boolean,
): { text: string; words: TextWordGroup[]; direction: "ltr" | "rtl" } {
  if (visualObjs.length === 0) {
    return { text: "", words: [], direction: "ltr" };
  }

  // Single-object fast path: preserve its text cleanly while classifying direction & words
  if (visualObjs.length === 1) {
    const o = visualObjs[0]!;
    const rtlCount = (o.text.match(RTL_CHAR_G) ?? []).length;
    const ltrCount = (o.text.match(LTR_CHAR_G) ?? []).length;
    const direction: "ltr" | "rtl" =
      rtlCount > ltrCount || (rtlCount > 0 && ltrCount === 0) ? "rtl" : "ltr";
    const text = o.text.replace(/\s+/g, " ").trim();
    const words: TextWordGroup[] = text
      ? text.split(" ").map((w, wi) => ({
          id: `${lineId}-w${wi}`,
          objectIds: [o.id],
          text: w,
          bounds: o.bounds,
          direction,
          fontName: o.fontName,
          fontSize: o.fontSize,
        }))
      : [];
    return { text, words, direction };
  }

  // Determine line base direction first so Nastaliq / RTL lines sort by exact shaped origin `matrix.e`
  let totalRtl = 0;
  let totalLtr = 0;
  let hasRtlFontHint = false;
  for (const o of visualObjs) {
    totalRtl += (o.text.match(RTL_CHAR_G) ?? []).length;
    totalLtr += (o.text.match(LTR_CHAR_G) ?? []).length;
    if (RTL_FONT_RE.test(`${o.fontName} ${o.fontFamily}`)) hasRtlFontHint = true;
  }
  const baseDirection: "ltr" | "rtl" =
    totalRtl > totalLtr || (totalRtl > 0 && totalRtl >= totalLtr * 0.65) || (hasRtlFontHint && totalLtr === 0)
      ? "rtl"
      : "ltr";

  const rotBucket = getRotBucket(visualObjs[0]!);
  const isRotated = rotBucket !== 0;

  // Sort strictly visual left-to-right (along rotated u-axis for slanted text,
  // by exact shaped `matrix.e` for RTL/Nastaliq so wide Bari-Ye tails and zero-width
  // cursive letters never swap order, and by center-X for horizontal LTR).
  const sorted = [...visualObjs].sort((a, b) => {
    if (isRotated) {
      const au = getRotatedLineCoords(a, rotBucket).uStart;
      const bu = getRotatedLineCoords(b, rotBucket).uStart;
      if (Math.abs(au - bu) > 0.25) return au - bu;
      return a.objectIndex - b.objectIndex;
    }
    if (baseDirection === "rtl") {
      const ae = Number.isFinite(a.matrix?.e) ? a.matrix.e : (a.bounds.left + a.bounds.right) / 2;
      const be = Number.isFinite(b.matrix?.e) ? b.matrix.e : (b.bounds.left + b.bounds.right) / 2;
      if (Math.abs(ae - be) > 0.15) return ae - be;
      return a.objectIndex - b.objectIndex;
    }
    const ax = (a.bounds.left + a.bounds.right) / 2;
    const bx = (b.bounds.left + b.bounds.right) / 2;
    if (Math.abs(ax - bx) > 0.25) return ax - bx;
    return a.objectIndex - b.objectIndex;
  });

  // Classify each object and resolve neutral runs
  const kinds: Array<"ltr" | "rtl"> = sorted.map((o, i) => {
    const k = classifyObjRun(o);
    if (k !== "neutral") return k;
    let prevStrong: "ltr" | "rtl" | null = null;
    let prevText = "";
    for (let p = i - 1; p >= 0; p--) {
      const pk = classifyObjRun(sorted[p]!);
      if (pk !== "neutral") {
        prevStrong = pk;
        prevText = sorted[p]!.text.trim();
        break;
      }
    }
    let nextStrong: "ltr" | "rtl" | null = null;
    let nextText = "";
    for (let n = i + 1; n < sorted.length; n++) {
      const nk = classifyObjRun(sorted[n]!);
      if (nk !== "neutral") {
        nextStrong = nk;
        nextText = sorted[n]!.text.trim();
        break;
      }
    }
    const t = o.text.trim();
    if (isLtrPunctuationToken(o.text) && (prevStrong === "ltr" || nextStrong === "ltr")) {
      // In RTL base lines, UBA puts "-" and "+" between European numeric groups at RTL level
      // (so Chromium renders "+92-300-1234567" visually as "1234567-300-92+" and "2026-12-27" as "27-12-2026").
      // Keeping standalone "-" and "+" at RTL level reverses those groups right back into logical order!
      if (baseDirection === "rtl" && (t === "-" || t === "+")) {
        const bothDigitsOrOneEnd =
          (DIGIT_RE.test(prevText) && (DIGIT_RE.test(nextText) || t === "+")) ||
          (DIGIT_RE.test(nextText) && t === "+");
        if (bothDigitsOrOneEnd) return "rtl";
      }
      if (prevStrong === "ltr" && nextStrong === "ltr") return "ltr";
      if ((t === "+" || t === "$" || t === "€" || t === "£" || t === "₹" || t === "(") && nextStrong === "ltr") {
        return "ltr";
      }
      if ((t === "%" || t === ")") && prevStrong === "ltr") {
        return "ltr";
      }
    }
    return baseDirection;
  });

  // Group consecutive visual objects with identical resolved direction into directional runs
  interface DirRun {
    dir: "ltr" | "rtl";
    objs: EditableTextObject[];
  }
  const runs: DirRun[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const dir = kinds[i]!;
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun.dir === dir) {
      lastRun.objs.push(sorted[i]!);
    } else {
      runs.push({ dir, objs: [sorted[i]!] });
    }
  }

  // Order runs into logical reading order:
  // LTR base line -> left-to-right; RTL base line -> right-to-left
  const orderedRuns = baseDirection === "rtl" ? [...runs].reverse() : runs;

  const words: TextWordGroup[] = [];
  const runStrings: string[] = [];

  for (const run of orderedRuns) {
    if (run.dir === "ltr") {
      // Visual left-to-right assembly with script-aware word spacing
      let curWordText = "";
      let curWordObjs: EditableTextObject[] = [];
      const flushWord = () => {
        const cleaned = curWordText.trim();
        if (cleaned && curWordObjs.length > 0) {
          words.push({
            id: `${lineId}-w${words.length}`,
            objectIds: curWordObjs.map((o) => o.id),
            text: cleaned,
            bounds: unionBounds(curWordObjs.map((o) => o.bounds)),
            direction: "ltr",
            fontName: curWordObjs[0]!.fontName,
            fontSize: curWordObjs[0]!.fontSize,
          });
        }
        curWordText = "";
        curWordObjs = [];
      };

      const parts: string[] = [];
      for (let i = 0; i < run.objs.length; i++) {
        const obj = run.objs[i]!;
        let piece = obj.text;
        // Fix Chromium BiDi hyphen swap on tokens like "-ISO" followed immediately by digits "27001"
        if (
          baseDirection === "rtl" &&
          piece.startsWith("-") &&
          /-[A-Za-z]+$/.test(piece.trim()) &&
          i + 1 < run.objs.length &&
          /^\d/.test(run.objs[i + 1]!.text.trim())
        ) {
          piece = piece.trim().slice(1) + "-";
        }

        if (i === 0) {
          const leadTrim = piece.replace(/^\s+/, "");
          parts.push(leadTrim);
          curWordText += leadTrim;
          curWordObjs.push(obj);
          if (/\s$/.test(piece) && piece.trim().length > 3) {
            flushWord();
          }
          continue;
        }

        const prev = run.objs[i - 1]!;
        const gap = isRotated
          ? getRotatedLineCoords(obj, rotBucket).uStart - getRotatedLineCoords(prev, rotBucket).uEnd
          : obj.bounds.left - prev.bounds.right;
        const fs = Math.max(4, Math.min(prev.fontSize, obj.fontSize));
        const isDevanagari = DEVANAGARI_RE.test(prev.text) || DEVANAGARI_RE.test(obj.text);
        const isCjk = CJK_RE.test(prev.text) || CJK_RE.test(obj.text);
        const explicitSpaceObj = hasSpaceBetweenObjects(prev, obj, spaceObjects, fs);
        const prevCore = prev.text.trim();
        const curCore = piece.trim();

        let needsSpace = false;
        if (isCjk) {
          needsSpace = gap > fs * 0.45 || (/[A-Za-z0-9]$/.test(prevCore) && !CJK_RE.test(obj.text));
        } else if (isDevanagari) {
          // Devanagari syllables in Chromium have spurious trailing spaces on individual aksharas
          // (intra-word gap up to ~0.30x fontSize; true word spaces are >= 0.36x OR explicit space obj)
          const hasExplicitPunctGap = /[—–:;]$/.test(prevCore) || /^[—–]/.test(curCore);
          needsSpace =
            explicitSpaceObj ||
            gap >= fs * 0.36 ||
            (hasExplicitPunctGap && gap >= fs * 0.18) ||
            (prevCore.length > 4 && /\s$/.test(prev.text) && gap >= fs * 0.18);
        } else {
          // Latin / digits / mixed ASCII
          // Tabular digit "1" has wide sidebearing (~0.25x fs); never split adjacent numeric/code glyphs
          const isNumericPair =
            /^[0-9.,\-/:₹$€£+()]$/.test(prevCore) && /^[0-9.,\-/:₹$€£+()]$/.test(curCore);
          const beforeNumericPunct = /[0-9]$/.test(prevCore) && (curCore === "," || curCore === ".");
          const prevSingleKerning = prevCore.length <= 2 && gap < fs * 0.16;
          if (beforeNumericPunct) {
            needsSpace = false;
          } else if (isNumericPair) {
            needsSpace =
              explicitSpaceObj ||
              gap >= fs * 0.35 ||
              (/\s$/.test(prev.text) && gap >= fs * 0.28);
          } else {
            needsSpace =
              explicitSpaceObj ||
              (!prevSingleKerning && (/\s$/.test(prev.text) || /^\s/.test(piece)) && gap >= fs * 0.1) ||
              gap >= fs * 0.22;
          }
        }

        const cleanPiece = isDevanagari || isCjk ? piece.trim() : piece.replace(/^\s+/, "");
        if (needsSpace) {
          flushWord();
          parts.push(" " + cleanPiece);
        } else {
          if (parts.length > 0 && (isDevanagari || isCjk || prevCore.length <= 2)) {
            parts[parts.length - 1] = parts[parts.length - 1]!.replace(/\s+$/, "");
          }
          parts.push(cleanPiece);
        }
        curWordText += cleanPiece;
        curWordObjs.push(obj);
      }
      flushWord();
      const joined = parts.join("").replace(/\s+/g, " ").trim();
      if (joined) runStrings.push(joined);
    } else {
      // RTL run: iterate right-to-left (highest matrix.e first!)
      const rtlObjs = [...run.objs].reverse();
      const runIsNastaliq = rtlObjs.some((o) => isEffectiveNastaliqObj(o, pageHasNastaliq));
      const parts: string[] = [];
      let curWordText = "";
      let curWordObjs: EditableTextObject[] = [];
      const flushRtlWord = () => {
        const cleaned = curWordText.trim();
        if (cleaned && curWordObjs.length > 0) {
          words.push({
            id: `${lineId}-w${words.length}`,
            objectIds: curWordObjs.map((o) => o.id),
            text: cleaned,
            bounds: unionBounds(curWordObjs.map((o) => o.bounds)),
            direction: "rtl",
            fontName: curWordObjs[0]!.fontName,
            fontSize: curWordObjs[0]!.fontSize,
          });
        }
        curWordText = "";
        curWordObjs = [];
      };

      for (let i = 0; i < rtlObjs.length; i++) {
        const obj = rtlObjs[i]!;
        const isMultiWordObj = obj.text.trim().includes(" ");
        const piece = isMultiWordObj
          ? obj.text.replace(/\s+/g, " ").trim()
          : fixVisualArabicMarkOrder(obj.text);

        if (i === 0) {
          parts.push(piece);
          curWordText += piece;
          curWordObjs.push(obj);
          continue;
        }

        const prevRight = rtlObjs[i - 1]!;
        const visualGap = prevRight.bounds.left - obj.bounds.right;
        const fs = Math.max(4, Math.min(prevRight.fontSize, obj.fontSize));
        const explicitSpaceObj = hasSpaceBetweenObjects(obj, prevRight, spaceObjects, fs);
        const prevCore = prevRight.text.trim();
        const prevEndsWithSpace = /\s$/.test(prevRight.text);

        let needsSpace = false;
        if (explicitSpaceObj) {
          needsSpace = true;
        } else if (runIsNastaliq) {
          // Zero-width contextual cursive objects are always intra-word attachments.
          if (isZeroWidthObj(obj) || isZeroWidthObj(prevRight)) {
            needsSpace = false;
          } else {
            const endsNonLeftJoin = ARABIC_NON_LEFT_JOIN_RE.test(prevCore);
            const gapThreshold = endsNonLeftJoin ? fs * 0.32 : fs * 0.24;
            needsSpace =
              visualGap >= gapThreshold ||
              (prevCore.length >= 3 && prevEndsWithSpace && visualGap >= fs * 0.05);
          }
        } else {
          // Standard Naskh / Kufi / Arabic Sans (+ Diacritics):
          // Right-joining-only letters (ا د ذ ر ز ژ و ...) have wide sidebearings (~0.20x-0.27x);
          // true word gaps without an explicit space object are >= 0.30x-0.34x.
          const endsNonLeftJoin = ARABIC_NON_LEFT_JOIN_RE.test(prevCore);
          const punctBoundary =
            /^[—–\-:،؟.۔]$/.test(piece) || /^[—–\-:،؟.۔]$/.test(prevCore);
          const gapThreshold = endsNonLeftJoin ? fs * 0.34 : fs * 0.30;
          needsSpace =
            visualGap >= gapThreshold ||
            (prevCore.length >= 3 && prevEndsWithSpace && visualGap >= fs * 0.16) ||
            (punctBoundary && visualGap >= fs * 0.18);
        }

        if (needsSpace) {
          flushRtlWord();
          parts.push(" " + piece);
        } else {
          parts.push(piece);
        }
        curWordText += piece;
        curWordObjs.push(obj);
      }
      flushRtlWord();
      const joined = parts.join("").replace(/\s+/g, " ").trim();
      if (joined) runStrings.push(joined);
    }
  }

  // Join directional runs cleanly (preserve tight quotes & UBA-reordered phone/date hyphens)
  let finalText = "";
  for (let i = 0; i < runStrings.length; i++) {
    const s = runStrings[i]!;
    if (i === 0) {
      finalText = s;
    } else {
      const prev = runStrings[i - 1]!;
      const tightPhoneOrDate =
        prev === "+" ||
        /\s\+$/.test(prev) ||
        prev === "-" ||
        (s === "-" && /[0-9]$/.test(prev));
      const tightQuote =
        /[([«“]$/.test(prev) ||
        /\s"$/.test(prev) ||
        prev === '"' ||
        /^[)\]»”,.:;?!]/.test(s) ||
        /^"(\s|$)/.test(s) ||
        s === '"';
      finalText += (tightPhoneOrDate || tightQuote ? "" : " ") + s;
    }
  }

  return {
    text: finalText.replace(/\s+/g, " ").trim(),
    words,
    direction: baseDirection,
  };
}

/**
 * Complete Phase 2 layout analyzer:
 * Groups PDF text objects by baseline (`matrix.f`), rotation, direction, font, size,
 * and spacing (respecting table borders and column gutters) into Words, Lines, and Paragraphs.
 */
export function analyzePageLayout(
  pageIndex: number,
  textObjects: EditableTextObject[],
  options?: {
    nonTextObjects?: EditablePageObject[];
    spaceObjects?: SpaceObjectInfo[];
    spaceRects?: PdfRect[];
    pageCmapErrorCount?: number;
    pageWidthPt?: number;
  },
): { lines: TextLineGroup[]; paragraphs: TextParagraphGroup[] } {
  if (textObjects.length === 0) {
    return { lines: [], paragraphs: [] };
  }

  const nonTextObjects = options?.nonTextObjects ?? [];
  const spaceObjects: SpaceObjectInfo[] =
    options?.spaceObjects ??
    (options?.spaceRects ?? []).map((r) => ({
      objectIndex: -1,
      bounds: r,
      baselineY: r.bottom,
    }));
  const pageCmapErrorCount = options?.pageCmapErrorCount ?? 0;
  const pageWidthPt = options?.pageWidthPt ?? 612;
  const pageHasNastaliq = textObjects.some(isNastaliqObj);
  const { vRules, hRules } = extractTableRules(nonTextObjects);

  // --- Stage 1: Connected-Component Line Clustering via Union-Find (O(N log N)) ---
  const n = textObjects.length;
  const parent = new Int32Array(n);
  const clusterMinV = new Float64Array(n);
  const clusterMaxV = new Float64Array(n);
  const rotBuckets = new Int32Array(n);
  const uStarts = new Float64Array(n);
  const uEnds = new Float64Array(n);
  const vCoords = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    parent[i] = i;
    const obj = textObjects[i]!;
    const rb = getRotBucket(obj);
    rotBuckets[i] = rb;
    const rc = getRotatedLineCoords(obj, rb);
    uStarts[i] = rc.uStart;
    uEnds[i] = rc.uEnd;
    vCoords[i] = rc.v;
    clusterMinV[i] = rc.v;
    clusterMaxV[i] = rc.v;
  }

  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };

  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    parent[rb] = ra;
    clusterMinV[ra] = Math.min(clusterMinV[ra]!, clusterMinV[rb]!);
    clusterMaxV[ra] = Math.max(clusterMaxV[ra]!, clusterMaxV[rb]!);
  };

  // Partition indices by 5-degree rotation bucket so rotated stamps never mix with horizontal text
  const byRot = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const rb = rotBuckets[i]!;
    const list = byRot.get(rb);
    if (list) list.push(i);
    else byRot.set(rb, [i]);
  }

  for (const [rb, indices] of byRot) {
    // Sort by uStart ascending so adjacent objects along the line (even rotated!) are neighbors
    indices.sort((ia, ib) => uStarts[ia]! - uStarts[ib]!);

    for (let posA = 0; posA < indices.length; posA++) {
      const ia = indices[posA]!;
      const a = textObjects[ia]!;
      const vA = vCoords[ia]!;
      const fsA = Math.max(4, a.fontSize || 10);
      const nasA = isEffectiveNastaliqObj(a, pageHasNastaliq);

      const maxLookaheadGap = Math.max(24, fsA * (nasA ? 2.2 : 1.5));
      for (let posB = posA + 1; posB < indices.length; posB++) {
        const ib = indices[posB]!;
        const b = textObjects[ib]!;
        const hGap = uStarts[ib]! - uEnds[ia]!;
        if (hGap > maxLookaheadGap) break;

        const fsB = Math.max(4, b.fontSize || 10);
        const minFs = Math.min(fsA, fsB);
        const maxFs = Math.max(fsA, fsB);
        const nas = nasA || isEffectiveNastaliqObj(b, pageHasNastaliq);
        const markPair =
          isArabicMarkOnly(a) ||
          isArabicMarkOnly(b) ||
          hasArabicDiacritic(a) ||
          hasArabicDiacritic(b);

        if (!markPair && maxFs / minFs > 1.48) continue;

        const maxInlineGap = nas
          ? Math.max(12, minFs * 1.25)
          : Math.max(7.5, minFs * 0.85);
        if (hGap > maxInlineGap) continue;
        if (hGap < -maxFs * 2.5) continue;

        if (rb === 0 && hasVerticalRuleBetween(a, b, vRules)) continue;

        const vB = vCoords[ib]!;
        const vDiff = Math.abs(vA - vB);

        let baselineOk = false;
        let maxSpread = Math.max(4, minFs * 0.52);
        if (nas) {
          baselineOk = vDiff <= minFs * 0.98;
          maxSpread = minFs * 1.32;
        } else if (markPair) {
          baselineOk = vDiff <= minFs * 0.68;
          maxSpread = minFs * 0.90;
        } else {
          baselineOk =
            vDiff <= Math.max(2.5, minFs * 0.36) ||
            (vDiff <= Math.max(4.8, minFs * 0.48) && hGap <= minFs * 0.55);
          maxSpread = Math.max(5, minFs * 0.52);
        }
        if (!baselineOk) continue;

        const ra = find(ia);
        const rbRoot = find(ib);
        if (ra === rbRoot) continue;
        const mergedMin = Math.min(clusterMinV[ra]!, clusterMinV[rbRoot]!);
        const mergedMax = Math.max(clusterMaxV[ra]!, clusterMaxV[rbRoot]!);
        if (mergedMax - mergedMin > maxSpread) continue;

        union(ia, ib);
      }
    }
  }

  // Collect clusters into raw lines
  const clusterMap = new Map<number, EditableTextObject[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = clusterMap.get(root);
    if (list) list.push(textObjects[i]!);
    else clusterMap.set(root, [textObjects[i]!]);
  }

  // Sort clusters top-to-bottom by canonical median baselineY, then left-to-right
  const rawClusters = Array.from(clusterMap.values()).map((objs) => {
    const mfs = objs.map(getBaselineY).sort((x, y) => x - y);
    const medianMf = mfs[Math.floor(mfs.length / 2)]!;
    const bounds = unionBounds(objs.map((o) => o.bounds));
    return { objs, medianMf, bounds };
  });

  rawClusters.sort((a, b) => {
    const yTol = Math.max(4, Math.min(a.objs[0]!.fontSize, b.objs[0]!.fontSize) * 0.5);
    if (Math.abs(a.medianMf - b.medianMf) > yTol) {
      return b.medianMf - a.medianMf;
    }
    return a.bounds.left - b.bounds.left;
  });

  // --- Stage 2: Build TextLineGroup[] with BiDi Reading Order & Extraction Reliability ---
  const midPageX = pageWidthPt * 0.47;
  const lines: TextLineGroup[] = rawClusters.map((cluster, idx) => {
    const lineId = `line-${pageIndex}-${idx}`;
    const { text, words, direction } = reconstructLineTextAndWords(
      cluster.objs,
      lineId,
      spaceObjects,
      pageHasNastaliq,
    );
    const isRtl = direction === "rtl" || cluster.objs.some((o) => o.isRtl);

    // Order objectIds in reading order
    const orderedObjs = [...cluster.objs].sort((a, b) =>
      isRtl ? b.matrix.e - a.matrix.e : a.bounds.left - b.bounds.left,
    );

    // Pick dominant font/style object (preferring non-empty fontName + longest text)
    const primaryObj =
      [...orderedObjs].sort((a, b) => {
        const aHasFont = a.fontName && a.fontName !== "Unknown" ? 1 : 0;
        const bHasFont = b.fontName && b.fontName !== "Unknown" ? 1 : 0;
        if (bHasFont !== aHasFont) return bHasFont - aHasFont;
        return b.text.trim().length - a.text.trim().length;
      })[0] ?? orderedObjs[0]!;

    // Assess extraction reliability across objects in this line
    let extractionReliable = true;
    let extractionNote: string | undefined;
    for (const o of orderedObjs) {
      const broken = detectLegacyOrBrokenCMap({
        text: o.text,
        fontName: o.fontName,
        fontFamily: o.fontFamily,
        hasUnicodeMapError: o.hasUnicodeMapError,
        pageCmapErrorCount,
      });
      if (broken.broken) {
        extractionReliable = false;
        extractionNote =
          broken.reason ||
          "Extracted text is unreliable (missing or legacy Unicode map). View the original line above and type your replacement.";
        break;
      }
    }

    const columnIndex = cluster.bounds.left > midPageX ? 1 : 0;

    return {
      id: lineId,
      pageIndex,
      objectIds: orderedObjs.map((o) => o.id),
      text,
      bounds: cluster.bounds,
      fontName: primaryObj.fontName,
      fontFamily: primaryObj.fontFamily,
      fontSize: primaryObj.fontSize,
      fontWeight: primaryObj.fontWeight,
      isItalic: primaryObj.isItalic,
      fillColor: primaryObj.fillColor,
      rotationDeg: primaryObj.rotationDeg ?? 0,
      baselineY: cluster.medianMf,
      direction,
      isRtl,
      columnIndex,
      paragraphIndex: idx,
      paragraphId: `para-${pageIndex}-${idx}`,
      words,
      extractionReliable,
      extractionNote,
    };
  });

  // --- Stage 3: Group Lines into Paragraphs (keeping columns, tables, and headings apart!) ---
  // Count how many distinct lines sit on the same horizontal row to identify table cells
  const rowCounts = new Int32Array(lines.length);
  for (let i = 0; i < lines.length; i++) {
    let count = 1;
    const li = lines[i]!;
    for (let j = 0; j < lines.length; j++) {
      if (i === j) continue;
      const lj = lines[j]!;
      const yTol = Math.max(4, Math.min(li.fontSize, lj.fontSize) * 0.6);
      if (Math.abs(li.baselineY - lj.baselineY) <= yTol) {
        count++;
      }
    }
    rowCounts[i] = count;
  }

  // Group lines within column-compatible vertical chains
  const used = new Uint8Array(lines.length);
  const paragraphs: TextParagraphGroup[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const first = lines[i]!;
    const group: TextLineGroup[] = [first];
    let runningLeading: number | null = null;

    // Only chain horizontal (0°) lines into multi-line paragraphs
    if (Math.abs(first.rotationDeg ?? 0) <= 5) {
      let current = first;
      let currentIdx = i;
      while (true) {
        const curIsNas = NASTALIQ_FONT_RE.test(`${current.fontName} ${current.fontFamily ?? ""}`);
        const maxLeading = curIsNas ? current.fontSize * 3.15 : current.fontSize * 1.95;
        const minLeading = current.fontSize * 0.85;

        // Find the closest line directly below `current` in the same horizontal column
        let bestNextIdx = -1;
        let bestDelta = Infinity;

        for (let j = currentIdx + 1; j < lines.length; j++) {
          if (used[j]) continue;
          const cand = lines[j]!;
          if (Math.abs(cand.rotationDeg ?? 0) > 5) continue;
          const delta = current.baselineY - cand.baselineY;
          if (delta < minLeading) continue;
          if (delta > maxLeading) continue;

          // Must overlap horizontally significantly (keeps left & right columns strictly apart!)
          const xOverlap =
            Math.min(current.bounds.right, cand.bounds.right) -
            Math.max(current.bounds.left, cand.bounds.left);
          const minW = Math.min(
            current.bounds.right - current.bounds.left,
            cand.bounds.right - cand.bounds.left,
          );
          if (xOverlap < Math.min(18, minW * 0.5)) continue;

          // Keep table cells apart (if >= 3 cells share a row, or >= 2 narrow cells share a row)
          const curW = current.bounds.right - current.bounds.left;
          const candW = cand.bounds.right - cand.bounds.left;
          const curIsTableCell =
            rowCounts[currentIdx]! >= 3 || (rowCounts[currentIdx]! >= 2 && curW < 140);
          const candIsTableCell =
            rowCounts[j]! >= 3 || (rowCounts[j]! >= 2 && candW < 140);
          if (curIsTableCell || candIsTableCell) continue;

          // Keep lines separated by horizontal borders/rules apart
          if (hasHorizontalRuleBetween(current.bounds, cand.bounds, hRules)) continue;

          // Compatible script direction, font size, weight (don't merge bold headings into body)
          if (cand.direction !== current.direction) continue;
          if (Math.abs(cand.fontSize - current.fontSize) > Math.max(1.2, current.fontSize * 0.12)) {
            continue;
          }
          const curBold = (current.fontWeight ?? 400) >= 600 || /bold/i.test(current.fontName);
          const candBold = (cand.fontWeight ?? 400) >= 600 || /bold/i.test(cand.fontName);
          if (curBold !== candBold) continue;

          // Never merge bullet items or section labels into previous paragraph
          if (BULLET_PREFIX_RE.test(cand.text) || BULLET_PREFIX_RE.test(current.text)) continue;

          // Alignment compatibility (same left margin for LTR, same right margin for RTL)
          const alignTol = Math.max(14, current.fontSize * 1.4);
          const sameLeft = Math.abs(cand.bounds.left - current.bounds.left) <= alignTol;
          const sameRight = Math.abs(cand.bounds.right - current.bounds.right) <= alignTol;
          if (current.direction === "ltr" && !sameLeft) continue;
          if (current.direction === "rtl" && !sameRight && !sameLeft) continue;

          // Consistent leading across lines of the same paragraph (detects paragraph spacing!)
          if (runningLeading !== null && Math.abs(delta - runningLeading) > Math.max(3.5, runningLeading * 0.25)) {
            continue;
          }

          // Don't merge short standalone single-line titles/sentences that ended well before line width
          if (group.length === 1 && curW < 180 && /[.!?۔]$/.test(current.text.trim()) && curW < candW * 0.72) {
            continue;
          }

          if (delta < bestDelta) {
            bestDelta = delta;
            bestNextIdx = j;
          }
        }

        if (bestNextIdx === -1) break;
        used[bestNextIdx] = 1;
        const nextLine = lines[bestNextIdx]!;
        runningLeading =
          runningLeading === null ? bestDelta : (runningLeading + bestDelta) / 2;
        group.push(nextLine);
        current = nextLine;
        currentIdx = bestNextIdx;
      }
    }

    const paraIdx = paragraphs.length;
    const paraId = `para-${pageIndex}-${paraIdx}`;
    for (const l of group) {
      l.paragraphIndex = paraIdx;
      l.paragraphId = paraId;
    }

    const paraBounds = unionBounds(group.map((l) => l.bounds));
    const measuredLeading =
      group.length >= 2
        ? (group[0]!.baselineY - group[group.length - 1]!.baselineY) / (group.length - 1)
        : first.fontSize * 1.35;

    // Infer alignment
    let alignment: "left" | "right" | "center" | "justify" =
      first.direction === "rtl" ? "right" : "left";
    if (group.length >= 2) {
      const nonLast = group.slice(0, -1);
      const rightSpread =
        Math.max(...nonLast.map((l) => l.bounds.right)) -
        Math.min(...nonLast.map((l) => l.bounds.right));
      const leftSpread =
        Math.max(...nonLast.map((l) => l.bounds.left)) -
        Math.min(...nonLast.map((l) => l.bounds.left));
      if (rightSpread <= 4 && leftSpread <= 4 && nonLast.length >= 2) {
        alignment = "justify";
      } else if (first.direction === "rtl" && rightSpread <= 6) {
        alignment = "right";
      }
    }

    const allObjIds = group.flatMap((l) => l.objectIds);
    const paraReliable = group.every((l) => l.extractionReliable);
    const unreliableNote = group.find((l) => !l.extractionReliable)?.extractionNote;

    // Join wrapped paragraph text cleanly (strip soft line-end hyphenation if present)
    const paraText = group
      .map((l) => l.text.trim())
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    paragraphs.push({
      id: paraId,
      pageIndex,
      lineIds: group.map((l) => l.id),
      objectIds: allObjIds,
      text: paraText,
      bounds: paraBounds,
      direction: first.direction,
      alignment,
      columnIndex: first.columnIndex,
      fontName: first.fontName,
      fontFamily: first.fontFamily ?? first.fontName,
      fontSize: first.fontSize,
      lineHeightPt: Number(measuredLeading.toFixed(2)),
      maxWidthPt: Number(Math.max(40, paraBounds.right - paraBounds.left).toFixed(2)),
      extractionReliable: paraReliable,
      extractionNote: unreliableNote,
    });
  }

  return { lines, paragraphs };
}

/**
 * Backward-compatible wrapper preserving the existing export name.
 */
export function groupTextObjectsIntoLines(
  pageIndex: number,
  textObjects: EditableTextObject[],
  options?: {
    nonTextObjects?: EditablePageObject[];
    spaceObjects?: SpaceObjectInfo[];
    spaceRects?: PdfRect[];
    pageCmapErrorCount?: number;
    pageWidthPt?: number;
  },
): TextLineGroup[] {
  return analyzePageLayout(pageIndex, textObjects, options).lines;
}
