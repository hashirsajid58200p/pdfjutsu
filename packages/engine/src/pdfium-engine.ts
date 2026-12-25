import { init as initPdfium, type WrappedPdfiumModule } from "@embedpdf/pdfium";
import { PDFDocument } from "pdf-lib";
import {
  type DocumentInspection,
  type EditTextResult,
  type EditablePageObject,
  type EditableTextObject,
  type FontAdapter,
  type FontBinaryRecord,
  type PageInspection,
  type PdfColor,
  type PdfMatrix,
  type PdfRect,
  type PixelDiffReport,
  type RenderedPageBitmap,
  type SignatureInfo,
  type StorageAdapter,
  normalizeFontFamily,
} from "@pdfjutsu/shared";
import { HonestFontResolver } from "./font-resolver.js";
import { comparePageBitmapsOutsideRoi } from "./pixel-diff.js";
import { containsRtl, containsUrdu, shapeRtlText } from "./rtl-shaper.js";
import { groupTextObjectsIntoLines } from "./text-layout.js";

const FPDF_PAGEOBJ_TEXT = 1;
const FPDF_PAGEOBJ_PATH = 2;
const FPDF_PAGEOBJ_IMAGE = 3;
const FPDF_PAGEOBJ_FORM = 5;
const FPDFBitmap_BGRA = 4;
const FPDF_FONT_TRUETYPE = 2;
// FPDF_ANNOT (0x01) | FPDF_LCD_TEXT (0x02) | FPDF_REVERSE_BYTE_ORDER (0x10 -> native RGBA!)
const FPDF_RENDER_FLAGS_CRISP_RGBA = 0x01 | 0x02 | 0x10;

const MAX_UNDO_SNAPSHOTS = 18;
const MAX_CACHED_RENDERS = 16;

interface LoadedDocHandle {
  docPtr: number;
  memPtr: number;
  fileName: string;
  originalBytes: Uint8Array;
  currentBytes: Uint8Array;
}

export interface PdfJutsuEngineOptions {
  wasmBinary?: ArrayBuffer;
  fontAdapter?: FontAdapter;
  storageAdapter?: StorageAdapter;
}

export class PdfJutsuEngine {
  private m: WrappedPdfiumModule | null = null;
  private active: LoadedDocHandle | null = null;
  private readonly fontResolver = new HonestFontResolver();
  private undoStack: Uint8Array[] = [];
  private redoStack: Uint8Array[] = [];
  private editedRectsByPage = new Map<number, PdfRect[]>();
  private baselineRenderByPage = new Map<string, RenderedPageBitmap>();
  private renderCache = new Map<string, RenderedPageBitmap>();
  private loadedFontCache = new Map<string, number>();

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
    const u16 = new Uint16Array(this.heap.buffer, ptr, Math.floor(byteLen / 2));
    let end = u16.length;
    while (end > 0 && u16[end - 1] === 0) end--;
    return String.fromCharCode(...u16.subarray(0, end));
  }

  private readUtf8(ptr: number, byteLen: number): string {
    if (byteLen <= 1) return "";
    const slice = this.heap.subarray(ptr, ptr + byteLen - 1);
    return new TextDecoder("utf-8").decode(slice);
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
    const outLenPtr = m.pdfium.wasmExports.malloc(4);
    try {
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
    } finally {
      this.free(outLenPtr);
    }
  }

  private getObjBounds(obj: number): PdfRect {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(16);
    try {
      m.FPDFPageObj_GetBounds(obj, ptr, ptr + 4, ptr + 8, ptr + 12);
      const f = new Float32Array(this.heap.buffer, ptr, 4);
      return { left: f[0]!, bottom: f[1]!, right: f[2]!, top: f[3]! };
    } finally {
      this.free(ptr);
    }
  }

  private getObjMatrix(obj: number): PdfMatrix {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(24);
    try {
      const ok = m.FPDFPageObj_GetMatrix(obj, ptr);
      if (!ok) return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      const f = new Float32Array(this.heap.buffer, ptr, 6);
      return { a: f[0]!, b: f[1]!, c: f[2]!, d: f[3]!, e: f[4]!, f: f[5]! };
    } finally {
      this.free(ptr);
    }
  }

  private setObjMatrix(obj: number, matrix: PdfMatrix): boolean {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(24);
    try {
      const f = new Float32Array([matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]);
      this.heap.set(new Uint8Array(f.buffer), ptr);
      return Boolean(m.FPDFPageObj_SetMatrix(obj, ptr));
    } finally {
      this.free(ptr);
    }
  }

  private getObjFillColor(obj: number): PdfColor {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(16);
    try {
      const ok = m.FPDFPageObj_GetFillColor(obj, ptr, ptr + 4, ptr + 8, ptr + 12);
      if (!ok) return { r: 17, g: 17, b: 19, a: 255 };
      const u = new Uint32Array(this.heap.buffer, ptr, 4);
      return { r: u[0]!, g: u[1]!, b: u[2]!, a: u[3]! };
    } finally {
      this.free(ptr);
    }
  }

  private getTextObjFontSize(obj: number): number {
    const m = this.ensureInit();
    const ptr = m.pdfium.wasmExports.malloc(4);
    try {
      const ok = m.FPDFTextObj_GetFontSize(obj, ptr);
      if (!ok) return 12;
      return new Float32Array(this.heap.buffer, ptr, 1)[0] ?? 12;
    } finally {
      this.free(ptr);
    }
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

  private reloadActiveFromBytes(bytes: Uint8Array): void {
    const m = this.ensureInit();
    const prev = this.ensureDoc();
    const copy = new Uint8Array(bytes);
    const memPtr = this.allocBytes(copy);
    const docPtr = m.FPDF_LoadMemDocument(memPtr, copy.byteLength, "");
    if (!docPtr) {
      this.free(memPtr);
      throw new Error("Failed to reload modified PDF bytes in PDFium.");
    }
    m.FPDF_CloseDocument(prev.docPtr);
    this.free(prev.memPtr);
    this.loadedFontCache.clear();
    this.renderCache.clear();
    this.active = {
      ...prev,
      docPtr,
      memPtr,
      currentBytes: copy,
    };
  }

  private pushUndoSnapshot(): void {
    const doc = this.ensureDoc();
    this.undoStack.push(new Uint8Array(doc.currentBytes));
    if (this.undoStack.length > MAX_UNDO_SNAPSHOTS) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  // --- Public Document Lifecycle ---

  async openDocument(bytes: Uint8Array, fileName = "document.pdf"): Promise<DocumentInspection> {
    await this.init();
    this.closeDocument();
    const m = this.ensureInit();

    const copy = new Uint8Array(bytes);
    const memPtr = this.allocBytes(copy);
    const docPtr = m.FPDF_LoadMemDocument(memPtr, copy.byteLength, "");
    if (!docPtr) {
      this.free(memPtr);
      throw new Error("Could not open PDF document. The file may be corrupted or password-protected.");
    }

    this.active = {
      docPtr,
      memPtr,
      fileName,
      originalBytes: new Uint8Array(copy),
      currentBytes: copy,
    };
    this.undoStack = [];
    this.redoStack = [];
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.renderCache.clear();
    this.loadedFontCache.clear();

    return this.inspectDocumentSummary();
  }

  closeDocument(): void {
    if (!this.active || !this.m) return;
    this.m.FPDF_CloseDocument(this.active.docPtr);
    this.free(this.active.memPtr);
    this.active = null;
    this.undoStack = [];
    this.redoStack = [];
    this.editedRectsByPage.clear();
    this.baselineRenderByPage.clear();
    this.renderCache.clear();
    this.loadedFontCache.clear();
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

    return {
      fileName,
      byteLength: currentBytes.byteLength,
      pageCount,
      hasDigitalSignature: signatures.length > 0,
      signatures,
      embeddedFonts: Array.from(fontMap.values()),
      scannedPages,
    };
  }

  inspectPage(pageIndex: number): PageInspection {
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
      let imageObjectCount = 0;
      let pathObjectCount = 0;

      for (let i = 0; i < objCount; i++) {
        const obj = m.FPDFPage_GetObject(page, i);
        const type = m.FPDFPageObj_GetType(obj);
        if (type === FPDF_PAGEOBJ_TEXT) {
          const text = this.getTextObjString(obj, textPage);
          if (!text.trim()) continue;
          const font = m.FPDFTextObj_GetFont(obj);
          const fontName = font ? this.getFontBaseName(font) : "Unknown";
          const fontFamily = font
            ? this.getFontFamilyName(font) || normalizeFontFamily(fontName)
            : "Unknown";
          const fontSize = this.getTextObjFontSize(obj);
          const fontWeight = font ? m.FPDFFont_GetWeight(font) || 400 : 400;
          const isEmbedded = font ? Boolean(m.FPDFFont_GetIsEmbedded(font)) : false;
          const isItalic = /italic|oblique/i.test(fontName);
          const bounds = this.getObjBounds(obj);
          const matrix = this.getObjMatrix(obj);
          const fillColor = this.getObjFillColor(obj);
          const isRtl = containsRtl(text);
          const hasUnicodeMapError = text.includes("\uFFFD");

          textObjects.push({
            id: `p${pageIndex}-o${i}`,
            objectIndex: i,
            pageIndex,
            text,
            fontName,
            fontFamily,
            fontSize,
            fontWeight,
            isItalic,
            isEmbedded,
            isSubset: /^[A-Z]{6}\+/.test(fontName),
            hasUnicodeMapError,
            isRtl,
            bounds,
            matrix,
            fillColor,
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
      const lines = groupTextObjectsIntoLines(pageIndex, textObjects);

      return {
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
        nonTextObjects,
      };
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDF_ClosePage(page);
    }
  }

  renderPage(pageIndex: number, scale = 1.5, opts?: { captureBaseline?: boolean }): RenderedPageBitmap {
    const cacheKey = `${pageIndex}@${scale.toFixed(2)}`;
    const cached = this.renderCache.get(cacheKey);
    if (cached && !opts?.captureBaseline) {
      return cached;
    }

    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const page = m.FPDF_LoadPage(docPtr, pageIndex);
    if (!page) {
      throw new Error(`Cannot render page ${pageIndex}.`);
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
          // Single native memcpy — ~30x faster than JS per-pixel loop!
          rgba = new Uint8ClampedArray(heap.subarray(bufPtr, bufPtr + rowBytes * height));
        } else {
          rgba = new Uint8ClampedArray(rowBytes * height);
          for (let y = 0; y < height; y++) {
            const srcStart = bufPtr + y * stride;
            rgba.set(heap.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
          }
        }
        const bitmap: RenderedPageBitmap = { pageIndex, width, height, scale, rgba };

        if (this.renderCache.size >= MAX_CACHED_RENDERS) {
          const oldest = this.renderCache.keys().next().value;
          if (oldest !== undefined) this.renderCache.delete(oldest);
        }
        this.renderCache.set(cacheKey, bitmap);

        if (opts?.captureBaseline && !this.baselineRenderByPage.has(cacheKey)) {
          this.baselineRenderByPage.set(cacheKey, {
            ...bitmap,
            rgba: new Uint8ClampedArray(bitmap.rgba),
          });
        }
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

  /**
   * True in-place text editing with 5-Tier Honest Font Resolution + HarfBuzz RTL shaping.
   */
  async editText(
    pageIndex: number,
    objectId: string,
    newText: string,
    options?: { preferredUserFontName?: string; baselineScale?: number },
  ): Promise<EditTextResult> {
    const m = this.ensureInit();
    const doc = this.ensureDoc();

    // Capture baseline bitmap before first mutation on this page for Before/After Diff!
    const diffScale = options?.baselineScale ?? 1.5;
    if (!this.baselineRenderByPage.has(`${pageIndex}@${diffScale.toFixed(2)}`)) {
      this.renderPage(pageIndex, diffScale, { captureBaseline: true });
    }

    const parsedIdx = Number(objectId.split("-o")[1]);
    if (!Number.isInteger(parsedIdx) || parsedIdx < 0) {
      throw new Error(`Invalid text objectId "${objectId}".`);
    }

    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    const textPage = m.FPDFText_LoadPage(page);

    try {
      const obj = m.FPDFPage_GetObject(page, parsedIdx);
      if (!obj || m.FPDFPageObj_GetType(obj) !== FPDF_PAGEOBJ_TEXT) {
        throw new Error(`Text object ${objectId} not found on page ${pageIndex}.`);
      }

      const previousText = this.getTextObjString(obj, textPage);
      const oldBounds = this.getObjBounds(obj);
      const oldMatrix = this.getObjMatrix(obj);
      const fillColor = this.getObjFillColor(obj);
      const fontSize = this.getTextObjFontSize(obj);
      const renderMode = m.FPDFTextObj_GetTextRenderMode(obj);
      const fontHandle = m.FPDFTextObj_GetFont(obj);
      const fontName = fontHandle ? this.getFontBaseName(fontHandle) : "Unknown";
      const fontFamily = fontHandle
        ? this.getFontFamilyName(fontHandle) || normalizeFontFamily(fontName)
        : "Unknown";
      const weight = fontHandle ? m.FPDFFont_GetWeight(fontHandle) || 400 : 400;
      const isEmbedded = fontHandle ? Boolean(m.FPDFFont_GetIsEmbedded(fontHandle)) : false;
      const embeddedBytes = fontHandle ? this.getEmbeddedFontBytes(fontHandle) : null;
      const isRtl = containsRtl(newText);
      const preferUrdu = containsUrdu(newText);

      // Probe PDFium glyph paths + widths against the font's .notdef sentinel whenever
      // the embedded font stream is missing a raw TTF cmap (standard for PDF CID subsets!)
      const pdfiumGlyphMissing: string[] = [];
      if (isEmbedded && fontHandle) {
        const wPtr = m.pdfium.wasmExports.malloc(4);
        try {
          const notdefGp = m.FPDFFont_GetGlyphPath(fontHandle, 0xffff, fontSize);
          const notdefSegs = notdefGp ? m.FPDFGlyphPath_CountGlyphSegments(notdefGp) : -1;
          m.FPDFFont_GetGlyphWidth(fontHandle, 0xffff, fontSize, wPtr);
          const notdefWidth = new Float32Array(this.heap.buffer, wPtr, 1)[0] ?? 0;

          for (const ch of Array.from(new Set(Array.from(newText)))) {
            if (/\s/.test(ch)) continue;
            const cp = ch.codePointAt(0)!;
            const ok = m.FPDFFont_GetGlyphWidth(fontHandle, cp, fontSize, wPtr);
            const w = new Float32Array(this.heap.buffer, wPtr, 1)[0] ?? 0;
            const gp = m.FPDFFont_GetGlyphPath(fontHandle, cp, fontSize);
            const segs = gp ? m.FPDFGlyphPath_CountGlyphSegments(gp) : -1;
            const matchesNotdef =
              notdefSegs >= 0 && segs === notdefSegs && Math.abs(w - notdefWidth) < 0.01;
            if (!ok || w <= 0 || segs <= 0 || matchesNotdef) {
              pdfiumGlyphMissing.push(ch);
            }
          }
        } finally {
          this.free(wPtr);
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
        preferredUserFontName: options?.preferredUserFontName,
      });

      // Shape Urdu/Arabic via BiDi + HarfBuzz WASM when RTL text is entered
      let textForPdfium = newText;
      let shapedWithHarfBuzz = false;
      if (isRtl) {
        const shapeResult = shapeRtlText(newText, resolved.replacementFontBytes ?? embeddedBytes ?? undefined);
        textForPdfium = shapeResult.visualJoinedText;
        shapedWithHarfBuzz = shapeResult.harfBuzzGlyphs.length > 0;
      }

      this.pushUndoSnapshot();

      let updatedBounds = oldBounds;
      if (resolved.report.tier === 1 && !resolved.replacementFontBytes && !isRtl) {
        // Tier 1: True in-place edit using the exact embedded PDF font!
        const u16Ptr = this.allocUtf16Le(textForPdfium);
        try {
          const ok = m.FPDFText_SetText(obj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on Tier 1 embedded font.");
        } finally {
          this.free(u16Ptr);
        }
        updatedBounds = this.getObjBounds(obj);
      } else if (resolved.replacementFontBytes) {
        // Tier 2-5 or RTL shaped edit: load full CID TrueType font & preserve exact matrix/size/color
        const fontKey = `${resolved.report.resolvedFontName}:${resolved.replacementFontBytes.byteLength}`;
        const loadedFont = this.loadFontIntoDoc(doc.docPtr, fontKey, resolved.replacementFontBytes);
        const newObj = m.FPDFPageObj_CreateTextObj(doc.docPtr, loadedFont, fontSize);
        if (!newObj) throw new Error("FPDFPageObj_CreateTextObj failed.");

        const u16Ptr = this.allocUtf16Le(textForPdfium);
        try {
          const ok = m.FPDFText_SetText(newObj, u16Ptr);
          if (!ok) throw new Error("FPDFText_SetText failed on replacement TrueType font.");
        } finally {
          this.free(u16Ptr);
        }

        m.FPDFPageObj_SetFillColor(newObj, fillColor.r, fillColor.g, fillColor.b, fillColor.a);
        if (renderMode >= 0) {
          m.FPDFTextObj_SetTextRenderMode(newObj, renderMode);
        }

        // Preserve exact matrix, right-aligning RTL edits to the original right edge!
        const finalMatrix: PdfMatrix = { ...oldMatrix };
        this.setObjMatrix(newObj, finalMatrix);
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
        // Fallback direct set if no replacement bytes registered
        const u16Ptr = this.allocUtf16Le(textForPdfium);
        try {
          m.FPDFText_SetText(obj, u16Ptr);
        } finally {
          this.free(u16Ptr);
        }
        updatedBounds = this.getObjBounds(obj);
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

      const saved = this.serializeActiveDoc();
      doc.currentBytes = saved;
      this.renderCache.clear();

      return {
        objectId,
        pageIndex,
        previousText,
        newText,
        fontReport: resolved.report,
        updatedBounds,
        shapedWithHarfBuzz,
      };
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDF_ClosePage(page);
    }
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
      throw new Error("No font binary available for overlay text. Register fallback fonts first.");
    }

    let textForPdfium = text;
    let shapedWithHarfBuzz = false;
    if (isRtl) {
      const shaped = shapeRtlText(text, resolved.replacementFontBytes);
      textForPdfium = shaped.visualJoinedText;
      shapedWithHarfBuzz = shaped.harfBuzzGlyphs.length > 0;
    }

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

      const saved = this.serializeActiveDoc();
      doc.currentBytes = saved;
      this.renderCache.clear();

      return {
        objectId: `p${pageIndex}-o${objIndex}`,
        pageIndex,
        previousText: "",
        newText: text,
        fontReport: resolved.report,
        updatedBounds: bounds,
        shapedWithHarfBuzz,
      };
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /** Move an image, shape, or text object by (dxPt, dyPt) in PDF points. */
  moveObject(pageIndex: number, objectIndex: number, dxPt: number, dyPt: number): PdfRect {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    this.pushUndoSnapshot();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const obj = m.FPDFPage_GetObject(page, objectIndex);
      if (!obj) throw new Error(`Object ${objectIndex} not found on page ${pageIndex}.`);
      m.FPDFPageObj_Transform(obj, 1, 0, 0, 1, dxPt, dyPt);
      m.FPDFPage_GenerateContent(page);
      const bounds = this.getObjBounds(obj);
      doc.currentBytes = this.serializeActiveDoc();
      this.renderCache.clear();
      return bounds;
    } finally {
      m.FPDF_ClosePage(page);
    }
  }

  /** Delete an image, vector shape, or text object cleanly from the page. */
  deleteObject(pageIndex: number, objectIndex: number): boolean {
    const m = this.ensureInit();
    const doc = this.ensureDoc();
    this.pushUndoSnapshot();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const obj = m.FPDFPage_GetObject(page, objectIndex);
      if (!obj) return false;
      const removed = Boolean(m.FPDFPage_RemoveObject(page, obj));
      if (removed) {
        m.FPDFPageObj_Destroy(obj);
        m.FPDFPage_GenerateContent(page);
        doc.currentBytes = this.serializeActiveDoc();
        this.renderCache.clear();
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
    this.pushUndoSnapshot();
    const page = m.FPDF_LoadPage(doc.docPtr, pageIndex);
    if (!page) throw new Error(`Page ${pageIndex} not found.`);
    try {
      const cur = m.FPDFPage_GetRotation(page);
      const steps = deltaDegrees / 90;
      const next = (cur + steps) % 4;
      m.FPDFPage_SetRotation(page, next);
      doc.currentBytes = this.serializeActiveDoc();
      this.renderCache.clear();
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
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async reorderPages(newOrder: number[]): Promise<DocumentInspection> {
    const doc = this.ensureDoc();
    this.pushUndoSnapshot();
    const src = await PDFDocument.load(doc.currentBytes);
    const dest = await PDFDocument.create();
    const copied = await dest.copyPages(src, newOrder);
    for (const p of copied) dest.addPage(p);
    const saved = await dest.save();
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async mergePdf(otherBytes: Uint8Array): Promise<DocumentInspection> {
    const doc = this.ensureDoc();
    this.pushUndoSnapshot();
    const base = await PDFDocument.load(doc.currentBytes);
    const extra = await PDFDocument.load(otherBytes);
    const indices = extra.getPageIndices();
    const copied = await base.copyPages(extra, indices);
    for (const p of copied) base.addPage(p);
    const saved = await base.save();
    this.reloadActiveFromBytes(saved);
    return this.inspectDocumentSummary();
  }

  async extractPages(pageIndices: number[]): Promise<Uint8Array> {
    const doc = this.ensureDoc();
    const src = await PDFDocument.load(doc.currentBytes);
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

  undo(): DocumentInspection {
    const doc = this.ensureDoc();
    const prev = this.undoStack.pop();
    if (!prev) throw new Error("Nothing to undo.");
    this.redoStack.push(new Uint8Array(doc.currentBytes));
    this.reloadActiveFromBytes(prev);
    return this.inspectDocumentSummary();
  }

  redo(): DocumentInspection {
    const doc = this.ensureDoc();
    const next = this.redoStack.pop();
    if (!next) throw new Error("Nothing to redo.");
    this.undoStack.push(new Uint8Array(doc.currentBytes));
    this.reloadActiveFromBytes(next);
    return this.inspectDocumentSummary();
  }

  // --- Save & Automated Before/After Pixel Diff ---

  saveDocument(): Uint8Array {
    const doc = this.ensureDoc();
    const bytes = this.serializeActiveDoc();
    doc.currentBytes = bytes;
    return new Uint8Array(bytes);
  }

  getBaselineBitmap(pageIndex: number, scale = 1.5): RenderedPageBitmap | null {
    return this.baselineRenderByPage.get(`${pageIndex}@${scale.toFixed(2)}`) ?? null;
  }

  computePageDiff(pageIndex: number, scale = 1.5): PixelDiffReport {
    const m = this.ensureInit();
    const { docPtr } = this.ensureDoc();
    const key = `${pageIndex}@${scale.toFixed(2)}`;
    const before = this.baselineRenderByPage.get(key);
    const after = this.renderPage(pageIndex, scale);

    if (!before) {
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
    return comparePageBitmapsOutsideRoi(before, after, heightPt, editedRects);
  }
}
