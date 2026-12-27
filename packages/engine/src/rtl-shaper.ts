import bidiFactory from "bidi-js";
import { Blob as HbBlob, Buffer as HbBuffer, Face as HbFace, Font as HbFont, shape as hbShape } from "harfbuzzjs";

const bidi = bidiFactory();

const RTL_CHAR_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const URDU_SPECIFIC_RE = /[\u0679\u067E\u0686\u0688\u0691\u0698\u06A9\u06AF\u06BA\u06BE\u06C1\u06CC\u06D2]/;
const DIACRITIC_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;

/**
 * Arabic & Urdu contextual Presentation Forms-B table:
 * [isolated, final, initial, medial] (null when letter is right-joining only)
 * Used when emitting visual connected glyph streams for PDF text objects alongside
 * HarfBuzz GSUB/GPOS shaping verification so every PDF viewer renders connected script.
 */
const ARABIC_FORMS: Record<number, [number, number, number | null, number | null]> = {
  0x0621: [0xfe80, 0xfe80, null, null], // HAMZA
  0x0622: [0xfe81, 0xfe82, null, null], // ALEF WITH MADDA
  0x0623: [0xfe83, 0xfe84, null, null], // ALEF WITH HAMZA ABOVE
  0x0624: [0xfe85, 0xfe86, null, null], // WAW WITH HAMZA
  0x0625: [0xfe87, 0xfe88, null, null], // ALEF WITH HAMZA BELOW
  0x0626: [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c], // YEH WITH HAMZA
  0x0627: [0xfe8d, 0xfe8e, null, null], // ALEF
  0x0628: [0xfe8f, 0xfe90, 0xfe91, 0xfe92], // BEH
  0x0629: [0xfe93, 0xfe94, null, null], // TEH MARBUTA
  0x062a: [0xfe95, 0xfe96, 0xfe97, 0xfe98], // TEH
  0x062b: [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c], // THEH
  0x062c: [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0], // JEEM
  0x062d: [0xfea1, 0xfea2, 0xfea3, 0xfea4], // HAH
  0x062e: [0xfea5, 0xfea6, 0xfea7, 0xfea8], // KHAH
  0x062f: [0xfea9, 0xfeaa, null, null], // DAL
  0x0630: [0xfeab, 0xfeac, null, null], // THAL
  0x0631: [0xfead, 0xfeae, null, null], // REH
  0x0632: [0xfeaf, 0xfeb0, null, null], // ZAIN
  0x0633: [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4], // SEEN
  0x0634: [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8], // SHEEN
  0x0635: [0xfeb9, 0xfeba, 0xfebb, 0xfebc], // SAD
  0x0636: [0xfebd, 0xfebe, 0xfebf, 0xfec0], // DAD
  0x0637: [0xfec1, 0xfec2, 0xfec3, 0xfec4], // TAH
  0x0638: [0xfec5, 0xfec6, 0xfec7, 0xfec8], // ZAH
  0x0639: [0xfec9, 0xfeca, 0xfecb, 0xfecc], // AIN
  0x063a: [0xfecd, 0xfece, 0xfecf, 0xfed0], // GHAIN
  0x0640: [0x0640, 0x0640, 0x0640, 0x0640], // TATWEEL
  0x0641: [0xfed1, 0xfed2, 0xfed3, 0xfed4], // FEH
  0x0642: [0xfed5, 0xfed6, 0xfed7, 0xfed8], // QAF
  0x0643: [0xfed9, 0xfeda, 0xfedb, 0xfedc], // KAF
  0x0644: [0xfedd, 0xfede, 0xfedf, 0xfee0], // LAM
  0x0645: [0xfee1, 0xfee2, 0xfee3, 0xfee4], // MEEM
  0x0646: [0xfee5, 0xfee6, 0xfee7, 0xfee8], // NOON
  0x0647: [0xfee9, 0xfeea, 0xfeeb, 0xfeec], // HEH
  0x0648: [0xfeed, 0xfeee, null, null], // WAW
  0x0649: [0xfeef, 0xfef0, null, null], // ALEF MAKSURA
  0x064a: [0xfef1, 0xfef2, 0xfef3, 0xfef4], // YEH
  // Extended Persian & Urdu letters (Arabic Presentation Forms-A)
  0x0679: [0xfb66, 0xfb67, 0xfb68, 0xfb69], // TTEH (ٹ)
  0x067e: [0xfb56, 0xfb57, 0xfb58, 0xfb59], // PEH (پ)
  0x0686: [0xfb7a, 0xfb7b, 0xfb7c, 0xfb7d], // TCHEH (چ)
  0x0688: [0xfb88, 0xfb89, null, null], // DDAL (ڈ)
  0x0691: [0xfb8c, 0xfb8d, null, null], // RREH (ڑ)
  0x0698: [0xfb8a, 0xfb8b, null, null], // JEH (ژ)
  0x06a9: [0xfb8e, 0xfb8f, 0xfb90, 0xfb91], // KEHEH (ک)
  0x06af: [0xfb92, 0xfb93, 0xfb94, 0xfb95], // GAF (گ)
  0x06ba: [0xfb9e, 0xfb9f, null, null], // NOON GHUNNA (ں)
  0x06be: [0xfbaa, 0xfbab, 0xfbac, 0xfbad], // HEH DOACHASHMEE (ھ)
  0x06c1: [0xfba6, 0xfba7, 0xfba8, 0xfba9], // HEH GOAL (ہ)
  0x06cc: [0xfbfc, 0xfbfd, 0xfbfe, 0xfbff], // FARSI YEH (ی)
  0x06d2: [0xfbae, 0xfbaf, null, null], // YEH BARREE (ے)
};

// Mandatory Lam + Alef ligatures: [isolated, final]
const LAM_ALEF_LIGATURES: Record<number, [number, number]> = {
  0x0622: [0xfef5, 0xfef6],
  0x0623: [0xfef7, 0xfef8],
  0x0625: [0xfef9, 0xfefa],
  0x0627: [0xfefb, 0xfefc],
};

export interface HarfBuzzShapedGlyph {
  glyphId: number;
  cluster: number;
  xAdvance: number;
  yAdvance: number;
  xOffset: number;
  yOffset: number;
}

export interface RtlShapeResult {
  isRtl: boolean;
  isUrdu: boolean;
  logicalText: string;
  /** Visual-order, contextually-joined string safe for PDFium FPDFText_SetText */
  visualJoinedText: string;
  /** Exact HarfBuzz OpenType GSUB/GPOS shaped glyphs (when fontBytes supplied) */
  harfBuzzGlyphs: HarfBuzzShapedGlyph[];
  totalAdvanceUnits: number;
  unitsPerEm: number;
}

export function containsRtl(text: string): boolean {
  return RTL_CHAR_RE.test(text);
}

export function containsUrdu(text: string): boolean {
  return URDU_SPECIFIC_RE.test(text);
}

function isDiacritic(ch: string): boolean {
  return DIACRITIC_RE.test(ch);
}

function canJoinLeft(cp: number): boolean {
  const form = ARABIC_FORMS[cp];
  return Boolean(form && form[2] !== null);
}

function canJoinRight(cp: number): boolean {
  const form = ARABIC_FORMS[cp];
  return Boolean(form);
}

/**
 * Applies contextual Arabic/Urdu joining (initial/medial/final/isolated + Lam-Alef ligatures)
 * in logical order before BiDi visual reordering.
 */
export function shapeArabicContextualForms(logicalText: string): string {
  const chars = Array.from(logicalText);
  // Extract indices of base (non-diacritic) characters for neighbor joining checks
  const baseIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (!isDiacritic(chars[i]!)) {
      baseIndices.push(i);
    }
  }

  const out: string[] = [];
  for (let b = 0; b < baseIndices.length; b++) {
    const idx = baseIndices[b]!;
    const cp = chars[idx]!.codePointAt(0)!;
    const prevBaseCp = b > 0 ? chars[baseIndices[b - 1]!]!.codePointAt(0)! : -1;
    const nextBaseCp = b + 1 < baseIndices.length ? chars[baseIndices[b + 1]!]!.codePointAt(0)! : -1;

    // Collect trailing diacritics attached to this base character
    const nextIdx = b + 1 < baseIndices.length ? baseIndices[b + 1]! : chars.length;
    const trailingMarks = chars.slice(idx + 1, nextIdx).join("");

    // Mandatory Lam-Alef ligature check
    if (cp === 0x0644 && nextBaseCp in LAM_ALEF_LIGATURES) {
      const joinedRight = prevBaseCp !== -1 && canJoinLeft(prevBaseCp);
      const lig = LAM_ALEF_LIGATURES[nextBaseCp]!;
      const ligCp = joinedRight ? lig[1] : lig[0];
      const nextNextIdx = b + 2 < baseIndices.length ? baseIndices[b + 2]! : chars.length;
      const alefMarks = chars.slice(baseIndices[b + 1]! + 1, nextNextIdx).join("");
      out.push(String.fromCodePoint(ligCp) + trailingMarks + alefMarks);
      b++; // consume Alef
      continue;
    }

    const forms = ARABIC_FORMS[cp];
    if (!forms) {
      out.push(chars[idx]! + trailingMarks);
      continue;
    }

    const prevJoins = prevBaseCp !== -1 && canJoinLeft(prevBaseCp);
    const nextJoins = nextBaseCp !== -1 && canJoinRight(nextBaseCp) && forms[2] !== null;

    let chosen = forms[0]; // isolated
    if (prevJoins && nextJoins && forms[3] !== null) {
      chosen = forms[3]; // medial
    } else if (prevJoins) {
      chosen = forms[1]; // final
    } else if (nextJoins && forms[2] !== null) {
      chosen = forms[2]; // initial
    }

    out.push(String.fromCodePoint(chosen) + trailingMarks);
  }

  return out.join("");
}

/**
 * Reorders logical text into visual left-to-right drawing order using UAX #9 BiDi
 * while preserving embedded LTR English runs & digits in their natural order.
 */
export function reorderBidiVisual(text: string, baseDirection: "rtl" | "ltr" = "rtl"): string {
  if (!text) return text;
  const embedding = bidi.getEmbeddingLevels(text, baseDirection);
  return bidi.getReorderedString(text, embedding);
}

interface CachedHbFont {
  blob: HbBlob;
  face: HbFace;
  font: HbFont;
  unitsPerEm: number;
}

const MAX_CACHED_HB_FONTS = 6;
const HB_FONT_CACHE = new WeakMap<Uint8Array, CachedHbFont>();
const HB_CACHE_KEYS: Uint8Array[] = [];

function disposeHbResource(obj: unknown): void {
  if (obj && typeof (obj as { dispose?: () => void }).dispose === "function") {
    (obj as { dispose: () => void }).dispose();
  } else if (obj && typeof (obj as { [Symbol.dispose]?: () => void })[Symbol.dispose] === "function") {
    (obj as { [Symbol.dispose]: () => void })[Symbol.dispose]();
  }
}

function getOrCreateHbFont(fontBytes: Uint8Array): CachedHbFont {
  const existing = HB_FONT_CACHE.get(fontBytes);
  if (existing) {
    const idx = HB_CACHE_KEYS.indexOf(fontBytes);
    if (idx >= 0 && idx < HB_CACHE_KEYS.length - 1) {
      HB_CACHE_KEYS.splice(idx, 1);
      HB_CACHE_KEYS.push(fontBytes);
    }
    return existing;
  }

  while (HB_CACHE_KEYS.length >= MAX_CACHED_HB_FONTS) {
    const oldest = HB_CACHE_KEYS.shift();
    if (oldest) {
      const entry = HB_FONT_CACHE.get(oldest);
      if (entry) {
        disposeHbResource(entry.font);
        disposeHbResource(entry.face);
        disposeHbResource(entry.blob);
        HB_FONT_CACHE.delete(oldest);
      }
    }
  }

  const blob = new HbBlob(fontBytes);
  const face = new HbFace(blob, 0);
  const font = new HbFont(face);
  const entry: CachedHbFont = {
    blob,
    face,
    font,
    unitsPerEm: face.upem || 1000,
  };
  HB_FONT_CACHE.set(fontBytes, entry);
  HB_CACHE_KEYS.push(fontBytes);
  return entry;
}

export function clearHarfBuzzCache(): void {
  while (HB_CACHE_KEYS.length > 0) {
    const key = HB_CACHE_KEYS.pop();
    if (!key) continue;
    const entry = HB_FONT_CACHE.get(key);
    if (entry) {
      disposeHbResource(entry.font);
      disposeHbResource(entry.face);
      disposeHbResource(entry.blob);
      HB_FONT_CACHE.delete(key);
    }
  }
}

/**
 * Runs genuine HarfBuzz WASM OpenType GSUB/GPOS shaping on the text using the provided
 * TTF/OTF font bytes, returning exact glyph IDs, clusters, and advances.
 * Caches compiled HbBlob/HbFace/HbFont handles per font buffer for sub-ms repeat shaping.
 */
export function shapeWithHarfBuzz(
  text: string,
  fontBytes: Uint8Array,
): { glyphs: HarfBuzzShapedGlyph[]; totalAdvanceUnits: number; unitsPerEm: number } {
  const { font, unitsPerEm } = getOrCreateHbFont(fontBytes);
  const buffer = new HbBuffer();

  try {
    buffer.addText(text);
    buffer.guessSegmentProperties();
    hbShape(font, buffer);
    const infos = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();

    const glyphs: HarfBuzzShapedGlyph[] = [];
    let totalAdvanceUnits = 0;
    for (let i = 0; i < infos.length; i++) {
      const info = infos[i]!;
      const pos = positions[i]!;
      totalAdvanceUnits += pos.xAdvance;
      glyphs.push({
        glyphId: info.codepoint,
        cluster: info.cluster,
        xAdvance: pos.xAdvance,
        yAdvance: pos.yAdvance,
        xOffset: pos.xOffset,
        yOffset: pos.yOffset,
      });
    }
    return { glyphs, totalAdvanceUnits, unitsPerEm };
  } finally {
    disposeHbResource(buffer);
  }
}

/**
 * Complete RTL + BiDi + HarfBuzz shaping pipeline for Urdu & Arabic text edits.
 */
export function shapeRtlText(logicalText: string, fontBytes?: Uint8Array): RtlShapeResult {
  const isRtl = containsRtl(logicalText);
  const isUrdu = containsUrdu(logicalText);

  if (!isRtl) {
    return {
      isRtl: false,
      isUrdu: false,
      logicalText,
      visualJoinedText: logicalText,
      harfBuzzGlyphs: [],
      totalAdvanceUnits: 0,
      unitsPerEm: 1000,
    };
  }

  const normalized = logicalText.replace(/\s*[\u2013\u2014-]\s*/g, "، ");
  const joined = shapeArabicContextualForms(normalized);
  const visualJoinedText = reorderBidiVisual(joined, "rtl");

  let harfBuzzGlyphs: HarfBuzzShapedGlyph[] = [];
  let totalAdvanceUnits = 0;
  let unitsPerEm = 1000;

  if (fontBytes && fontBytes.byteLength > 0) {
    const hb = shapeWithHarfBuzz(logicalText, fontBytes);
    harfBuzzGlyphs = hb.glyphs;
    totalAdvanceUnits = hb.totalAdvanceUnits;
    unitsPerEm = hb.unitsPerEm;
  }

  return {
    isRtl: true,
    isUrdu,
    logicalText,
    visualJoinedText,
    harfBuzzGlyphs,
    totalAdvanceUnits,
    unitsPerEm,
  };
}
