import { init as initPdfium, type WrappedPdfiumModule } from "@embedpdf/pdfium";
import { PDFDocument } from "pdf-lib";
import {
  EditRefusedError,
  type DocumentInspection,
  type EditLineResult,
  type EditParagraphResult,
  type EditTextOptions,
  type EditTextResult,
  type EditablePageObject,
  type EditableTextObject,
  type EnginePerformanceMetrics,
  type FallbackFontKey,
  type FontAdapter,
  type FontBinaryRecord,
  type FontMatchReport,
  type PageInspection,
  type PdfColor,
  type PdfMatrix,
  type PdfRect,
  type PixelDiffReport,
  type RenderedPageBitmap,
  type SignatureInfo,
  type StorageAdapter,
  type TextSearchMatch,
  normalizeFontFamily,
} from "@pdfjutsu/shared";
import { HonestFontResolver, extractSupportedCodePoints } from "./font-resolver.js";
import {
  checkScriptSupport,
  evaluateLineEditability,
  evaluateObjectEditability,
  evaluateParagraphEditability,
  verifyPostEditMultiObjectLayout,
  verifyPostEditRenderAndLayout,
  verifyShapedGlyphCoverage,
} from "./edit-safety.js";
import { comparePageBitmapsOutsideRoi } from "./pixel-diff.js";
import { containsRtl, containsUrdu, shapeRtlText, shapeWithHarfBuzz } from "./rtl-shaper.js";
import { analyzePageLayout } from "./text-layout.js";

const FPDF_PAGEOBJ_TEXT = 1;
const FPDF_PAGEOBJ_PATH = 2;
const FPDF_PAGEOBJ_IMAGE = 3;
const FPDF_PAGEOBJ_FORM = 5;
const FPDFBitmap_BGRA = 4;
const FPDF_FONT_TRUETYPE = 2;
// FPDF_ANNOT (0x01) | FPDF_LCD_TEXT (0x02) | FPDF_REVERSE_BYTE_ORDER (0x10 -> native RGBA!)
const FPDF_RENDER_FLAGS_CRISP_RGBA = 0x01 | 0x02 | 0x10;

const MAX_UNDO_SNAPSHOTS = 24;
const MAX_UNDO_BYTES = 64 * 1024 * 1024;
const MAX_CACHED_RENDERS = 16;
const MAX_RENDER_CACHE_BYTES = 96 * 1024 * 1024;
const MAX_RENDER_PIXELS = 4_500_000;
const MAX_CACHED_THUMBNAILS = 48;
const MAX_CACHED_INSPECTIONS = 32;
const SCRATCH_BUFFER_BYTES = 64;
const FPDF_ERR_PASSWORD = 4;

type UndoEntry =
  | { kind: "snapshot"; bytes: Uint8Array }
  | { kind: "move"; pageIndex: number; objectIndex: number; dxPt: number; dyPt: number }
  | { kind: "rotate"; pageIndex: number; deltaDegrees: 90 | 180 | 270 };

function hasPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.byteLength, 1024);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

const UTF8_DECODER = new TextDecoder("utf-8");
const UTF16LE_DECODER = new TextDecoder("utf-16le");

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

export function decomposeTextMatrix(matrix: PdfMatrix): {
  scaleY: number;
  horizontalScale: number;
  skewX: number;
  rotationDeg: number;
} {
  const sx = Math.hypot(matrix.a, matrix.b) || 1;
  const angleRad = Math.atan2(matrix.b, matrix.a);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const cUnrot = matrix.c * cos + matrix.d * sin;
  const dUnrot = -matrix.c * sin + matrix.d * cos;
  const scaleY = Math.abs(dUnrot) > 1e-4 ? dUnrot : sx;
  const absY = Math.abs(scaleY) || 1;
  const horizontalScale = Number((sx / absY).toFixed(3));
  const skewX = cUnrot / scaleY;
  const rotationDeg = Number(((angleRad * 180) / Math.PI).toFixed(1));
  return { scaleY, horizontalScale, skewX, rotationDeg };
}

export function composeTextMatrix(params: {
  scaleY: number;
  horizontalScale: number;
  skewX: number;
  rotationDeg: number;
  e: number;
  f: number;
}): PdfMatrix {
  const rad = (params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const sx = Math.abs(params.scaleY) * params.horizontalScale;
  return {
    a: sx * cos,
    b: sx * sin,
    c: params.scaleY * (params.skewX * cos - sin),
    d: params.scaleY * (params.skewX * sin + cos),
    e: params.e,
    f: params.f,
  };
}

type FontResolveOpts = {
  preferredUserFontName?: string;
  preferredFallbackKey?: FallbackFontKey;
  bold?: boolean;
  italic?: boolean;
};

interface LoadedDocHandle {
  docPtr: number;
  memPtr: number;
  fileName: string;
  password: string;
  originalBytes: Uint8Array;
  currentBytes: Uint8Array;
  dirty: boolean;
  canModify: boolean;
  modificationRestrictionReason?: string;
  hasDigitalSignature: boolean;
  origDoc?: { docPtr: number; memPtr: number };
}

export interface PdfJutsuEngineOptions {
  wasmBinary?: ArrayBuffer;
  fontAdapter?: FontAdapter;
  storageAdapter?: StorageAdapter;
}

export class PdfJutsuEngine {
  private m: WrappedPdfiumModule | null = null;
  private scratchPtr = 0;
  private active: LoadedDocHandle | null = null;
  private readonly fontResolver = new HonestFontResolver();
  private undoStack: UndoEntry[] = [];
  private redoStack: UndoEntry[] = [];
  private editedRectsByPage = new Map<number, PdfRect[]>();
  private baselineRenderByPage = new Map<string, RenderedPageBitmap>();
  private renderCache = new Map<string, RenderedPageBitmap>();
  private renderCacheBytes = 0;
  private thumbnailCache = new Map<string, RenderedPageBitmap>();
  private pageInspectionCache = new Map<number, PageInspection>();
  private pageTextCache = new Map<number, string>();
  private embeddedFontBytesCache = new Map<string, Uint8Array | null>();
  private undoStackBytes = 0;
  private loadedFontCache = new Map<string, number>();
  private lastRenderMs = 0;
  private lastInspectMs = 0;
  private lastEditMs = 0;
  private lastDiffMs = 0;

  constructor(private readonly options: PdfJutsuEngineOptions = {}) {
    this.fontResolver.setAdapters({
      fontAdapter: options.fontAdapter,
      storageAdapter: options.storageAdapter,
    });
  }

  async init(): Promise<void> {
    if (this.m) return;
    const mod = await initPdfium(
      this.options.wasmBinary ? { wasmBinary: this.options.wasmBinary } : {},
    );
    mod.PDFiumExt_Init();
    this.m = mod;
    this.scratchPtr = mod.pdfium.wasmExports.malloc(SCRATCH_BUFFER_BYTES);
  }

  dispose(): void {
    this.closeDocument();
    if (this.scratchPtr && this.m) {
      this.m.pdfium.wasmExports.free(this.scratchPtr);
      this.scratchPtr = 0;
    }
  }

  getPerformanceMetrics(): EnginePerformanceMetrics {
    return {
      lastRenderMs: Number(this.lastRenderMs.toFixed(2)),
      lastInspectMs: Number(this.lastInspectMs.toFixed(2)),
      lastEditMs: Number(this.lastEditMs.toFixed(2)),
      lastDiffMs: Number(this.lastDiffMs.toFixed(2)),
      cachedRenders: this.renderCache.size,
      cachedInspections: this.pageInspectionCache.size,
    };
  }

  private invalidatePageCaches(pageIndex: number): void {
    this.pageInspectionCache.delete(pageIndex);
    this.pageTextCache.delete(pageIndex);
    const prefix = `${pageIndex}@`;
    for (const key of Array.from(this.renderCache.keys())) {
      if (key.startsWith(prefix)) {
        const entry = this.renderCache.get(key);
        if (entry) this.renderCacheBytes -= entry.rgba.byteLength;
        this.renderCache.delete(key);
      }
    }
    if (this.renderCacheBytes < 0) this.renderCacheBytes = 0;
    for (const key of Array.from(this.thumbnailCache.keys())) {
      if (key.startsWith(prefix)) {
        this.thumbnailCache.delete(key);
      }
    }
  }

  private clearAllDocCaches(): void {
    this.renderCache.clear();
    this.renderCacheBytes = 0;
    this.thumbnailCache.clear();
    this.pageInspectionCache.clear();
    this.pageTextCache.clear();
    this.embeddedFontBytesCache.clear();
    const closeFont = (this.m as unknown as { FPDFFont_Close?: (h: number) => void } | null)?.FPDFFont_Close;
    if (typeof closeFont === "function") {
      for (const handle of this.loadedFontCache.values()) {
        try {
          closeFont(handle);
        } catch {
          // Ignore font close errors during teardown
        }
      }
    }
    this.loadedFontCache.clear();
  }

  private recordEditedRoi(pageIndex: number, rect: PdfRect): void {
    const existing = this.editedRectsByPage.get(pageIndex) ?? [];
    existing.push(rect);
    this.editedRectsByPage.set(pageIndex, existing);
  }

  private ensureBaselineCaptured(pageIndex: number, scale = 1.5): void {
    const key = `${pageIndex}@${scale.toFixed(2)}`;
    if (!this.baselineRenderByPage.has(key)) {
      this.renderPage(pageIndex, scale, { captureBaseline: true });
    }
  }

  private computeEffectiveScale(wPt: number, hPt: number, requestedScale: number): number {
    const safeWPt = Math.max(1, wPt);
    const safeHPt = Math.max(1, hPt);
    const pixels = safeWPt * requestedScale * (safeHPt * requestedScale);
    if (pixels <= MAX_RENDER_PIXELS) return requestedScale;
    const cap = Math.sqrt(MAX_RENDER_PIXELS / (safeWPt * safeHPt));
    return Math.max(0.25, Number(cap.toFixed(3)));
  }

  private getMaterializedBytes(): Uint8Array {
    const doc = this.ensureDoc();
    if (!doc.dirty) return doc.currentBytes;
    const saved = this.serializeActiveDoc();
    doc.currentBytes = saved;
    doc.dirty = false;
    return saved;
  }

  private ensureInit(): WrappedPdfiumModule {
    if (!this.m) {
      throw new Error("PdfJutsuEngine not initialized. Call init() first.");
    }
    return this.m;
  }

  private ensureDoc(): LoadedDocHandle {
    if (!this.active) {
      throw new Error("No PDF document is currently open.");
    }
    return this.active;
  }

  registerUserFont(record: Omit<FontBinaryRecord, "tier">): void {
    this.fontResolver.registerUserFont(record);
  }

  registerFallbackFont(key: string, record: Omit<FontBinaryRecord, "tier">): void {
    this.fontResolver.registerFallbackFont(key, record);
  }

  listUserFonts() {
    return this.fontResolver.listUserFonts();
  }

  listFallbackFonts() {
    return this.fontResolver.listFallbackFonts();
  }

  setAdapters(adapters: { fontAdapter?: FontAdapter; storageAdapter?: StorageAdapter }): void {
    this.fontResolver.setAdapters(adapters);
  }

  // --- Low-level WASM memory helpers (every malloc paired with free) ---

  private get heap(): Uint8Array {
    return (this.ensureInit().pdfium as unknown as { HEAPU8: Uint8Array }).HEAPU8;
  }

  private allocBytes(bytes: Uint8Array): number {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(bytes.byteLength);
    this.heap.set(bytes, ptr);
    return ptr;
  }

  private free(ptr: number): void {
    if (!ptr || !this.m) return;
    this.m.pdfium.wasmExports.free(ptr);
  }

  private allocUtf16Le(str: string): number {
    const buf = new Uint8Array((str.length + 1) * 2);
    const dv = new DataView(buf.buffer);
    for (let i = 0; i < str.length; i++) {
      dv.setUint16(i * 2, str.charCodeAt(i), true);
    }
    return this.allocBytes(buf);
  }

  private readUtf16Le(ptr: number, byteLen: number): string {
    if (byteLen <= 2) return "";
    const u8 = this.heap.subarray(ptr, ptr + byteLen);
    let end = u8.byteLength;
    while (end >= 2 && u8[end - 1] === 0 && u8[end - 2] === 0) {
      end -= 2;
    }
    return end === 0 ? "" : UTF16LE_DECODER.decode(u8.subarray(0, end));
  }

  private readUtf8(ptr: number, byteLen: number): string {
    if (byteLen <= 1) return "";
    const slice = this.heap.subarray(ptr, ptr + byteLen - 1);
    return UTF8_DECODER.decode(slice);
  }

  private getFontBaseName(fontHandle: number): string {
    const m = this.ensureInit();
    const len = m.FPDFFont_GetBaseFontName(fontHandle, 0, 0);
    if (len <= 0) return "";
    const ptr = m.pdfium.wasmExports.malloc(len);
    try {
      m.FPDFFont_GetBaseFontName(fontHandle, ptr, len);
      return this.readUtf8(ptr, len);
    } finally {
      this.free(ptr);
    }
  }

  private getFontFamilyName(fontHandle: number): string {
    const m = this.ensureInit();
    const len = m.FPDFFont_GetFamilyName(fontHandle, 0, 0);
    if (len <= 0) return "";
    const ptr = m.pdfium.wasmExports.malloc(len);
    try {
      m.FPDFFont_GetFamilyName(fontHandle, ptr, len);
      return this.readUtf8(ptr, len);
    } finally {
      this.free(ptr);
    }
  }

  private getEmbeddedFontBytes(fontHandle: number): Uint8Array | null {
    const m = this.ensureInit();
    if (!m.FPDFFont_GetIsEmbedded(fontHandle)) return null;
    const outLenPtr = this.scratchPtr;
    const ok1 = m.FPDFFont_GetFontData(fontHandle, 0, 0, outLenPtr);
    const size = new Uint32Array(this.heap.buffer, outLenPtr, 1)[0] ?? 0;
    if (!ok1 || size === 0) return null;
    const dataPtr = m.pdfium.wasmExports.malloc(size);
    try {
      const ok2 = m.FPDFFont_GetFontData(fontHandle, dataPtr, size, outLenPtr);
      if (!ok2) return null;
      return new Uint8Array(this.heap.subarray(dataPtr, dataPtr + size));
    } finally {
      this.free(dataPtr);
    }
  }

  private getObjBounds(obj: number): PdfRect {
    const m = this.ensureInit();
    const ptr = this.scratchPtr;
    m.FPDFPageObj_GetBounds(obj, ptr, ptr + 4, ptr + 8, ptr + 12);
    const f = new Float32Array(this.heap.buffer, ptr, 4);
    return { left: f[0]!, bottom: f[1]!, right: f[2]!, top: f[3]! };
  }

  private getObjMatrix(obj: number): PdfMatrix {
    const m = this.ensureInit();
    const ptr = this.scratchPtr;
    const ok = m.FPDFPageObj_GetMatrix(obj, ptr);
    if (!ok) return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    const f = new Float32Array(this.heap.buffer, ptr, 6);
    return { a: f[0]!, b: f[1]!, c: f[2]!, d: f[3]!, e: f[4]!, f: f[5]! };
  }

  private setObjMatrix(obj: number, matrix: PdfMatrix): boolean {
    const m = this.ensureInit();
    const ptr = this.scratchPtr;
    const f = new Float32Array(this.heap.buffer, ptr, 6);
    f[0] = matrix.a;
    f[1] = matrix.b;
    f[2] = matrix.c;
    f[3] = matrix.d;
    f[4] = matrix.e;
    f[5] = matrix.f;
    return Boolean(m.FPDFPageObj_SetMatrix(obj, ptr));
  }

  private getObjFillColor(obj: number): PdfColor {
    const m = this.ensureInit();
    const ptr = this.scratchPtr;
    const ok = m.FPDFPageObj_GetFillColor(obj, ptr, ptr + 4, ptr + 8, ptr + 12);
    if (!ok) return { r: 17, g: 17, b: 19, a: 255 };
    const u = new Uint32Array(this.heap.buffer, ptr, 4);
    return { r: u[0]!, g: u[1]!, b: u[2]!, a: u[3]! };
  }

  private getTextObjFontSize(obj: number): number {
    const m = this.ensureInit();
    const ptr = this.scratchPtr;
    const ok = m.FPDFTextObj_GetFontSize(obj, ptr);
    if (!ok) return 12;
    return new Float32Array(this.heap.buffer, ptr, 1)[0] ?? 12;
  }

  private getTextObjString(obj: number, textPage: number): string {
    const m = this.ensureInit();
    const len = m.FPDFTextObj_GetText(obj, textPage, 0, 0);
    if (len <= 2) return "";
    const ptr = m.pdfium.wasmExports.malloc(len);
    try {
      m.FPDFTextObj_GetText(obj, textPage, ptr, len);
      return this.readUtf16Le(ptr, len);
    } finally {
      this.free(ptr);
    }
  }

  private readSignatures(docPtr: number): SignatureInfo[] {
    const m = this.ensureInit();
    const count = m.FPDF_GetSignatureCount(docPtr);
    const sigs: SignatureInfo[] = [];
    for (let i = 0; i < count; i++) {
      const sigObj = m.FPDF_GetSignatureObject(docPtr, i);
      if (!sigObj) continue;

      const readSigUtf8 = (fn: (s: number, b: number, l: number) => number): string => {
        const len = fn(sigObj, 0, 0);
        if (len <= 1) return "";
        const p = m.pdfium.wasmExports.malloc(len);
        try {
          fn(sigObj, p, len);
          return this.readUtf8(p, len);
        } finally {
          this.free(p);
        }
      };

      const readSigUtf16 = (fn: (s: number, b: number, l: number) => number): string => {
        const len = fn(sigObj, 0, 0);
        if (len <= 2) return "";
        const p = m.pdfium.wasmExports.malloc(len);
        try {
          fn(sigObj, p, len);
          return this.readUtf16Le(p, len);
        } finally {
          this.free(p);
        }
      };

      const subFilter = readSigUtf8((s, b, l) => m.FPDFSignatureObj_GetSubFilter(s, b, l));
      const reason = readSigUtf16((s, b, l) => m.FPDFSignatureObj_GetReason(s, b, l));
      const time = readSigUtf8((s, b, l) => m.FPDFSignatureObj_GetTime(s, b, l));

      const brLen = m.FPDFSignatureObj_GetByteRange(sigObj, 0, 0);
      const byteRange: number[] = [];
      if (brLen > 0) {
        const p = m.pdfium.wasmExports.malloc(brLen * 4);
        try {
          m.FPDFSignatureObj_GetByteRange(sigObj, p, brLen);
          const arr = new Int32Array(this.heap.buffer, p, brLen);
          for (let k = 0; k < brLen; k++) byteRange.push(arr[k]!);
        } finally {
          this.free(p);
        }
      }

      sigs.push({ index: i, subFilter, reason, time, byteRange });
    }
    return sigs;
  }

  private serializeActiveDoc(): Uint8Array {
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const writer = m.PDFiumExt_OpenFileWriter();
    try {
      const ok = m.PDFiumExt_SaveAsCopy(docPtr, writer);
      if (!ok) throw new Error("PDFiumExt_SaveAsCopy failed");
      const size = m.PDFiumExt_GetFileWriterSize(writer);
      const bufPtr = m.pdfium.wasmExports.malloc(size);
      try {
        m.PDFiumExt_GetFileWriterData(writer, bufPtr, size);
        return new Uint8Array(this.heap.subarray(bufPtr, bufPtr + size));
      } finally {
        this.free(bufPtr);
      }
    } finally {
      m.PDFiumExt_CloseFileWriter(writer);
    }
  }

  private readDocModifyPermission(docPtr: number): { canModify: boolean; reason?: string } {
    const m = this.ensureInit();
    const getRev = (m as unknown as { FPDF_GetSecurityHandlerRevision?: (d: number) => number })
      .FPDF_GetSecurityHandlerRevision;
    const getPerms = (m as unknown as { FPDF_GetDocPermissions?: (d: number) => number })
      .FPDF_GetDocPermissions;
    if (typeof getRev !== "function" || typeof getPerms !== "function") {
      return { canModify: true };
    }
    const rev = getRev(docPtr);
    if (rev < 0) return { canModify: true };
    const perms = getPerms(docPtr);
    // PDF 1.7 Table 22 bit 4 (1 << 3 = 0x08): Modify the contents of the document
    if ((perms & 0x08) === 0) {
      return {
        canModify: false,
        reason:
          "This PDF restricts content modification (modify=none). Editing is disabled to respect document permissions.",
      };
    }
    return { canModify: true };
  }

  private reloadActiveFromBytes(bytes: Uint8Array): void {
    const m = this.ensureInit();
    const prev = this.ensureDoc();
    const copy = new Uint8Array(bytes);
    const memPtr = this.allocBytes(copy);
    let docPtr = m.FPDF_LoadMemDocument(memPtr, copy.byteLength, prev.password);
    if (!docPtr && prev.password) {
      docPtr = m.FPDF_LoadMemDocument(memPtr, copy.byteLength, "");
    }
    if (!docPtr) {
      this.free(memPtr);
      throw new Error("Failed to reload modified PDF bytes in PDFium.");
    }
    m.FPDF_CloseDocument(prev.docPtr);
    this.free(prev.memPtr);
    this.clearAllDocCaches();
    this.active = {
      ...prev,
      docPtr,
      memPtr,
      currentBytes: copy,
      dirty: false,
    };
  }

  private pushUndoSnapshot(): void {
    const snapshot = this.getMaterializedBytes();
    this.undoStack.push({ kind: "snapshot", bytes: snapshot });
    this.undoStackBytes += snapshot.byteLength;
    this.trimUndoStack();
    this.redoStack = [];
  }

  private pushDeltaUndo(entry: UndoEntry): void {
    this.undoStack.push(entry);
    this.trimUndoStack();
    this.redoStack = [];
  }

  private trimUndoStack(): void {
    while (
      this.undoStack.length > 1 &&
      (this.undoStack.length > MAX_UNDO_SNAPSHOTS || this.undoStackBytes > MAX_UNDO_BYTES)
    ) {
      const dropped = this.undoStack.shift();
      if (dropped?.kind === "snapshot") {
        this.undoStackBytes -= dropped.bytes.byteLength;
      }
    }
  }

  // --- Public Document Lifecycle ---

  async openDocument(
    bytes: Uint8Array,
    fileName = "document.pdf",
    password = "",
  ): Promise<DocumentInspection> {
    await this.init();
    this.closeDocument();
    const m = this.ensureInit();

    if (!bytes || bytes.byteLength < 5 || !hasPdfHeader(bytes)) {
      throw new Error("Invalid PDF file: missing %PDF- header.");
    }

    const copy = new Uint8Array(bytes);
    const memPtr = this.allocBytes(copy);
    const docPtr = m.FPDF_LoadMemDocument(memPtr, copy.byteLength, password);
    if (!docPtr) {
      this.free(memPtr);
      const getLastErr = (m as unknown as { FPDF_GetLastError?: () => number }).FPDF_GetLastError;
      const errCode = typeof getLastErr === "function" ? getLastErr() : 0;
      if (errCode === FPDF_ERR_PASSWORD) {
        throw new Error("PDF_PASSWORD_REQUIRED: This PDF is password-protected.");
      }
      throw new Error("Could not open PDF document. The file may be corrupted or password-protected.");
    }

    const perm = this.readDocModifyPermission(docPtr);
    const sigCount = m.FPDF_GetSignatureCount(docPtr);

    this.active = {
      docPtr,
      memPtr,
      fileName,
      password,
      originalBytes: copy,
      currentBytes: copy,
      dirty: false,
      canModify: perm.canModify,
      modificationRestrictionReason: perm.reason,
      hasDigitalSignature: sigCount > 0,
    };
    this.undoStack = [];
    this.undoStackBytes = 0;
    this.redoStack = [];
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.clearAllDocCaches();

    return this.inspectDocumentSummary();
  }

  closeDocument(): void {
    if (!this.active || !this.m) return;
    if (this.active.origDoc) {
      this.m.FPDF_CloseDocument(this.active.origDoc.docPtr);
      this.free(this.active.origDoc.memPtr);
      this.active.origDoc = undefined;
    }
    this.m.FPDF_CloseDocument(this.active.docPtr);
    this.free(this.active.memPtr);
    this.active = null;
    this.undoStack = [];
    this.undoStackBytes = 0;
    this.redoStack = [];
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.clearAllDocCaches();
  }

  inspectDocumentSummary(): DocumentInspection {
    const m = this.ensureInit();
    const { docPtr, fileName, currentBytes } = this.ensureDoc();
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const signatures = this.readSignatures(docPtr);

    const fontMap = new Map<
      string,
      { name: string; family: string; isEmbedded: boolean; isSubset: boolean; weight: number }
    >();
    const scannedPages: number[] = [];

    // Inspect first page eagerly for fast open; remaining pages inspect lazily on navigation
    const scanLimit = Math.min(pageCount, 1);
    for (let p = 0; p < scanLimit; p++) {
      const page = m.FPDF_LoadPage(docPtr, p);
      if (!page) continue;
      try {
        const count = m.FPDFPage_CountObjects(page);
        let textCount = 0;
        let imgCount = 0;
        for (let i = 0; i < count; i++) {
          const obj = m.FPDFPage_GetObject(page, i);
          const kind = m.FPDFPageObj_GetType(obj);
          if (kind === FPDF_PAGEOBJ_TEXT) {
            textCount++;
            const font = m.FPDFTextObj_GetFont(obj);
            if (font) {
              const name = this.getFontBaseName(font);
              if (name && !fontMap.has(name)) {
                const family = this.getFontFamilyName(font) || normalizeFontFamily(name);
                const isEmbedded = Boolean(m.FPDFFont_GetIsEmbedded(font));
                const weight = m.FPDFFont_GetWeight(font) || 400;
                const isSubset = /^[A-Z]{6}\+/.test(name) || isEmbedded;
                fontMap.set(name, { name, family, isEmbedded, isSubset, weight });
              }
            }
          } else if (kind === FPDF_PAGEOBJ_IMAGE) {
            imgCount++;
          }
        }
        if (textCount === 0 && imgCount > 0) {
          scannedPages.push(p);
        }
      } finally {
        m.FPDF_ClosePage(page);
      }
    }

    const doc = this.ensureDoc();
    return {
      fileName,
      byteLength: currentBytes.byteLength,
      pageCount,
      hasDigitalSignature: signatures.length > 0,
      signatures,
      canModify: doc.canModify,
      modificationRestrictionReason: doc.modificationRestrictionReason,
      embeddedFonts: Array.from(fontMap.values()),
      scannedPages,
    };
  }

  inspectPage(pageIndex: number): PageInspection {
    const cached = this.pageInspectionCache.get(pageIndex);
    if (cached) {
      // LRU refresh
      this.pageInspectionCache.delete(pageIndex);
      this.pageInspectionCache.set(pageIndex, cached);
      this.lastInspectMs = 0;
      return cached;
    }

    const t0 = nowMs();
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!page) {
      throw new Error(`Page index ${pageIndex} out of bounds.`);
    }
    const textPage = m.FPDFText_LoadPage(page);
    try {
      const widthPt = m.FPDF_GetPageWidthF(page);
      const heightPt = m.FPDF_GetPageHeightF(page);
      const rawRot = m.FPDFPage_GetRotation(page);
      const rotation = ((rawRot % 4) * 90) as 0 | 90 | 180 | 270;

      const charCount = m.FPDFText_CountChars(textPage);
      let cmapErrorCount = 0;
      const cmapScanLimit = Math.min(charCount, 2000);
      for (let i = 0; i < cmapScanLimit; i++) {
        if (m.FPDFText_HasUnicodeMapError(textPage, i) === 1) {
          cmapErrorCount++;
        }
      }

      const objCount = m.FPDFPage_CountObjects(page);
      const textObjects: EditableTextObject[] = [];
      const nonTextObjects: EditablePageObject[] = [];
      const spaceObjects: Array<{ objectIndex: number; bounds: PdfRect; baselineY: number }> = [];
      const fontMetaCache = new Map<
        number,
        { fontName: string; fontFamily: string; fontWeight: number; isEmbedded: boolean; isItalic: boolean; isSubset: boolean }
      >();
      let imageObjectCount = 0;
      let pathObjectCount = 0;

      for (let i = 0; i < objCount; i++) {
        const obj = m.FPDFPage_GetObject(page, i);
        const type = m.FPDFPageObj_GetType(obj);
        if (type === FPDF_PAGEOBJ_TEXT) {
          const text = this.getTextObjString(obj, textPage);
          if (!text.trim()) {
            if (text.length > 0) {
              const sBounds = this.getObjBounds(obj);
              const sMatrix = this.getObjMatrix(obj);
              spaceObjects.push({
                objectIndex: i,
                bounds: sBounds,
                baselineY: Number.isFinite(sMatrix.f) ? sMatrix.f : sBounds.bottom,
              });
            }
            continue;
          }
          const font = m.FPDFTextObj_GetFont(obj);
          let meta = font ? fontMetaCache.get(font) : undefined;
          if (!meta) {
            const fontName = font ? this.getFontBaseName(font) : "Unknown";
            const fontFamily = font
              ? this.getFontFamilyName(font) || normalizeFontFamily(fontName)
              : "Unknown";
            const fontWeight = font ? m.FPDFFont_GetWeight(font) || 400 : 400;
            const isEmbedded = font ? Boolean(m.FPDFFont_GetIsEmbedded(font)) : false;
            meta = {
              fontName,
              fontFamily,
              fontWeight,
              isEmbedded,
              isItalic: /italic|oblique/i.test(fontName),
              isSubset: /^[A-Z]{6}\+/.test(fontName),
            };
            if (font) fontMetaCache.set(font, meta);
          }
          const rawFontSize = this.getTextObjFontSize(obj);
          const bounds = this.getObjBounds(obj);
          const matrix = this.getObjMatrix(obj);
          const decomposed = decomposeTextMatrix(matrix);
          const fontSize = rawFontSize * Math.abs(decomposed.scaleY);
          const fillColor = this.getObjFillColor(obj);
          const renderMode = m.FPDFTextObj_GetTextRenderMode(obj);
          const isSyntheticItalic = Math.abs(decomposed.skewX) > 0.1;
          const isRtl = containsRtl(text);
          const hasUnicodeMapError = text.includes("\uFFFD");

          textObjects.push({
            id: `p${pageIndex}-o${i}`,
            objectIndex: i,
            pageIndex,
            text,
            fontName: meta.fontName,
            fontFamily: meta.fontFamily,
            fontSize,
            fontWeight: meta.fontWeight,
            isItalic: meta.isItalic,
            isEmbedded: meta.isEmbedded,
            isSubset: meta.isSubset,
            hasUnicodeMapError,
            isRtl,
            bounds,
            matrix,
            fillColor,
            renderMode,
            rotationDeg: decomposed.rotationDeg,
            horizontalScale: decomposed.horizontalScale,
            isSyntheticItalic,
          });
        } else if (type === FPDF_PAGEOBJ_IMAGE) {
          imageObjectCount++;
          nonTextObjects.push({
            id: `p${pageIndex}-img${i}`,
            objectIndex: i,
            pageIndex,
            kind: "image",
            bounds: this.getObjBounds(obj),
          });
        } else if (type === FPDF_PAGEOBJ_PATH) {
          pathObjectCount++;
          nonTextObjects.push({
            id: `p${pageIndex}-path${i}`,
            objectIndex: i,
            pageIndex,
            kind: "path",
            bounds: this.getObjBounds(obj),
          });
        } else if (type === FPDF_PAGEOBJ_FORM) {
          nonTextObjects.push({
            id: `p${pageIndex}-form${i}`,
            objectIndex: i,
            pageIndex,
            kind: "form",
            bounds: this.getObjBounds(obj),
          });
        }
      }

      const isScanned = textObjects.length === 0 && imageObjectCount > 0;
      const activeDoc = this.ensureDoc();
      for (const obj of textObjects) {
        const decision = evaluateObjectEditability({
          obj,
          allObjects: textObjects,
          pageCmapErrorCount: cmapErrorCount,
          canModify: activeDoc.canModify,
          modificationRestrictionReason: activeDoc.modificationRestrictionReason,
          hasDigitalSignature: activeDoc.hasDigitalSignature,
        });
        obj.editable = decision.editable;
        obj.disabledCode = decision.code;
        obj.disabledReason = decision.reason;
      }

      const { lines, paragraphs } = analyzePageLayout(pageIndex, textObjects, {
        nonTextObjects,
        spaceObjects,
        pageCmapErrorCount: cmapErrorCount,
        pageWidthPt: widthPt,
      });

      for (const line of lines) {
        const lineDecision = evaluateLineEditability({
          line,
          canModify: activeDoc.canModify,
          modificationRestrictionReason: activeDoc.modificationRestrictionReason,
          hasDigitalSignature: activeDoc.hasDigitalSignature,
        });
        line.editable = lineDecision.editable;
        line.disabledCode = lineDecision.code;
        line.disabledReason = lineDecision.reason;
      }

      for (const para of paragraphs) {
        const paraDecision = evaluateParagraphEditability({
          paragraph: para,
          lines,
          canModify: activeDoc.canModify,
          modificationRestrictionReason: activeDoc.modificationRestrictionReason,
          hasDigitalSignature: activeDoc.hasDigitalSignature,
        });
        para.editable = paraDecision.editable;
        para.disabledCode = paraDecision.code;
        para.disabledReason = paraDecision.reason;
      }

      const inspection: PageInspection = {
        pageIndex,
        widthPt,
        heightPt,
        rotation,
        textObjectCount: textObjects.length,
        imageObjectCount,
        pathObjectCount,
        isScanned,
        hasCMapErrors: cmapErrorCount > 0,
        cmapErrorCount,
        textObjects,
        lines,
        paragraphs,
        nonTextObjects,
      };
      if (this.pageInspectionCache.size >= MAX_CACHED_INSPECTIONS) {
        const oldest = this.pageInspectionCache.keys().next().value;
        if (oldest !== undefined) this.pageInspectionCache.delete(oldest);
      }
      this.pageInspectionCache.set(pageIndex, inspection);
      this.lastInspectMs = nowMs() - t0;
      return inspection;
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDF_ClosePage(page);
    }
  }

  renderPage(pageIndex: number, scale = 1.5, opts?: { captureBaseline?: boolean }): RenderedPageBitmap {
    const cacheKey = `${pageIndex}@${scale.toFixed(2)}`;
    const cached = this.renderCache.get(cacheKey);
    if (cached && !opts?.captureBaseline) {
      // True LRU refresh
      this.renderCache.delete(cacheKey);
      this.renderCache.set(cacheKey, cached);
      this.lastRenderMs = 0;
      return cached;
    }

    const t0 = nowMs();
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!page) {
      throw new Error(`Cannot render page ${pageIndex}.`);
    }

    try {
      const wPt = m.FPDF_GetPageWidthF(page);
      const hPt = m.FPDF_GetPageHeightF(page);
      const effScale = this.computeEffectiveScale(wPt, hPt, scale);
      const width = Math.max(1, Math.round(wPt * effScale));
      const height = Math.max(1, Math.round(hPt * effScale));
      const bmp = m.FPDFBitmap_CreateEx(width, height, FPDFBitmap_BGRA, 0, 0);
      try {
        m.FPDFBitmap_FillRect(bmp, 0, 0, width, height, 0xffffffff);
        m.FPDF_RenderPageBitmap(bmp, page, 0, 0, width, height, 0, FPDF_RENDER_FLAGS_CRISP_RGBA);
        const bufPtr = m.FPDFBitmap_GetBuffer(bmp);
        const stride = m.FPDFBitmap_GetStride(bmp);
        const rowBytes = width * 4;
        const heap = this.heap;
        let rgba: Uint8ClampedArray;
        if (stride === rowBytes) {
          // Single native memcpy — ~30x faster than JS per-pixel loop!
          rgba = new Uint8ClampedArray(heap.subarray(bufPtr, bufPtr + rowBytes * height));
        } else {
          rgba = new Uint8ClampedArray(rowBytes * height);
          for (let y = 0; y < height; y++) {
            const srcStart = bufPtr + y * stride;
            rgba.set(heap.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
          }
        }
        const bitmap: RenderedPageBitmap = { pageIndex, width, height, scale: effScale, rgba };

        while (
          this.renderCache.size > 0 &&
          (this.renderCache.size >= MAX_CACHED_RENDERS ||
            this.renderCacheBytes + bitmap.rgba.byteLength > MAX_RENDER_CACHE_BYTES)
        ) {
          const oldest = this.renderCache.keys().next().value;
          if (oldest === undefined) break;
          const evicted = this.renderCache.get(oldest);
          if (evicted) this.renderCacheBytes -= evicted.rgba.byteLength;
          this.renderCache.delete(oldest);
        }
        this.renderCache.set(cacheKey, bitmap);
        this.renderCacheBytes += bitmap.rgba.byteLength;

        if (opts?.captureBaseline && !this.baselineRenderByPage.has(cacheKey)) {
          this.baselineRenderByPage.set(cacheKey, {
            ...bitmap,
            rgba: new Uint8ClampedArray(bitmap.rgba),
          });
        }
        this.lastRenderMs = nowMs() - t0;
        return bitmap;
      } finally {
        m.FPDFBitmap_Destroy(bmp);
      }
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /**
   * Renders a page bitmap directly without mutating or evicting renderCache entries.
   * Used by Phase 1 post-edit render verification so verification stays fast and isolated.
   */
  private renderPageBitmapRaw(pageIndex: number, scale = 1.5): RenderedPageBitmap {
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!page) {
      throw new Error(`Cannot render page ${pageIndex}.`);
    }
    try {
      const wPt = m.FPDF_GetPageWidthF(page);
      const hPt = m.FPDF_GetPageHeightF(page);
      const effScale = this.computeEffectiveScale(wPt, hPt, scale);
      const width = Math.max(1, Math.round(wPt * effScale));
      const height = Math.max(1, Math.round(hPt * effScale));
      const bmp = m.FPDFBitmap_CreateEx(width, height, FPDFBitmap_BGRA, 0, 0);
      try {
        m.FPDFBitmap_FillRect(bmp, 0, 0, width, height, 0xffffffff);
        m.FPDF_RenderPageBitmap(bmp, page, 0, 0, width, height, 0, FPDF_RENDER_FLAGS_CRISP_RGBA);
        const bufPtr = m.FPDFBitmap_GetBuffer(bmp);
        const stride = m.FPDFBitmap_GetStride(bmp);
        const rowBytes = width * 4;
        const heap = this.heap;
        let rgba: Uint8ClampedArray;
        if (stride === rowBytes) {
          rgba = new Uint8ClampedArray(heap.subarray(bufPtr, bufPtr + rowBytes * height));
        } else {
          rgba = new Uint8ClampedArray(rowBytes * height);
          for (let y = 0; y < height; y++) {
            const srcStart = bufPtr + y * stride;
            rgba.set(heap.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
          }
        }
        return { pageIndex, width, height, scale: effScale, rgba };
      } finally {
        m.FPDFBitmap_Destroy(bmp);
      }
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /**
   * Dedicated low-res thumbnail renderer with its own LRU cache so rail scrolling
   * never evicts crisp high-DPI main canvas renders from renderCache.
   */
  renderThumbnail(pageIndex: number, scale = 0.22): RenderedPageBitmap {
    const cacheKey = `${pageIndex}@${scale.toFixed(2)}`;
    const cached = this.thumbnailCache.get(cacheKey);
    if (cached) {
      this.thumbnailCache.delete(cacheKey);
      this.thumbnailCache.set(cacheKey, cached);
      return cached;
    }

    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!page) {
      throw new Error(`Cannot render thumbnail for page ${pageIndex}.`);
    }
    try {
      const wPt = m.FPDF_GetPageWidthF(page);
      const hPt = m.FPDF_GetPageHeightF(page);
      const width = Math.max(1, Math.round(wPt * scale));
      const height = Math.max(1, Math.round(hPt * scale));
      const bmp = m.FPDFBitmap_CreateEx(width, height, FPDFBitmap_BGRA, 0, 0);
      try {
        m.FPDFBitmap_FillRect(bmp, 0, 0, width, height, 0xffffffff);
        m.FPDF_RenderPageBitmap(bmp, page, 0, 0, width, height, 0, FPDF_RENDER_FLAGS_CRISP_RGBA);
        const bufPtr = m.FPDFBitmap_GetBuffer(bmp);
        const stride = m.FPDFBitmap_GetStride(bmp);
        const rowBytes = width * 4;
        const heap = this.heap;
        let rgba: Uint8ClampedArray;
        if (stride === rowBytes) {
          rgba = new Uint8ClampedArray(heap.subarray(bufPtr, bufPtr + rowBytes * height));
        } else {
          rgba = new Uint8ClampedArray(rowBytes * height);
          for (let y = 0; y < height; y++) {
            const srcStart = bufPtr + y * stride;
            rgba.set(heap.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
          }
        }
        const bitmap: RenderedPageBitmap = { pageIndex, width, height, scale, rgba };
        if (this.thumbnailCache.size >= MAX_CACHED_THUMBNAILS) {
          const oldest = this.thumbnailCache.keys().next().value;
          if (oldest !== undefined) this.thumbnailCache.delete(oldest);
        }
        this.thumbnailCache.set(cacheKey, bitmap);
        return bitmap;
      } finally {
        m.FPDFBitmap_Destroy(bmp);
      }
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  private loadFontIntoDoc(docPtr: number, fontKey: string, fontBytes: Uint8Array): number {
    const existing = this.loadedFontCache.get(fontKey);
    if (existing) return existing;
    const m = this.ensureInit();
    const fPtr = this.allocBytes(fontBytes);
    try {
      const handle = m.FPDFText_LoadFont(docPtr, fPtr, fontBytes.byteLength, FPDF_FONT_TRUETYPE, true);
      if (!handle) {
        throw new Error(`PDFium failed to load TrueType font "${fontKey}".`);
      }
      this.loadedFontCache.set(fontKey, handle);
      return handle;
    } finally {
      this.free(fPtr);
    }
  }

  private async resolveObjectFont(
    obj: number,
    newText: string,
    opts?: string | FontResolveOpts,
  ): Promise<{
    fontName: string;
    fontFamily: string;
    rawFontSize: number;
    fontSize: number;
    matrixScale: number;
    embeddedBytes: Uint8Array | null;
    isRtl: boolean;
    resolved: Awaited<ReturnType<HonestFontResolver["resolve"]>>;
  }> {
    const optsObj: FontResolveOpts =
      typeof opts === "string" ? { preferredUserFontName: opts } : opts ?? {};
    const m = this.ensureInit();
    const rawFontSize = this.getTextObjFontSize(obj);
    const matrix = this.getObjMatrix(obj);
    const matrixScale = Math.abs(decomposeTextMatrix(matrix).scaleY) || 1;
    const fontSize = rawFontSize * matrixScale;
    const fontHandle = m.FPDFTextObj_GetFont(obj);
    const fontName = fontHandle ? this.getFontBaseName(fontHandle) : "Unknown";
    const fontFamily = fontHandle
      ? this.getFontFamilyName(fontHandle) || normalizeFontFamily(fontName)
      : "Unknown";
    const weight = fontHandle ? m.FPDFFont_GetWeight(fontHandle) || 400 : 400;
    const isEmbedded = fontHandle ? Boolean(m.FPDFFont_GetIsEmbedded(fontHandle)) : false;
    let embeddedBytes: Uint8Array | null = null;
    if (isEmbedded && fontHandle) {
      if (this.embeddedFontBytesCache.has(fontName)) {
        embeddedBytes = this.embeddedFontBytesCache.get(fontName) ?? null;
      } else {
        embeddedBytes = this.getEmbeddedFontBytes(fontHandle);
        this.embeddedFontBytesCache.set(fontName, embeddedBytes);
      }
    }
    const isRtl = containsRtl(newText);
    const preferUrdu = containsUrdu(newText);

    // Probe PDFium glyph paths + widths against the font's .notdef sentinel whenever
    // the embedded font stream is missing a raw TTF cmap (standard for PDF CID subsets!)
    const pdfiumGlyphMissing: string[] = [];
    if (isEmbedded && fontHandle) {
      const wPtr = this.scratchPtr;
      const notdefGp = m.FPDFFont_GetGlyphPath(fontHandle, 0xffff, rawFontSize);
      const notdefSegs = notdefGp ? m.FPDFGlyphPath_CountGlyphSegments(notdefGp) : -1;
      m.FPDFFont_GetGlyphWidth(fontHandle, 0xffff, rawFontSize, wPtr);
      const notdefWidth = new Float32Array(this.heap.buffer, wPtr, 1)[0] ?? 0;

      for (const ch of Array.from(new Set(Array.from(newText)))) {
        if (/\s/.test(ch)) continue;
        const cp = ch.codePointAt(0)!;
        const ok = m.FPDFFont_GetGlyphWidth(fontHandle, cp, rawFontSize, wPtr);
        const w = new Float32Array(this.heap.buffer, wPtr, 1)[0] ?? 0;
        const gp = m.FPDFFont_GetGlyphPath(fontHandle, cp, rawFontSize);
        const segs = gp ? m.FPDFGlyphPath_CountGlyphSegments(gp) : -1;
        const matchesNotdef =
          notdefSegs >= 0 && segs === notdefSegs && Math.abs(w - notdefWidth) < 0.01;
        if (!ok || w <= 0 || segs <= 0 || matchesNotdef) {
          pdfiumGlyphMissing.push(ch);
        }
      }
    }

    const resolved = await this.fontResolver.resolve({
      originalFontName: fontName,
      originalFamily: fontFamily,
      weight,
      isItalic: /italic|oblique/i.test(fontName),
      isEmbedded,
      isSubset: /^[A-Z]{6}\+/.test(fontName) || (isEmbedded && (embeddedBytes?.byteLength ?? 0) < 60_000),
      embeddedFontBytes: embeddedBytes,
      pdfiumGlyphMissing,
      newText,
      isRtl,
      preferUrdu,
      preferredUserFontName: optsObj.preferredUserFontName,
      preferredFallbackKey: optsObj.preferredFallbackKey,
      forceBold: optsObj.bold,
      forceItalic: optsObj.italic,
    });

    return { fontName, fontFamily, rawFontSize, fontSize, matrixScale, embeddedBytes, isRtl, resolved };
  }

  /**
   * Read-only live font coverage preview for InlineTextEditor.
   * Does not mutate the document or push undo snapshots.
   */
  async previewFontMatch(
    pageIndex: number,
    objectId: string,
    draftText: string,
    opts?: string | FontResolveOpts,
  ): Promise<FontMatchReport> {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    const parsedIdx = Number(objectId.split("-o")[1]);
    if (!Number.isInteger(parsedIdx) || parsedIdx < 0) {
      throw new Error(`Invalid text objectId "${objectId}".`);
    }
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const obj = m.FPDFPage_GetObject(page, parsedIdx);
      if (!obj || m.FPDFPageObj_GetType(obj) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Text object ${objectId} not found on page ${pageIndex}.`);
      }
      const { resolved } = await this.resolveObjectFont(obj, draftText, opts);
      return resolved.report;
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /**
   * True in-place text editing with Phase 1 Never-Break-a-File safety gates:
   *  1. Pre-edit document permission, signature, CMap, script, and fragmentation checks
   *  2. Pre-edit HarfBuzz + cmap glyph coverage check on the chosen font (zero .notdef)
   *  3. Post-edit render + layout + overlap + margin + outside-ROI verification
   *  4. Automatic byte-exact rollback and clear EditRefusedError explanation on any failure
   */
  async editText(
    pageIndex: number,
    objectId: string,
    newText: string,
    options?: EditTextOptions,
  ): Promise<EditTextResult> {
    const editT0 = nowMs();
    const m = this.ensureInit();
    const doc = this.ensureDoc();

    // --- Phase 1 Pre-Edit Safety Gates (before mutating or pushing undo state!) ---
    if (!doc.canModify) {
      throw new EditRefusedError(
        "DOCUMENT_READ_ONLY",
        doc.modificationRestrictionReason ||
          "This PDF restricts content modification (modify=none). Editing is disabled.",
      );
    }
    if (doc.hasDigitalSignature && !options?.allowSignedEdit) {
      throw new EditRefusedError(
        "DIGITALLY_SIGNED",
        "This PDF contains a cryptographic digital signature. Editing text invalidates the signature; confirm editing a copy first.",
      );
    }
    const newTextScript = checkScriptSupport(newText);
    if (!newTextScript.supported) {
      throw new EditRefusedError(
        "UNSUPPORTED_SCRIPT",
        newTextScript.reason || "This script is not yet supported for safe editing.",
      );
    }

    const parsedIdx = Number(objectId.split("-o")[1]);
    if (!Number.isInteger(parsedIdx) || parsedIdx < 0) {
      throw new Error(`Invalid text objectId "${objectId}".`);
    }

    const beforePageInfo = this.inspectPage(pageIndex);
    const beforeTargetObj = beforePageInfo.textObjects.find((o) => o.id === objectId);
    if (beforeTargetObj) {
      const decision = evaluateObjectEditability({
        obj: beforeTargetObj,
        allObjects: beforePageInfo.textObjects,
        pageCmapErrorCount: beforePageInfo.cmapErrorCount,
        canModify: doc.canModify,
        modificationRestrictionReason: doc.modificationRestrictionReason,
        hasDigitalSignature: doc.hasDigitalSignature,
        allowSignedEdit: options?.allowSignedEdit,
      });
      if (!decision.editable) {
        throw new EditRefusedError(
          decision.code ?? "UNSUPPORTED_SCRIPT",
          decision.reason ?? "This text object cannot be edited safely yet.",
        );
      }
    }

    // Capture baseline bitmap before first mutation on this page for Before/After Diff!
    const diffScale = options?.baselineScale ?? 1.5;
    if (!this.baselineRenderByPage.has(`${pageIndex}@${diffScale.toFixed(2)}`)) {
      this.renderPage(pageIndex, diffScale, { captureBaseline: true });
    }

    // Snapshot exact pre-edit state for atomic rollback if post-edit verification fails
    const preEditBytes = new Uint8Array(this.getMaterializedBytes());
    const preEditUndoLen = this.undoStack.length;
    const preEditUndoBytes = this.undoStackBytes;
    const preEditRedoStack = [...this.redoStack];
    const preEditRois = [...(this.editedRectsByPage.get(pageIndex) ?? [])];
    const verifyScale = Math.min(diffScale, 1.5);
    const beforeVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);

    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    const textPage = m.FPDFText_LoadPage(page);

    let previousText = "";
    let oldBounds: PdfRect = { left: 0, bottom: 0, right: 0, top: 0 };
    let updatedBounds: PdfRect = { left: 0, bottom: 0, right: 0, top: 0 };
    let effectiveFontSize = 12;
    let effectiveColor: PdfColor = { r: 17, g: 17, b: 19, a: 255 };
    let shapedWithHarfBuzz = false;
    let styleOrMatrixChanged = false;
    let fontReport!: FontMatchReport;

    try {
      const obj = m.FPDFPage_GetObject(page, parsedIdx);
      if (!obj || m.FPDFPageObj_GetType(obj) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Text object ${objectId} not found on page ${pageIndex}.`);
      }

      previousText = this.getTextObjString(obj, textPage);
      oldBounds = this.getObjBounds(obj);
      const oldMatrix = this.getObjMatrix(obj);
      const origDecomp = decomposeTextMatrix(oldMatrix);
      const fillColor = this.getObjFillColor(obj);
      const renderMode = m.FPDFTextObj_GetTextRenderMode(obj);

      const { fontSize, matrixScale, embeddedBytes, isRtl, resolved } = await this.resolveObjectFont(
        obj,
        newText,
        {
          preferredUserFontName: options?.preferredUserFontName,
          preferredFallbackKey: options?.preferredFallbackKey,
          bold: options?.bold,
          italic: options?.italic,
        },
      );
      fontReport = resolved.report;

      // --- Phase 1 Pre-Edit HarfBuzz Shaping & Glyph Coverage Verification ---
      if (resolved.replacementFontBytes) {
        const cov = verifyShapedGlyphCoverage(newText, resolved.replacementFontBytes);
        if (!cov.ok) {
          throw new EditRefusedError(
            "MISSING_GLYPHS",
            `Chosen font "${resolved.report.resolvedFontName}" is missing glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Edit was refused so no missing-glyph boxes appear.`,
            { missingChars: cov.missingChars },
          );
        }
      } else if (resolved.report.tier === 1) {
        if (embeddedBytes && extractSupportedCodePoints(embeddedBytes) !== null) {
          const cov = verifyShapedGlyphCoverage(newText, embeddedBytes);
          if (!cov.ok) {
            throw new EditRefusedError(
              "MISSING_GLYPHS",
              `Embedded font "${resolved.report.originalFontName}" is missing shaped glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Edit was refused.`,
              { missingChars: cov.missingChars },
            );
          }
        }
      } else {
        throw new EditRefusedError(
          "MISSING_GLYPHS",
          `No verified font binary is available for "${resolved.report.resolvedFontName}". Upload a .ttf/.otf font that covers your characters.`,
          { missingChars: resolved.report.missingChars },
        );
      }

      effectiveFontSize = options?.fontSize ?? fontSize;
      effectiveColor = options?.fillColor ?? fillColor;

      const resolvedName = resolved.report.resolvedFontName || "";
      const resolvedFontIsBold = /bold|black|heavy/i.test(resolvedName);
      const resolvedFontIsItalic = /italic|oblique/i.test(resolvedName);

      const targetHorizScale = options?.horizontalScale ?? origDecomp.horizontalScale;
      const targetRotDeg = options?.rotationDeg ?? origDecomp.rotationDeg;
      const targetSkewX =
        options?.italic === true
          ? resolvedFontIsItalic
            ? 0
            : 0.2126
          : options?.italic === false
            ? 0
            : origDecomp.skewX;

      const matrixChanged =
        (options?.fontSize !== undefined && fontSize > 0 && Math.abs(effectiveFontSize - fontSize) > 0.2) ||
        (options?.horizontalScale !== undefined && Math.abs(targetHorizScale - origDecomp.horizontalScale) > 0.005) ||
        (options?.rotationDeg !== undefined && Math.abs(targetRotDeg - origDecomp.rotationDeg) > 0.05) ||
        (options?.italic !== undefined && Math.abs(targetSkewX - origDecomp.skewX) > 0.005);
      styleOrMatrixChanged =
        matrixChanged ||
        Boolean(options?.fillColor) ||
        options?.bold !== undefined ||
        options?.renderMode !== undefined ||
        Boolean(options?.preferredUserFontName) ||
        Boolean(options?.preferredFallbackKey);

      const applyTextStyle = (targetObj: number) => {
        if (options?.fillColor) {
          m.FPDFPageObj_SetFillColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
        }
        const explicitMode = options?.renderMode;
        const needSyntheticBold = options?.bold === true && !resolvedFontIsBold;
        if (explicitMode === 1) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 1);
          m.FPDFPageObj_SetStrokeColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
          m.FPDFPageObj_SetStrokeWidth(targetObj, Math.max(0.4, effectiveFontSize * 0.045));
        } else if (explicitMode === 2 || needSyntheticBold) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 2);
          m.FPDFPageObj_SetStrokeColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
          m.FPDFPageObj_SetStrokeWidth(targetObj, Math.max(0.25, effectiveFontSize * 0.032));
        } else if (explicitMode === 0 || options?.bold === false) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 0);
        }
      };

      // Shape Urdu/Arabic via BiDi + HarfBuzz WASM when RTL text is entered
      let textForPdfium = newText;
      if (isRtl) {
        const shapeResult = shapeRtlText(newText, resolved.replacementFontBytes ?? embeddedBytes ?? undefined);
        textForPdfium = shapeResult.visualJoinedText;
        shapedWithHarfBuzz = shapeResult.harfBuzzGlyphs.length > 0;
      }

      this.pushUndoSnapshot();

      updatedBounds = oldBounds;
      if (resolved.report.tier === 1 && !resolved.replacementFontBytes && !isRtl) {
        // Tier 1: True in-place edit using the exact embedded PDF font!
        const u16Ptr = this.allocUtf16Le(textForPdfium);
        try {
          const ok = m.FPDFText_SetText(obj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on Tier 1 embedded font.");
        } finally {
          this.free(u16Ptr);
        }
        applyTextStyle(obj);
        if (matrixChanged) {
          const targetScaleY =
            options?.fontSize !== undefined && fontSize > 0
              ? origDecomp.scaleY * (effectiveFontSize / fontSize)
              : origDecomp.scaleY;
          this.setObjMatrix(
            obj,
            composeTextMatrix({
              scaleY: targetScaleY,
              horizontalScale: targetHorizScale,
              skewX: targetSkewX,
              rotationDeg: targetRotDeg,
              e: oldMatrix.e,
              f: oldMatrix.f,
            }),
          );
        }
        updatedBounds = this.getObjBounds(obj);
      } else if (resolved.replacementFontBytes) {
        // Tier 2-5 or RTL shaped edit: load full CID TrueType font & preserve exact matrix/size/color
        const fontKey = `${resolved.report.resolvedFontName}:${resolved.replacementFontBytes.byteLength}`;
        const loadedFont = this.loadFontIntoDoc(doc.docPtr, fontKey, resolved.replacementFontBytes);
        const newObj = m.FPDFPageObj_CreateTextObj(
          doc.docPtr,
          loadedFont,
          matrixScale > 0 ? effectiveFontSize / matrixScale : effectiveFontSize,
        );
        if (!newObj) throw new Error("FPDFPageObj_CreateTextObj failed.");

        const u16Ptr = this.allocUtf16Le(textForPdfium);
        try {
          const ok = m.FPDFText_SetText(newObj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on replacement TrueType font.");
        } finally {
          this.free(u16Ptr);
        }

        m.FPDFPageObj_SetFillColor(newObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
        if (renderMode >= 0) {
          m.FPDFTextObj_SetTextRenderMode(newObj, renderMode);
        }
        applyTextStyle(newObj);

        // Preserve/apply exact composed matrix, right-aligning RTL edits to the original right edge!
        this.setObjMatrix(
          newObj,
          composeTextMatrix({
            scaleY: origDecomp.scaleY,
            horizontalScale: targetHorizScale,
            skewX: targetSkewX,
            rotationDeg: targetRotDeg,
            e: oldMatrix.e,
            f: oldMatrix.f,
          }),
        );
        if (isRtl) {
          const newB = this.getObjBounds(newObj);
          const dx = oldBounds.right - newB.right;
          if (Math.abs(dx) > 0.5) {
            m.FPDFPageObj_Transform(newObj, 1, 0, 0, 1, dx, 0);
          }
        }

        m.FPDFPage_RemoveObject(page, obj);
        m.FPDFPageObj_Destroy(obj);
        m.FPDFPage_InsertObjectAtIndex(page, newObj, parsedIdx);
        updatedBounds = this.getObjBounds(newObj);
      } else {
        throw new EditRefusedError(
          "MISSING_GLYPHS",
          "No verified font binary available to apply this edit safely.",
        );
      }

      m.FPDFPage_GenerateContent(page);

      // Record edited ROI union for Before/After pixel diff checks
      const roiUnion: PdfRect = {
        left: Math.min(oldBounds.left, updatedBounds.left),
        bottom: Math.min(oldBounds.bottom, updatedBounds.bottom),
        right: Math.max(oldBounds.right, updatedBounds.right),
        top: Math.max(oldBounds.top, updatedBounds.top),
      };
      const existingRois = this.editedRectsByPage.get(pageIndex) ?? [];
      existingRois.push(roiUnion);
      this.editedRectsByPage.set(pageIndex, existingRois);

      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDF_ClosePage(page);
    }

    // --- Phase 1 Post-Edit Render, Overlap, Margin & Readback Verification + Rollback ---
    const afterPageInfo = this.inspectPage(pageIndex);
    const afterVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);
    const verification = verifyPostEditRenderAndLayout({
      beforeBmp: beforeVerifyBmp,
      afterBmp: afterVerifyBmp,
      pageWidthPt: beforePageInfo.widthPt,
      pageHeightPt: beforePageInfo.heightPt,
      previousText,
      newText,
      styleOrMatrixChanged,
      targetObjId: objectId,
      oldBounds,
      updatedBounds,
      beforeObjects: beforePageInfo.textObjects,
      afterObjects: afterPageInfo.textObjects,
    });

    if (!verification.ok) {
      // Atomic rollback to byte-exact pre-edit document + restore undo/redo/ROI state!
      this.reloadActiveFromBytes(preEditBytes);
      this.undoStack.length = preEditUndoLen;
      this.undoStackBytes = preEditUndoBytes;
      this.redoStack = preEditRedoStack;
      if (preEditRois.length === 0) {
        this.editedRectsByPage.delete(pageIndex);
      } else {
        this.editedRectsByPage.set(pageIndex, preEditRois);
      }
      throw new EditRefusedError(
        verification.code ?? "RENDER_VERIFICATION_FAILED",
        verification.reason ?? "Post-edit verification failed; changes were rolled back.",
        { rolledBack: true },
      );
    }

    this.lastEditMs = nowMs() - editT0;

    return {
      objectId,
      pageIndex,
      previousText,
      newText,
      fontReport,
      updatedBounds,
      shapedWithHarfBuzz,
      fontSize: effectiveFontSize,
      fillColor: effectiveColor,
    };
  }

  /**
   * Read-only live font coverage preview for a whole line.
   */
  async previewLineFontMatch(
    pageIndex: number,
    lineId: string,
    draftText: string,
    opts?: string | FontResolveOpts,
  ): Promise<FontMatchReport> {
    const pageInfo = this.inspectPage(pageIndex);
    const line = pageInfo.lines.find((l) => l.id === lineId);
    if (!line || line.objectIds.length === 0) {
      throw new Error(`Line "${lineId}" not found on page ${pageIndex}.`);
    }
    return this.previewFontMatch(pageIndex, line.objectIds[0]!, draftText, opts);
  }

  /**
   * Measures text width in PDF points using real HarfBuzz OpenType glyph advances.
   */
  private measureTextWidthPt(text: string, fontBytes: Uint8Array, fontSizePt: number): number {
    if (!text) return 0;
    const hb = shapeWithHarfBuzz(text, fontBytes);
    return (hb.totalAdvanceUnits / (hb.unitsPerEm || 1000)) * fontSizePt;
  }

  /**
   * Wraps paragraph text into lines fitting `maxWidthPt` using exact HarfBuzz advances.
   */
  private wrapTextWithHarfBuzz(
    text: string,
    fontBytes: Uint8Array,
    fontSizePt: number,
    maxWidthPt: number,
  ): string[] {
    const safeMax = Math.max(fontSizePt * 4, maxWidthPt);
    const hardParas = text.replace(/\r\n/g, "\n").split("\n");
    const wrapped: string[] = [];

    for (const para of hardParas) {
      const words = para.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        wrapped.push("");
        continue;
      }
      let current = words[0]!;
      for (let i = 1; i < words.length; i++) {
        const candidate = `${current} ${words[i]!}`;
        if (this.measureTextWidthPt(candidate, fontBytes, fontSizePt) <= safeMax) {
          current = candidate;
        } else {
          wrapped.push(current);
          current = words[i]!;
        }
      }
      wrapped.push(current);
    }
    return wrapped.filter((l, idx, arr) => l.length > 0 || arr.length === 1);
  }

  /**
   * Phase 2 Whole-Line Editing:
   * Removes EVERY original PDF text object belonging to `lineId` (including kerning splits and
   * multi-span runs), replaces them with a cleanly positioned single line object, and runs
   * full Phase 1 pre-edit HarfBuzz glyph checks + post-edit render verification + atomic rollback.
   */
  async editLine(
    pageIndex: number,
    lineId: string,
    newText: string,
    options?: EditTextOptions,
  ): Promise<EditLineResult> {
    const editT0 = nowMs();
    const m = this.ensureInit();
    const doc = this.ensureDoc();

    if (!doc.canModify) {
      throw new EditRefusedError(
        "DOCUMENT_READ_ONLY",
        doc.modificationRestrictionReason ||
          "This PDF restricts content modification (modify=none). Editing is disabled.",
      );
    }
    if (doc.hasDigitalSignature && !options?.allowSignedEdit) {
      throw new EditRefusedError(
        "DIGITALLY_SIGNED",
        "This PDF contains a cryptographic digital signature. Editing text invalidates the signature; confirm editing a copy first.",
      );
    }
    const newTextScript = checkScriptSupport(newText);
    if (!newTextScript.supported) {
      throw new EditRefusedError(
        "UNSUPPORTED_SCRIPT",
        newTextScript.reason || "This script is not yet supported for safe editing.",
      );
    }

    const beforePageInfo = this.inspectPage(pageIndex);
    const line = beforePageInfo.lines.find((l) => l.id === lineId);
    if (!line || line.objectIds.length === 0) {
      throw new Error(`Line "${lineId}" not found on page ${pageIndex}.`);
    }

    const lineDecision = evaluateLineEditability({
      line,
      canModify: doc.canModify,
      modificationRestrictionReason: doc.modificationRestrictionReason,
      hasDigitalSignature: doc.hasDigitalSignature,
      allowSignedEdit: options?.allowSignedEdit,
    });
    if (!lineDecision.editable) {
      throw new EditRefusedError(
        lineDecision.code ?? "UNSUPPORTED_SCRIPT",
        lineDecision.reason ?? "This line cannot be edited safely yet.",
      );
    }

    // Single-object line fast path -> reuse editText directly (preserves exact Tier 1 embedded edits!)
    if (line.objectIds.length === 1) {
      const single = await this.editText(pageIndex, line.objectIds[0]!, newText, options);
      return {
        lineId,
        pageIndex,
        previousText: line.text,
        newText,
        removedObjectCount: 1,
        createdObjectId: single.objectId,
        fontReport: single.fontReport,
        updatedBounds: single.updatedBounds,
        fontSize: single.fontSize ?? line.fontSize,
        fillColor: single.fillColor ?? line.fillColor ?? { r: 17, g: 17, b: 19, a: 255 },
      };
    }

    // Multi-object line: remove ALL original objects in descending index order and write one clean object
    const memberObjs = line.objectIds
      .map((id) => beforePageInfo.textObjects.find((o) => o.id === id))
      .filter((o): o is EditableTextObject => Boolean(o));
    const primaryObjMeta =
      [...memberObjs].sort((a, b) => b.text.trim().length - a.text.trim().length)[0] ?? memberObjs[0]!;

    const diffScale = options?.baselineScale ?? 1.5;
    if (!this.baselineRenderByPage.has(`${pageIndex}@${diffScale.toFixed(2)}`)) {
      this.renderPage(pageIndex, diffScale, { captureBaseline: true });
    }

    const preEditBytes = new Uint8Array(this.getMaterializedBytes());
    const preEditUndoLen = this.undoStack.length;
    const preEditUndoBytes = this.undoStackBytes;
    const preEditRedoStack = [...this.redoStack];
    const preEditRois = [...(this.editedRectsByPage.get(pageIndex) ?? [])];
    const verifyScale = Math.min(diffScale, 1.5);
    const beforeVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);

    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);

    let updatedBounds: PdfRect = line.bounds;
    let createdObjectId = "";
    let effectiveFontSize = options?.fontSize ?? line.fontSize;
    let effectiveColor: PdfColor = options?.fillColor ?? primaryObjMeta.fillColor;
    let fontReport!: FontMatchReport;
    const styleOrMatrixChanged = Boolean(
      options?.fontSize !== undefined ||
        options?.fillColor ||
        options?.bold !== undefined ||
        options?.italic !== undefined ||
        options?.renderMode !== undefined ||
        options?.rotationDeg !== undefined ||
        options?.horizontalScale !== undefined ||
        options?.preferredUserFontName ||
        options?.preferredFallbackKey,
    );

    try {
      const primaryHandle = m.FPDFPage_GetObject(page, primaryObjMeta.objectIndex);
      if (!primaryHandle || m.FPDFPageObj_GetType(primaryHandle) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Primary object ${primaryObjMeta.id} missing on page ${pageIndex}.`);
      }

      const oldMatrix = this.getObjMatrix(primaryHandle);
      const origDecomp = decomposeTextMatrix(oldMatrix);
      const renderMode = m.FPDFTextObj_GetTextRenderMode(primaryHandle);

      const { fontSize, matrixScale, embeddedBytes, resolved } = await this.resolveObjectFont(
        primaryHandle,
        newText,
        {
          preferredUserFontName: options?.preferredUserFontName,
          preferredFallbackKey: options?.preferredFallbackKey,
          bold: options?.bold,
          italic: options?.italic,
        },
      );
      fontReport = resolved.report;
      effectiveFontSize = options?.fontSize ?? fontSize;

      // Pre-edit HarfBuzz glyph verification
      if (resolved.replacementFontBytes) {
        const cov = verifyShapedGlyphCoverage(newText, resolved.replacementFontBytes);
        if (!cov.ok) {
          throw new EditRefusedError(
            "MISSING_GLYPHS",
            `Chosen font "${resolved.report.resolvedFontName}" is missing glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Edit refused.`,
            { missingChars: cov.missingChars },
          );
        }
      } else if (resolved.report.tier === 1) {
        if (embeddedBytes && extractSupportedCodePoints(embeddedBytes) !== null) {
          const cov = verifyShapedGlyphCoverage(newText, embeddedBytes);
          if (!cov.ok) {
            throw new EditRefusedError(
              "MISSING_GLYPHS",
              `Embedded font "${resolved.report.originalFontName}" is missing glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Edit refused.`,
              { missingChars: cov.missingChars },
            );
          }
        }
      } else {
        throw new EditRefusedError(
          "MISSING_GLYPHS",
          `No verified font binary available for "${resolved.report.resolvedFontName}".`,
          { missingChars: resolved.report.missingChars },
        );
      }

      const resolvedName = resolved.report.resolvedFontName || "";
      const resolvedFontIsBold = /bold|black|heavy/i.test(resolvedName);
      const resolvedFontIsItalic = /italic|oblique/i.test(resolvedName);
      const targetHorizScale = options?.horizontalScale ?? origDecomp.horizontalScale;
      const targetRotDeg = options?.rotationDeg ?? origDecomp.rotationDeg;
      const targetSkewX =
        options?.italic === true
          ? resolvedFontIsItalic
            ? 0
            : 0.2126
          : options?.italic === false
            ? 0
            : origDecomp.skewX;

      const applyStyle = (targetObj: number) => {
        m.FPDFPageObj_SetFillColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
        const explicitMode = options?.renderMode;
        const needSyntheticBold = options?.bold === true && !resolvedFontIsBold;
        if (explicitMode === 1) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 1);
          m.FPDFPageObj_SetStrokeColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
          m.FPDFPageObj_SetStrokeWidth(targetObj, Math.max(0.4, effectiveFontSize * 0.045));
        } else if (explicitMode === 2 || needSyntheticBold) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 2);
          m.FPDFPageObj_SetStrokeColor(targetObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
          m.FPDFPageObj_SetStrokeWidth(targetObj, Math.max(0.25, effectiveFontSize * 0.032));
        } else if (explicitMode === 0 || options?.bold === false) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, 0);
        } else if (renderMode >= 0) {
          m.FPDFTextObj_SetTextRenderMode(targetObj, renderMode);
        }
      };

      // Collect all sibling handles BEFORE mutating the page object array!
      const sortedDescObjs = [...memberObjs].sort((a, b) => b.objectIndex - a.objectIndex);
      const siblingHandles = sortedDescObjs
        .map((o) => ({ meta: o, handle: m.FPDFPage_GetObject(page, o.objectIndex) }))
        .filter((x) => x.handle);

      this.pushUndoSnapshot();

      if (resolved.report.tier === 1 && !resolved.replacementFontBytes) {
        // Reuse primaryHandle in-place (keeps exact Tier 1 embedded font) & remove all OTHER siblings!
        const u16Ptr = this.allocUtf16Le(newText);
        try {
          const ok = m.FPDFText_SetText(primaryHandle, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on Tier 1 line edit.");
        } finally {
          this.free(u16Ptr);
        }
        applyStyle(primaryHandle);
        const targetScaleY =
          options?.fontSize !== undefined && fontSize > 0
            ? origDecomp.scaleY * (effectiveFontSize / fontSize)
            : origDecomp.scaleY;
        this.setObjMatrix(
          primaryHandle,
          composeTextMatrix({
            scaleY: targetScaleY,
            horizontalScale: targetHorizScale,
            skewX: targetSkewX,
            rotationDeg: targetRotDeg,
            e: line.bounds.left,
            f: line.baselineY,
          }),
        );
        for (const item of siblingHandles) {
          if (item.meta.objectIndex === primaryObjMeta.objectIndex) continue;
          m.FPDFPage_RemoveObject(page, item.handle);
          m.FPDFPageObj_Destroy(item.handle);
        }
        updatedBounds = this.getObjBounds(primaryHandle);
        // Compute updated object index of primaryHandle
        const totalNow = m.FPDFPage_CountObjects(page);
        let foundIdx = -1;
        for (let k = 0; k < totalNow; k++) {
          if (m.FPDFPage_GetObject(page, k) === primaryHandle) {
            foundIdx = k;
            break;
          }
        }
        createdObjectId = `p${pageIndex}-o${foundIdx >= 0 ? foundIdx : 0}`;
      } else if (resolved.replacementFontBytes) {
        // Remove EVERY original sibling handle, then insert 1 clean CID TrueType text object
        const fontKey = `${resolved.report.resolvedFontName}:${resolved.replacementFontBytes.byteLength}`;
        const loadedFont = this.loadFontIntoDoc(doc.docPtr, fontKey, resolved.replacementFontBytes);
        const newObj = m.FPDFPageObj_CreateTextObj(
          doc.docPtr,
          loadedFont,
          matrixScale > 0 ? effectiveFontSize / matrixScale : effectiveFontSize,
        );
        if (!newObj) throw new Error("FPDFPageObj_CreateTextObj failed on editLine.");

        const u16Ptr = this.allocUtf16Le(newText);
        try {
          const ok = m.FPDFText_SetText(newObj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on editLine replacement font.");
        } finally {
          this.free(u16Ptr);
        }
        applyStyle(newObj);
        this.setObjMatrix(
          newObj,
          composeTextMatrix({
            scaleY: origDecomp.scaleY,
            horizontalScale: targetHorizScale,
            skewX: targetSkewX,
            rotationDeg: targetRotDeg,
            e: line.bounds.left,
            f: line.baselineY,
          }),
        );

        for (const item of siblingHandles) {
          m.FPDFPage_RemoveObject(page, item.handle);
          m.FPDFPageObj_Destroy(item.handle);
        }
        const insertIdx = m.FPDFPage_CountObjects(page);
        m.FPDFPage_InsertObject(page, newObj);
        updatedBounds = this.getObjBounds(newObj);
        createdObjectId = `p${pageIndex}-o${insertIdx}`;
      }

      m.FPDFPage_GenerateContent(page);

      const roiUnion: PdfRect = {
        left: Math.min(line.bounds.left, updatedBounds.left),
        bottom: Math.min(line.bounds.bottom, updatedBounds.bottom),
        right: Math.max(line.bounds.right, updatedBounds.right),
        top: Math.max(line.bounds.top, updatedBounds.top),
      };
      const existingRois = this.editedRectsByPage.get(pageIndex) ?? [];
      existingRois.push(roiUnion);
      this.editedRectsByPage.set(pageIndex, existingRois);

      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);
    } finally {
      m.FPDF_ClosePage(page);
    }

    const afterPageInfo = this.inspectPage(pageIndex);
    const afterVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);
    const ver = verifyPostEditMultiObjectLayout({
      beforeBmp: beforeVerifyBmp,
      afterBmp: afterVerifyBmp,
      pageWidthPt: beforePageInfo.widthPt,
      pageHeightPt: beforePageInfo.heightPt,
      previousText: line.text,
      newText,
      styleOrMatrixChanged,
      removedObjectIds: line.objectIds,
      createdObjectIds: [createdObjectId],
      oldBounds: line.bounds,
      newLineBounds: [updatedBounds],
      beforeObjects: beforePageInfo.textObjects,
      afterObjects: afterPageInfo.textObjects,
    });

    if (!ver.ok) {
      this.reloadActiveFromBytes(preEditBytes);
      this.undoStack.length = preEditUndoLen;
      this.undoStackBytes = preEditUndoBytes;
      this.redoStack = preEditRedoStack;
      if (preEditRois.length === 0) this.editedRectsByPage.delete(pageIndex);
      else this.editedRectsByPage.set(pageIndex, preEditRois);
      throw new EditRefusedError(
        ver.code ?? "RENDER_VERIFICATION_FAILED",
        ver.reason ?? "Post-edit verification failed; line edit was rolled back.",
        { rolledBack: true },
      );
    }

    this.lastEditMs = nowMs() - editT0;
    return {
      lineId,
      pageIndex,
      previousText: line.text,
      newText,
      removedObjectCount: line.objectIds.length,
      createdObjectId,
      fontReport,
      updatedBounds,
      fontSize: effectiveFontSize,
      fillColor: effectiveColor,
    };
  }

  /**
   * Phase 2 Reflowing Paragraph Editing:
   * Removes EVERY original PDF text object belonging to `paragraphId`, wraps `newText`
   * into lines fitting `paragraph.maxWidthPt` using HarfBuzz advance widths, writes
   * cleanly spaced replacement line objects, and runs full post-edit verification + rollback.
   */
  async editParagraph(
    pageIndex: number,
    paragraphId: string,
    newText: string,
    options?: EditTextOptions,
  ): Promise<EditParagraphResult> {
    const editT0 = nowMs();
    const m = this.ensureInit();
    const doc = this.ensureDoc();

    if (!doc.canModify) {
      throw new EditRefusedError(
        "DOCUMENT_READ_ONLY",
        doc.modificationRestrictionReason ||
          "This PDF restricts content modification (modify=none). Editing is disabled.",
      );
    }
    if (doc.hasDigitalSignature && !options?.allowSignedEdit) {
      throw new EditRefusedError(
        "DIGITALLY_SIGNED",
        "This PDF contains a cryptographic digital signature. Editing text invalidates the signature; confirm editing a copy first.",
      );
    }
    const newTextScript = checkScriptSupport(newText);
    if (!newTextScript.supported) {
      throw new EditRefusedError(
        "UNSUPPORTED_SCRIPT",
        newTextScript.reason || "This script is not yet supported for safe editing.",
      );
    }

    const beforePageInfo = this.inspectPage(pageIndex);
    const para = beforePageInfo.paragraphs.find((p) => p.id === paragraphId);
    if (!para || para.objectIds.length === 0) {
      throw new Error(`Paragraph "${paragraphId}" not found on page ${pageIndex}.`);
    }

    const paraDecision = evaluateParagraphEditability({
      paragraph: para,
      lines: beforePageInfo.lines,
      canModify: doc.canModify,
      modificationRestrictionReason: doc.modificationRestrictionReason,
      hasDigitalSignature: doc.hasDigitalSignature,
      allowSignedEdit: options?.allowSignedEdit,
    });
    if (!paraDecision.editable) {
      throw new EditRefusedError(
        paraDecision.code ?? "UNSUPPORTED_SCRIPT",
        paraDecision.reason ?? "This paragraph cannot be edited safely yet.",
      );
    }

    const memberLines = para.lineIds
      .map((lid) => beforePageInfo.lines.find((l) => l.id === lid))
      .filter((l): l is NonNullable<typeof l> => Boolean(l));
    const firstLine = memberLines[0]!;

    const memberObjs = para.objectIds
      .map((oid) => beforePageInfo.textObjects.find((o) => o.id === oid))
      .filter((o): o is EditableTextObject => Boolean(o));
    const primaryObjMeta = memberObjs[0]!;

    const diffScale = options?.baselineScale ?? 1.5;
    if (!this.baselineRenderByPage.has(`${pageIndex}@${diffScale.toFixed(2)}`)) {
      this.renderPage(pageIndex, diffScale, { captureBaseline: true });
    }

    const preEditBytes = new Uint8Array(this.getMaterializedBytes());
    const preEditUndoLen = this.undoStack.length;
    const preEditUndoBytes = this.undoStackBytes;
    const preEditRedoStack = [...this.redoStack];
    const preEditRois = [...(this.editedRectsByPage.get(pageIndex) ?? [])];
    const verifyScale = Math.min(diffScale, 1.5);
    const beforeVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);

    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);

    let writtenLines: string[] = [];
    const createdObjectIds: string[] = [];
    const newLineBounds: PdfRect[] = [];
    let effectiveFontSize = options?.fontSize ?? para.fontSize;
    let effectiveColor: PdfColor = options?.fillColor ?? primaryObjMeta.fillColor;
    let fontReport!: FontMatchReport;

    try {
      const primaryHandle = m.FPDFPage_GetObject(page, primaryObjMeta.objectIndex);
      if (!primaryHandle || m.FPDFPageObj_GetType(primaryHandle) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Primary object ${primaryObjMeta.id} missing on page ${pageIndex}.`);
      }

      const oldMatrix = this.getObjMatrix(primaryHandle);
      const origDecomp = decomposeTextMatrix(oldMatrix);
      const renderMode = m.FPDFTextObj_GetTextRenderMode(primaryHandle);

      const { fontSize, matrixScale, embeddedBytes, resolved } = await this.resolveObjectFont(
        primaryHandle,
        newText,
        {
          preferredUserFontName: options?.preferredUserFontName,
          preferredFallbackKey: options?.preferredFallbackKey,
          bold: options?.bold,
          italic: options?.italic,
        },
      );
      fontReport = resolved.report;
      effectiveFontSize = options?.fontSize ?? fontSize;

      // Resolve a concrete TrueType font binary for HarfBuzz line wrapping + multi-line CID creation
      let fontBytesForWrap = resolved.replacementFontBytes;
      if (!fontBytesForWrap) {
        // When Tier 1 embedded font matched, prefer embedded TTF bytes if valid, else resolve Tier 4 metric fallback
        if (embeddedBytes && extractSupportedCodePoints(embeddedBytes) !== null) {
          fontBytesForWrap = embeddedBytes;
        } else {
          const fbKey: FallbackFontKey = /serif/i.test(para.fontName)
            ? "serif"
            : /mono|courier/i.test(para.fontName)
              ? "mono"
              : "sans";
          const fbRes = await this.resolveObjectFont(primaryHandle, newText, {
            preferredFallbackKey: fbKey,
            bold: options?.bold,
            italic: options?.italic,
          });
          fontBytesForWrap = fbRes.resolved.replacementFontBytes;
          fontReport = fbRes.resolved.report;
        }
      }

      if (!fontBytesForWrap) {
        throw new EditRefusedError(
          "MISSING_GLYPHS",
          "No verified TrueType font binary available to measure and reflow this paragraph safely.",
        );
      }

      // Pre-edit HarfBuzz glyph coverage verification
      const cov = verifyShapedGlyphCoverage(newText, fontBytesForWrap);
      if (!cov.ok) {
        throw new EditRefusedError(
          "MISSING_GLYPHS",
          `Chosen font "${fontReport.resolvedFontName}" is missing glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Paragraph edit refused.`,
          { missingChars: cov.missingChars },
        );
      }

      // Compute HarfBuzz-measured wrapped lines within the paragraph's column width
      const availableWidth = Math.min(
        para.maxWidthPt + 4,
        beforePageInfo.widthPt - para.bounds.left - 14,
      );
      writtenLines = this.wrapTextWithHarfBuzz(
        newText,
        fontBytesForWrap,
        effectiveFontSize,
        availableWidth,
      );

      const fontKey = `${fontReport.resolvedFontName}:${fontBytesForWrap.byteLength}`;
      const loadedFont = this.loadFontIntoDoc(doc.docPtr, fontKey, fontBytesForWrap);

      // Collect all original paragraph object handles in descending index order BEFORE removing!
      const sortedDescObjs = [...memberObjs].sort((a, b) => b.objectIndex - a.objectIndex);
      const oldHandles = sortedDescObjs
        .map((o) => m.FPDFPage_GetObject(page, o.objectIndex))
        .filter((h): h is number => Boolean(h));

      this.pushUndoSnapshot();

      for (const h of oldHandles) {
        m.FPDFPage_RemoveObject(page, h);
        m.FPDFPageObj_Destroy(h);
      }

      const lineHeight = para.lineHeightPt > 0 ? para.lineHeightPt : effectiveFontSize * 1.35;
      const startBaselineY = firstLine.baselineY;
      const startLeftX = para.bounds.left;
      const resolvedName = fontReport.resolvedFontName || "";
      const resolvedFontIsBold = /bold|black|heavy/i.test(resolvedName);

      for (let li = 0; li < writtenLines.length; li++) {
        const lineText = writtenLines[li]!;
        if (!lineText.trim()) continue;
        const newObj = m.FPDFPageObj_CreateTextObj(
          doc.docPtr,
          loadedFont,
          matrixScale > 0 ? effectiveFontSize / matrixScale : effectiveFontSize,
        );
        if (!newObj) throw new Error("FPDFPageObj_CreateTextObj failed during paragraph reflow.");

        const u16Ptr = this.allocUtf16Le(lineText);
        try {
          const ok = m.FPDFText_SetText(newObj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed during paragraph reflow.");
        } finally {
          this.free(u16Ptr);
        }

        m.FPDFPageObj_SetFillColor(newObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
        if (options?.bold === true && !resolvedFontIsBold) {
          m.FPDFTextObj_SetTextRenderMode(newObj, 2);
          m.FPDFPageObj_SetStrokeColor(newObj, effectiveColor.r, effectiveColor.g, effectiveColor.b, effectiveColor.a);
          m.FPDFPageObj_SetStrokeWidth(newObj, Math.max(0.25, effectiveFontSize * 0.032));
        } else if (renderMode >= 0) {
          m.FPDFTextObj_SetTextRenderMode(newObj, renderMode);
        }

        this.setObjMatrix(
          newObj,
          composeTextMatrix({
            scaleY: origDecomp.scaleY,
            horizontalScale: options?.horizontalScale ?? origDecomp.horizontalScale,
            skewX: origDecomp.skewX,
            rotationDeg: 0,
            e: startLeftX,
            f: startBaselineY - li * lineHeight,
          }),
        );

        const insertIdx = m.FPDFPage_CountObjects(page);
        m.FPDFPage_InsertObject(page, newObj);
        createdObjectIds.push(`p${pageIndex}-o${insertIdx}`);
        newLineBounds.push(this.getObjBounds(newObj));
      }

      m.FPDFPage_GenerateContent(page);

      const unionNew = newLineBounds.reduce<PdfRect>(
        (acc, r) => ({
          left: Math.min(acc.left, r.left),
          bottom: Math.min(acc.bottom, r.bottom),
          right: Math.max(acc.right, r.right),
          top: Math.max(acc.top, r.top),
        }),
        para.bounds,
      );
      const roiUnion: PdfRect = {
        left: Math.min(para.bounds.left, unionNew.left),
        bottom: Math.min(para.bounds.bottom, unionNew.bottom),
        right: Math.max(para.bounds.right, unionNew.right),
        top: Math.max(para.bounds.top, unionNew.top),
      };
      const existingRois = this.editedRectsByPage.get(pageIndex) ?? [];
      existingRois.push(roiUnion);
      this.editedRectsByPage.set(pageIndex, existingRois);

      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);
    } finally {
      m.FPDF_ClosePage(page);
    }

    const afterPageInfo = this.inspectPage(pageIndex);
    const afterVerifyBmp = this.renderPageBitmapRaw(pageIndex, verifyScale);
    const ver = verifyPostEditMultiObjectLayout({
      beforeBmp: beforeVerifyBmp,
      afterBmp: afterVerifyBmp,
      pageWidthPt: beforePageInfo.widthPt,
      pageHeightPt: beforePageInfo.heightPt,
      previousText: para.text,
      newText,
      styleOrMatrixChanged: Boolean(options?.fontSize || options?.fillColor || options?.bold),
      removedObjectIds: para.objectIds,
      createdObjectIds,
      oldBounds: para.bounds,
      newLineBounds,
      beforeObjects: beforePageInfo.textObjects,
      afterObjects: afterPageInfo.textObjects,
    });

    if (!ver.ok) {
      this.reloadActiveFromBytes(preEditBytes);
      this.undoStack.length = preEditUndoLen;
      this.undoStackBytes = preEditUndoBytes;
      this.redoStack = preEditRedoStack;
      if (preEditRois.length === 0) this.editedRectsByPage.delete(pageIndex);
      else this.editedRectsByPage.set(pageIndex, preEditRois);
      throw new EditRefusedError(
        ver.code ?? "RENDER_VERIFICATION_FAILED",
        ver.reason ?? "Post-edit verification failed; paragraph edit was rolled back.",
        { rolledBack: true },
      );
    }

    const updatedBounds = newLineBounds.reduce<PdfRect>(
      (acc, r) => ({
        left: Math.min(acc.left, r.left),
        bottom: Math.min(acc.bottom, r.bottom),
        right: Math.max(acc.right, r.right),
        top: Math.max(acc.top, r.top),
      }),
      para.bounds,
    );

    this.lastEditMs = nowMs() - editT0;
    return {
      paragraphId,
      pageIndex,
      previousText: para.text,
      newText,
      removedObjectCount: para.objectIds.length,
      writtenLines,
      createdObjectIds,
      fontReport,
      updatedBounds,
      fontSize: effectiveFontSize,
      fillColor: effectiveColor,
    };
  }

  /**
   * Honest overlay text addition (primarily for scanned image-only PDFs or user annotations).
   */
  async addOverlayText(
    pageIndex: number,
    text: string,
    xPt: number,
    yPt: number,
    fontSize = 12,
    color: PdfColor = { r: 17, g: 17, b: 19, a: 255 },
  ): Promise<EditTextResult> {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    if (!doc.canModify) {
      throw new EditRefusedError(
        "DOCUMENT_READ_ONLY",
        doc.modificationRestrictionReason ||
          "This PDF restricts content modification (modify=none).",
      );
    }
    const scriptCheck = checkScriptSupport(text);
    if (!scriptCheck.supported) {
      throw new EditRefusedError(
        "UNSUPPORTED_SCRIPT",
        scriptCheck.reason || "This script is not yet supported.",
      );
    }
    const isRtl = containsRtl(text);
    const preferUrdu = containsUrdu(text);

    const resolved = await this.fontResolver.resolve({
      originalFontName: isRtl ? "NotoNaskhArabic" : "LiberationSans",
      originalFamily: isRtl ? "Noto Naskh Arabic" : "Liberation Sans",
      weight: 400,
      isItalic: false,
      isEmbedded: false,
      isSubset: false,
      embeddedFontBytes: null,
      newText: text,
      isRtl,
      preferUrdu,
    });

    if (!resolved.replacementFontBytes) {
      throw new EditRefusedError(
        "MISSING_GLYPHS",
        "No font binary available for overlay text. Register fallback fonts first.",
      );
    }

    const cov = verifyShapedGlyphCoverage(text, resolved.replacementFontBytes);
    if (!cov.ok) {
      throw new EditRefusedError(
        "MISSING_GLYPHS",
        `Font "${resolved.report.resolvedFontName}" is missing glyphs for: ${cov.missingChars.slice(0, 8).join(", ")}. Overlay refused.`,
        { missingChars: cov.missingChars },
      );
    }

    let textForPdfium = text;
    let shapedWithHarfBuzz = false;
    if (isRtl) {
      const shaped = shapeRtlText(text, resolved.replacementFontBytes);
      textForPdfium = shaped.visualJoinedText;
      shapedWithHarfBuzz = shaped.harfBuzzGlyphs.length > 0;
    }

    this.ensureBaselineCaptured(pageIndex);
    this.pushUndoSnapshot();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const fontKey = `${resolved.report.resolvedFontName}:${resolved.replacementFontBytes.byteLength}`;
      const loadedFont = this.loadFontIntoDoc(doc.docPtr, fontKey, resolved.replacementFontBytes);
      const newObj = m.FPDFPageObj_CreateTextObj(doc.docPtr, loadedFont, fontSize);
      const u16Ptr = this.allocUtf16Le(textForPdfium);
      try {
        m.FPDFText_SetText(newObj, u16Ptr);
      } finally {
        this.free(u16Ptr);
      }
      m.FPDFPageObj_SetFillColor(newObj, color.r, color.g, color.b, color.a);
      m.FPDFPageObj_Transform(newObj, 1, 0, 0, 1, xPt, yPt);
      const objIndex = m.FPDFPage_CountObjects(page);
      m.FPDFPage_InsertObject(page, newObj);
      m.FPDFPage_GenerateContent(page);
      const bounds = this.getObjBounds(newObj);

      this.recordEditedRoi(pageIndex, bounds);
      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);

      return {
        objectId: `p${pageIndex}-o${objIndex}`,
        pageIndex,
        previousText: "",
        newText: text,
        fontReport: resolved.report,
        updatedBounds: bounds,
        shapedWithHarfBuzz,
        fontSize,
        fillColor: color,
      };
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /**
   * Duplicate an existing text object shifted by (dxPt, dyPt) in PDF points.
   */
  async duplicateTextObject(
    pageIndex: number,
    objectId: string,
    dxPt = 0,
    dyPt = -16,
  ): Promise<EditTextResult> {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    const parsedIdx = Number(objectId.split("-o")[1]);
    if (!Number.isInteger(parsedIdx) || parsedIdx < 0) {
      throw new Error(`Invalid text objectId "${objectId}".`);
    }

    this.ensureBaselineCaptured(pageIndex);
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    const textPage = m.FPDFText_LoadPage(page);

    try {
      const obj = m.FPDFPage_GetObject(page, parsedIdx);
      if (!obj || m.FPDFPageObj_GetType(obj) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Text object ${objectId} not found on page ${pageIndex}.`);
      }

      const text = this.getTextObjString(obj, textPage);
      const oldMatrix = this.getObjMatrix(obj);
      const fillColor = this.getObjFillColor(obj);
      const renderMode = m.FPDFTextObj_GetTextRenderMode(obj);

      const { fontName, fontSize, matrixScale, embeddedBytes, isRtl, resolved } = await this.resolveObjectFont(
        obj,
        text,
      );

      let loadedFont = 0;
      let activeReport = resolved.report;
      let activeBytes: Uint8Array | null = resolved.replacementFontBytes;

      if (activeBytes) {
        loadedFont = this.loadFontIntoDoc(
          doc.docPtr,
          `${activeReport.resolvedFontName}:${activeBytes.byteLength}`,
          activeBytes,
        );
      } else if (embeddedBytes && embeddedBytes.byteLength > 0) {
        try {
          loadedFont = this.loadFontIntoDoc(
            doc.docPtr,
            `${fontName}:${embeddedBytes.byteLength}`,
            embeddedBytes,
          );
          activeBytes = embeddedBytes;
        } catch {
          loadedFont = 0;
        }
      }

      if (!loadedFont) {
        const fbKey: FallbackFontKey = isRtl ? (containsUrdu(text) ? "urdu" : "arabic") : "sans";
        const fbResolved = await this.resolveObjectFont(obj, text, { preferredFallbackKey: fbKey });
        if (!fbResolved.resolved.replacementFontBytes) {
          throw new Error("No font binary available to duplicate this text object.");
        }
        activeBytes = fbResolved.resolved.replacementFontBytes;
        activeReport = fbResolved.resolved.report;
        loadedFont = this.loadFontIntoDoc(
          doc.docPtr,
          `${activeReport.resolvedFontName}:${activeBytes.byteLength}`,
          activeBytes,
        );
      }

      let textForPdfium = text;
      let shapedWithHarfBuzz = false;
      if (isRtl) {
        const shaped = shapeRtlText(text, activeBytes ?? undefined);
        textForPdfium = shaped.visualJoinedText;
        shapedWithHarfBuzz = shaped.harfBuzzGlyphs.length > 0;
      }

      this.pushUndoSnapshot();
      const newObj = m.FPDFPageObj_CreateTextObj(
        doc.docPtr,
        loadedFont,
        matrixScale > 0 ? fontSize / matrixScale : fontSize,
      );
      if (!newObj) throw new Error("FPDFPageObj_CreateTextObj failed when duplicating text.");

      const u16Ptr = this.allocUtf16Le(textForPdfium);
      try {
        m.FPDFText_SetText(newObj, u16Ptr);
      } finally {
        this.free(u16Ptr);
      }

      m.FPDFPageObj_SetFillColor(newObj, fillColor.r, fillColor.g, fillColor.b, fillColor.a);
      if (renderMode >= 0) {
        m.FPDFTextObj_SetTextRenderMode(newObj, renderMode);
      }
      this.setObjMatrix(newObj, { ...oldMatrix, e: oldMatrix.e + dxPt, f: oldMatrix.f + dyPt });

      const newIndex = m.FPDFPage_CountObjects(page);
      m.FPDFPage_InsertObject(page, newObj);
      m.FPDFPage_GenerateContent(page);
      const updatedBounds = this.getObjBounds(newObj);

      this.recordEditedRoi(pageIndex, updatedBounds);
      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);

      return {
        objectId: `p${pageIndex}-o${newIndex}`,
        pageIndex,
        previousText: text,
        newText: text,
        fontReport: activeReport,
        updatedBounds,
        shapedWithHarfBuzz,
        fontSize,
        fillColor,
      };
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDF_ClosePage(page);
    }
  }

  /** Move an image, shape, or text object by (dxPt, dyPt) in PDF points using O(1) delta undo. */
  moveObject(pageIndex: number, objectIndex: number, dxPt: number, dyPt: number): PdfRect {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    this.ensureBaselineCaptured(pageIndex);
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const obj = m.FPDFPage_GetObject(page, objectIndex);
      if (!obj) throw new Error(`Object ${objectIndex} not found on page ${pageIndex}.`);
      const oldBounds = this.getObjBounds(obj);
      m.FPDFPageObj_Transform(obj, 1, 0, 0, 1, dxPt, dyPt);
      m.FPDFPage_GenerateContent(page);
      const bounds = this.getObjBounds(obj);
      this.recordEditedRoi(pageIndex, {
        left: Math.min(oldBounds.left, bounds.left),
        bottom: Math.min(oldBounds.bottom, bounds.bottom),
        right: Math.max(oldBounds.right, bounds.right),
        top: Math.max(oldBounds.top, bounds.top),
      });
      this.pushDeltaUndo({ kind: "move", pageIndex, objectIndex, dxPt, dyPt });
      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);
      return bounds;
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /** Delete an image, vector shape, or text object cleanly from the page. */
  deleteObject(pageIndex: number, objectIndex: number): boolean {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    this.ensureBaselineCaptured(pageIndex);
    this.pushUndoSnapshot();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const obj = m.FPDFPage_GetObject(page, objectIndex);
      if (!obj) return false;
      const oldBounds = this.getObjBounds(obj);
      const removed = Boolean(m.FPDFPage_RemoveObject(page, obj));
      if (removed) {
        m.FPDFPageObj_Destroy(obj);
        m.FPDFPage_GenerateContent(page);
        this.recordEditedRoi(pageIndex, oldBounds);
        doc.dirty = true;
        this.invalidatePageCaches(pageIndex);
      }
      return removed;
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  // --- Page Organizer Operations ---

  rotatePage(pageIndex: number, deltaDegrees: 90 | 180 | 270): 0 | 90 | 180 | 270 {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const cur = m.FPDFPage_GetRotation(page);
      const steps = deltaDegrees / 90;
      const next = (cur + steps) % 4;
      m.FPDFPage_SetRotation(page, next);
      this.pushDeltaUndo({ kind: "rotate", pageIndex, deltaDegrees });
      doc.dirty = true;
      this.invalidatePageCaches(pageIndex);
      return (next * 90) as 0 | 90 | 180 | 270;
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  deletePage(pageIndex: number): DocumentInspection {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    if (m.FPDF_GetPageCount(doc.docPtr) <= 1) {
      throw new Error("Cannot delete the only remaining page in a PDF.");
    }
    this.pushUndoSnapshot();
    m.FPDFPage_Delete(doc.docPtr, pageIndex);
    const saved = this.serializeActiveDoc();
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async reorderPages(newOrder: number[]): Promise<DocumentInspection> {
    this.ensureDoc();
    const current = this.getMaterializedBytes();
    this.pushUndoSnapshot();
    const src = await PDFDocument.load(current);
    const dest = await PDFDocument.create();
    const copied = await dest.copyPages(src, newOrder);
    for (const p of copied) dest.addPage(p);
    const saved = await dest.save();
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async mergePdf(otherBytes: Uint8Array): Promise<DocumentInspection> {
    this.ensureDoc();
    const current = this.getMaterializedBytes();
    this.pushUndoSnapshot();
    const base = await PDFDocument.load(current);
    const extra = await PDFDocument.load(otherBytes);
    const indices = extra.getPageIndices();
    const copied = await base.copyPages(extra, indices);
    for (const p of copied) base.addPage(p);
    const saved = await base.save();
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async extractPages(pageIndices: number[]): Promise<Uint8Array> {
    this.ensureDoc();
    const current = this.getMaterializedBytes();
    const src = await PDFDocument.load(current);
    const dest = await PDFDocument.create();
    const copied = await dest.copyPages(src, pageIndices);
    for (const p of copied) dest.addPage(p);
    return dest.save();
  }

  // --- Undo / Redo ---

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  private applyDeltaEntry(entry: UndoEntry, direction: "undo" | "redo"): void {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    const sign = direction === "undo" ? -1 : 1;

    if (entry.kind === "move") {
      const page = m.FPDF_LoadPage(doc.docPtr, entry.pageIndex);
      if (!page) return;
      try {
        const obj = m.FPDFPage_GetObject(page, entry.objectIndex);
        if (obj) {
          m.FPDFPageObj_Transform(obj, 1, 0, 0, 1, entry.dxPt * sign, entry.dyPt * sign);
          m.FPDFPage_GenerateContent(page);
        }
        doc.dirty = true;
        this.invalidatePageCaches(entry.pageIndex);
      } finally {
        m.FPDF_ClosePage(page);
      }
      return;
    }

    if (entry.kind === "rotate") {
      const page = m.FPDF_LoadPage(doc.docPtr, entry.pageIndex);
      if (!page) return;
      try {
        const cur = m.FPDFPage_GetRotation(page);
        const steps = (entry.deltaDegrees / 90) * sign;
        const next = ((cur + steps) % 4 + 4) % 4;
        m.FPDFPage_SetRotation(page, next);
        doc.dirty = true;
        this.invalidatePageCaches(entry.pageIndex);
      } finally {
        m.FPDF_ClosePage(page);
      }
    }
  }

  undo(): DocumentInspection {
    this.ensureDoc();
    const entry = this.undoStack.pop();
    if (!entry) throw new Error("Nothing to undo.");

    if (entry.kind === "snapshot") {
      this.undoStackBytes -= entry.bytes.byteLength;
      this.redoStack.push({ kind: "snapshot", bytes: this.getMaterializedBytes() });
      this.reloadActiveFromBytes(entry.bytes);
      return this.inspectDocumentSummary();
    }

    this.applyDeltaEntry(entry, "undo");
    this.redoStack.push(entry);
    return this.inspectDocumentSummary();
  }

  redo(): DocumentInspection {
    this.ensureDoc();
    const entry = this.redoStack.pop();
    if (!entry) throw new Error("Nothing to redo.");

    if (entry.kind === "snapshot") {
      const current = this.getMaterializedBytes();
      this.undoStack.push({ kind: "snapshot", bytes: current });
      this.undoStackBytes += current.byteLength;
      this.reloadActiveFromBytes(entry.bytes);
      return this.inspectDocumentSummary();
    }

    this.applyDeltaEntry(entry, "redo");
    this.undoStack.push(entry);
    return this.inspectDocumentSummary();
  }

  // --- Full-Document Local Search ---

  searchText(query: string): TextSearchMatch[] {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const pageCount = m.FPDF_GetPageCount(docPtr);
    const matches: TextSearchMatch[] = [];

    for (let p = 0; p < pageCount; p++) {
      const cached = this.pageInspectionCache.get(p);
      if (cached) {
        for (const obj of cached.textObjects) {
          if (obj.text.toLowerCase().includes(trimmed)) {
            matches.push({
              pageIndex: p,
              objectId: obj.id,
              objectIndex: obj.objectIndex,
              text: obj.text,
              bounds: obj.bounds,
            });
          }
        }
        continue;
      }

      let pageLower = this.pageTextCache.get(p);
      if (pageLower === undefined) {
        const page = m.FPDF_LoadPage(docPtr, p);
        if (!page) continue;
        pageLower = "";
        const textPage = m.FPDFText_LoadPage(page);
        try {
          const count = m.FPDFText_CountChars(textPage);
          if (count > 0) {
            const byteLen = (count + 1) * 2;
            const ptr = m.pdfium.wasmExports.malloc(byteLen);
            try {
              const written = m.FPDFText_GetText(textPage, 0, count, ptr);
              if (written > 1) {
                pageLower = this.readUtf16Le(ptr, written * 2).toLowerCase();
              }
            } finally {
              this.free(ptr);
            }
          }
        } finally {
          m.FPDFText_ClosePage(textPage);
          m.FPDF_ClosePage(page);
        }
        this.pageTextCache.set(p, pageLower);
      }

      if (!pageLower.includes(trimmed)) continue;
      const info = this.inspectPage(p);
      for (const obj of info.textObjects) {
        if (obj.text.toLowerCase().includes(trimmed)) {
          matches.push({
            pageIndex: p,
            objectId: obj.id,
            objectIndex: obj.objectIndex,
            text: obj.text,
            bounds: obj.bounds,
          });
        }
      }
    }
    return matches;
  }

  // --- Save & Automated Before/After Pixel Diff ---

  private ensureOrigDoc(): number | null {
    const m = this.ensureInit();
    const doc = this.active;
    if (!doc) return null;
    if (doc.origDoc) return doc.origDoc.docPtr;
    const origPtr = this.allocBytes(doc.originalBytes);
    const origDocPtr = m.FPDF_LoadMemDocument(origPtr, doc.originalBytes.byteLength, doc.password);
    if (!origDocPtr) {
      this.free(origPtr);
      return null;
    }
    doc.origDoc = { docPtr: origDocPtr, memPtr: origPtr };
    return origDocPtr;
  }

  private renderOriginalPageAtScale(pageIndex: number, scale: number): RenderedPageBitmap | null {
    const m = this.ensureInit();
    const origDocPtr = this.ensureOrigDoc();
    if (!origDocPtr) return null;
    const pageCount = m.FPDF_GetPageCount(origDocPtr);
    if (pageIndex < 0 || pageIndex >= pageCount) return null;
    const page = m.FPDF_LoadPage(origDocPtr, pageIndex);
    if (!page) return null;
    try {
      const wPt = m.FPDF_GetPageWidthF(page);
      const hPt = m.FPDF_GetPageHeightF(page);
      const effScale = this.computeEffectiveScale(wPt, hPt, scale);
      const width = Math.max(1, Math.round(wPt * effScale));
      const height = Math.max(1, Math.round(hPt * effScale));
      const bmp = m.FPDFBitmap_CreateEx(width, height, FPDFBitmap_BGRA, 0, 0);
      try {
        m.FPDFBitmap_FillRect(bmp, 0, 0, width, height, 0xffffffff);
        m.FPDF_RenderPageBitmap(bmp, page, 0, 0, width, height, 0, FPDF_RENDER_FLAGS_CRISP_RGBA);
        const bufPtr = m.FPDFBitmap_GetBuffer(bmp);
        const stride = m.FPDFBitmap_GetStride(bmp);
        const rowBytes = width * 4;
        const heap = this.heap;
        let rgba: Uint8ClampedArray;
        if (stride === rowBytes) {
          rgba = new Uint8ClampedArray(heap.subarray(bufPtr, bufPtr + rowBytes * height));
        } else {
          rgba = new Uint8ClampedArray(rowBytes * height);
          for (let y = 0; y < height; y++) {
            const srcStart = bufPtr + y * stride;
            rgba.set(heap.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
          }
        }
        return { pageIndex, width, height, scale: effScale, rgba };
      } finally {
        m.FPDFBitmap_Destroy(bmp);
      }
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  saveDocument(): Uint8Array {
    return new Uint8Array(this.getMaterializedBytes());
  }

  getBaselineBitmap(pageIndex: number, scale = 1.5): RenderedPageBitmap | null {
    const key = `${pageIndex}@${scale.toFixed(2)}`;
    const cached = this.baselineRenderByPage.get(key);
    if (cached) return cached;
    if (!this.active) return null;
    const rendered = this.renderOriginalPageAtScale(pageIndex, scale);
    if (rendered) {
      if (this.baselineRenderByPage.size >= MAX_CACHED_RENDERS) {
        const oldest = this.baselineRenderByPage.keys().next().value;
        if (oldest !== undefined) this.baselineRenderByPage.delete(oldest);
      }
      this.baselineRenderByPage.set(key, rendered);
    }
    return rendered;
  }

  computePageDiff(pageIndex: number, scale = 1.5): PixelDiffReport {
    const t0 = nowMs();
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const before = this.getBaselineBitmap(pageIndex, scale);
    const after = this.renderPage(pageIndex, scale);

    if (!before) {
      this.lastDiffMs = nowMs() - t0;
      return {
        pageIndex,
        width: after.width,
        height: after.height,
        totalPixels: after.width * after.height,
        outsideRoiPixels: after.width * after.height,
        changedOutsideRoiPixels: 0,
        outsideDiffPercent: 0,
        changedInsideRoiPixels: 0,
        passed: true,
      };
    }

    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    const heightPt = page ? m.FPDF_GetPageHeightF(page) : 792;
    if (page) m.FPDF_ClosePage(page);

    const editedRects = this.editedRectsByPage.get(pageIndex) ?? [];
    const report = comparePageBitmapsOutsideRoi(before, after, heightPt, editedRects);
    this.lastDiffMs = nowMs() - t0;
    return report;
  }
}
