export type FontTier = 1 | 2 | 3 | 4 | 5;

export type FontTierLabel =
  | "Embedded Original"
  | "Local OS Font"
  | "Cached Open Font"
  | "Metric-Matched Free Font"
  | "User Uploaded Font";

export interface FontMatchReport {
  originalFontName: string;
  originalNormalizedFamily: string;
  resolvedFontName: string;
  tier: FontTier;
  tierLabel: FontTierLabel;
  isExactMatch: boolean;
  wasSubsetMiss: boolean;
  missingChars: string[];
  metricScaleWarning?: string;
}

export interface PdfRect {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

export interface PdfColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface PdfMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export type FallbackFontKey =
  | "sans"
  | "sans-bold"
  | "serif"
  | "serif-bold"
  | "mono"
  | "arabic"
  | "urdu";

export type EditRefusalCode =
  | "DOCUMENT_READ_ONLY"
  | "DIGITALLY_SIGNED"
  | "LEGACY_CMAP_UNREADABLE"
  | "UNSUPPORTED_SCRIPT"
  | "FRAGMENTED_LINE"
  | "MISSING_GLYPHS"
  | "OVERLAP_DETECTED"
  | "MARGIN_OVERFLOW"
  | "OLD_TEXT_REMAINS"
  | "OUTSIDE_DRIFT_DETECTED"
  | "RENDER_VERIFICATION_FAILED";

export class EditRefusedError extends Error {
  readonly code: EditRefusalCode;
  readonly rolledBack: boolean;
  readonly missingChars?: string[];

  constructor(
    code: EditRefusalCode,
    message: string,
    opts?: { rolledBack?: boolean; missingChars?: string[] },
  ) {
    super(message);
    this.name = "EditRefusedError";
    this.code = code;
    this.rolledBack = Boolean(opts?.rolledBack);
    this.missingChars = opts?.missingChars;
  }
}

export interface EditTextOptions {
  preferredUserFontName?: string;
  preferredFallbackKey?: FallbackFontKey;
  baselineScale?: number;
  fontSize?: number;
  fillColor?: PdfColor;
  bold?: boolean;
  italic?: boolean;
  renderMode?: 0 | 1 | 2;
  rotationDeg?: number;
  horizontalScale?: number;
  /** Must be explicitly true to allow mutating a digitally signed PDF (breaks signature). */
  allowSignedEdit?: boolean;
}

export interface EditableTextObject {
  id: string;
  objectIndex: number;
  pageIndex: number;
  text: string;
  fontName: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  isItalic: boolean;
  isEmbedded: boolean;
  isSubset: boolean;
  hasUnicodeMapError: boolean;
  isRtl: boolean;
  bounds: PdfRect;
  matrix: PdfMatrix;
  fillColor: PdfColor;
  renderMode?: number;
  rotationDeg?: number;
  horizontalScale?: number;
  isSyntheticItalic?: boolean;
  /** Phase 1 safety flag: false when editing this object cannot be performed safely yet. */
  editable?: boolean;
  disabledCode?: EditRefusalCode;
  disabledReason?: string;
}

export interface TextWordGroup {
  id: string;
  objectIds: string[];
  text: string;
  bounds: PdfRect;
  direction: "ltr" | "rtl";
  fontName: string;
  fontSize: number;
}

export interface TextLineGroup {
  id: string;
  pageIndex: number;
  objectIds: string[];
  text: string;
  bounds: PdfRect;
  fontName: string;
  fontFamily?: string;
  fontSize: number;
  fontWeight?: number;
  isItalic?: boolean;
  fillColor?: PdfColor;
  rotationDeg?: number;
  baselineY: number;
  direction: "ltr" | "rtl";
  isRtl: boolean;
  columnIndex: number;
  paragraphIndex: number;
  paragraphId: string;
  words: TextWordGroup[];
  /** False when underlying CMap/ToUnicode extraction is unreliable (show original line to user). */
  extractionReliable: boolean;
  extractionNote?: string;
  editable?: boolean;
  disabledCode?: EditRefusalCode;
  disabledReason?: string;
}

export interface TextParagraphGroup {
  id: string;
  pageIndex: number;
  lineIds: string[];
  objectIds: string[];
  text: string;
  bounds: PdfRect;
  direction: "ltr" | "rtl";
  alignment: "left" | "right" | "center" | "justify";
  columnIndex: number;
  fontName: string;
  fontFamily: string;
  fontSize: number;
  lineHeightPt: number;
  maxWidthPt: number;
  extractionReliable: boolean;
  extractionNote?: string;
  editable?: boolean;
  disabledCode?: EditRefusalCode;
  disabledReason?: string;
}

export interface EditablePageObject {
  id: string;
  objectIndex: number;
  pageIndex: number;
  kind: "image" | "path" | "form";
  bounds: PdfRect;
}

export interface SignatureInfo {
  index: number;
  subFilter: string;
  reason: string;
  time: string;
  byteRange: number[];
}

export interface PageInspection {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  rotation: 0 | 90 | 180 | 270;
  textObjectCount: number;
  imageObjectCount: number;
  pathObjectCount: number;
  isScanned: boolean;
  hasCMapErrors: boolean;
  cmapErrorCount: number;
  textObjects: EditableTextObject[];
  lines: TextLineGroup[];
  paragraphs: TextParagraphGroup[];
  nonTextObjects: EditablePageObject[];
}

export interface DocumentInspection {
  fileName: string;
  byteLength: number;
  pageCount: number;
  hasDigitalSignature: boolean;
  signatures: SignatureInfo[];
  /** False when PDF security permissions prohibit modifying contents (modify=none). */
  canModify?: boolean;
  modificationRestrictionReason?: string;
  embeddedFonts: Array<{
    name: string;
    family: string;
    isEmbedded: boolean;
    isSubset: boolean;
    weight: number;
  }>;
  scannedPages: number[];
}

export interface RenderedPageBitmap {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
  rgba: Uint8ClampedArray;
}

export interface PixelDiffReport {
  pageIndex: number;
  width: number;
  height: number;
  totalPixels: number;
  outsideRoiPixels: number;
  changedOutsideRoiPixels: number;
  outsideDiffPercent: number;
  changedInsideRoiPixels: number;
  passed: boolean;
}

export interface EditTextResult {
  objectId: string;
  pageIndex: number;
  previousText: string;
  newText: string;
  fontReport: FontMatchReport;
  updatedBounds: PdfRect;
  shapedWithHarfBuzz: boolean;
  fontSize?: number;
  fillColor?: PdfColor;
}

export interface EditLineResult {
  lineId: string;
  pageIndex: number;
  previousText: string;
  newText: string;
  removedObjectCount: number;
  createdObjectId: string;
  fontReport: FontMatchReport;
  updatedBounds: PdfRect;
  fontSize: number;
  fillColor: PdfColor;
}

export interface EditParagraphResult {
  paragraphId: string;
  pageIndex: number;
  previousText: string;
  newText: string;
  removedObjectCount: number;
  writtenLines: string[];
  createdObjectIds: string[];
  fontReport: FontMatchReport;
  updatedBounds: PdfRect;
  fontSize: number;
  fillColor: PdfColor;
}

export interface TextSearchMatch {
  pageIndex: number;
  objectId: string;
  objectIndex: number;
  text: string;
  bounds: PdfRect;
}

export interface EnginePerformanceMetrics {
  lastRenderMs: number;
  lastInspectMs: number;
  lastEditMs: number;
  lastDiffMs: number;
  cachedRenders: number;
  cachedInspections: number;
}

export interface FontBinaryRecord {
  name: string;
  family: string;
  weight: number;
  italic: boolean;
  tier: FontTier;
  bytes: Uint8Array;
}

/** Platform-agnostic file I/O adapter implemented per host (Web, Extension, Desktop, Mobile). */
export interface FileAdapter {
  pickOpenPdf(): Promise<{ name: string; path?: string; bytes: Uint8Array } | null>;
  savePdf(
    bytes: Uint8Array,
    suggestedName: string,
    options?: { targetPath?: string; forceCopy?: boolean },
  ): Promise<{ saved: boolean; path?: string }>;
}

/** Platform-agnostic font provider (Tier 2 OS fonts / Tier 3 open-source cache / Tier 5 user uploads). */
export interface FontAdapter {
  findLocalFont(query: {
    baseName: string;
    family: string;
    weight: number;
    italic: boolean;
    requiredChars: string[];
  }): Promise<FontBinaryRecord | null>;
  listInstalledFamilies?(): Promise<string[]>;
}

/** Platform-agnostic crash-safe draft & font cache storage (OPFS / IndexedDB / native app data). */
export interface StorageAdapter {
  saveDraft(docId: string, bytes: Uint8Array, meta: Record<string, unknown>): Promise<void>;
  loadDraft(docId: string): Promise<{ bytes: Uint8Array; meta: Record<string, unknown> } | null>;
  listDrafts(): Promise<Array<{ docId: string; meta: Record<string, unknown> }>>;
  deleteDraft(docId: string): Promise<void>;
  getCachedFont?(fontKey: string): Promise<Uint8Array | null>;
  putCachedFont?(fontKey: string, bytes: Uint8Array): Promise<void>;
}

/** Metric-compatible (same-width) free fallback font lookup table (Tier 4). */
export interface MetricCompatibleEntry {
  metricFamily: string;
  fallbackFileKey: FallbackFontKey;
  aliases: string[];
}

export const METRIC_COMPATIBLE_MAP: MetricCompatibleEntry[] = [
  {
    metricFamily: "Liberation Sans",
    fallbackFileKey: "sans",
    aliases: ["arial", "helvetica", "helveticaneue", "nimbus sans", "roboto", "inter", "calibri", "carlito", "segoe ui", "sf pro", "liberationsans", "sans"],
  },
  {
    metricFamily: "Liberation Serif",
    fallbackFileKey: "serif",
    aliases: ["times", "times new roman", "timesnewroman", "cambria", "caladea", "georgia", "garamond", "computer modern", "cmr", "lmroman", "liberationserif", "serif"],
  },
  {
    metricFamily: "Liberation Mono",
    fallbackFileKey: "mono",
    aliases: ["courier", "courier new", "consolas", "menlo", "monaco", "jetbrains mono", "fira code", "dejavu sans mono", "liberationmono", "mono"],
  },
  {
    metricFamily: "Noto Naskh Arabic",
    fallbackFileKey: "arabic",
    aliases: ["arabic", "naskh", "tahoma", "sakkal majalla", "simplified arabic", "traditional arabic", "amiri", "vazirmatn", "notonaskharabic", "notosansarabic"],
  },
  {
    metricFamily: "Noto Nastaliq Urdu",
    fallbackFileKey: "urdu",
    aliases: ["nastaliq", "urdu", "jameel noori", "alvi", "mehr", "notonastaliqurdu"],
  },
];

export function stripSubsetPrefix(pdfFontName: string): string {
  // PDF subset tags follow the 6 uppercase letters + '+' convention (e.g. ABCDEF+Arial-BoldMT)
  return pdfFontName.replace(/^[A-Z]{6}\+/, "").replace(/-\d+$/, "");
}

export function normalizeFontFamily(pdfFontName: string): string {
  const clean = stripSubsetPrefix(pdfFontName);
  return clean
    .replace(/[-_,]?(BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular|Medium|SemiBold|Light|MT|PSMT)$/i, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
}

export function resolveMetricCompatibleEntry(
  fontName: string,
  opts?: { isBold?: boolean; isRtl?: boolean; preferUrdu?: boolean },
): MetricCompatibleEntry {
  const norm = normalizeFontFamily(fontName).toLowerCase();
  if (opts?.isRtl) {
    if (opts.preferUrdu || norm.includes("nastaliq") || norm.includes("urdu")) {
      return METRIC_COMPATIBLE_MAP[4]!;
    }
    return METRIC_COMPATIBLE_MAP[3]!;
  }
  for (const entry of METRIC_COMPATIBLE_MAP) {
    if (entry.aliases.some((alias) => norm.includes(alias))) {
      if (opts?.isBold && entry.fallbackFileKey === "sans") {
        return { ...entry, fallbackFileKey: "sans-bold", metricFamily: "Liberation Sans Bold" };
      }
      if (opts?.isBold && entry.fallbackFileKey === "serif") {
        return { ...entry, fallbackFileKey: "serif-bold", metricFamily: "Liberation Serif Bold" };
      }
      return entry;
    }
  }
  return opts?.isBold
    ? { metricFamily: "Liberation Sans Bold", fallbackFileKey: "sans-bold", aliases: [] }
    : METRIC_COMPATIBLE_MAP[0]!;
}

export const BRAND_META = {
  name: "PDFJutsu",
  domain: "https://pdfjutsu.com",
  repo: "https://github.com/hashirsajid58200p/pdfjutsu",
  webTitle: "PDFJutsu — Free Offline PDF Editor (Keep Same Font & Layout)",
  h1Target: "Edit PDF without changing font or format — free & 100% offline.",
  extensionName: "PDFJutsu: Free Offline PDF Editor (Same Font)",
  extensionShortName: "PDFJutsu",
  desktopIdentifier: "com.pdfjutsu.app",
  version: "0.1.0",
} as const;
