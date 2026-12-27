import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Check,
  ChevronLeft,
  ChevronRight,
  Command,
  Copy,
  Cpu,
  Download,
  FileOutput,
  FilePlus2,
  FileText,
  FolderOpen,
  Italic,
  Layers,
  Lock,
  Maximize2,
  Minus,
  Moon,
  MousePointer2,
  Move,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Trash2,
  Type,
  TypeOutline,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  LocalDraftStorageAdapter,
  PdfJutsuEngine,
  containsRtl,
  proposeSafeCopyFilename,
} from "@pdfjutsu/engine";
import type {
  DocumentInspection,
  EditTextOptions,
  EditablePageObject,
  EditableTextObject,
  EnginePerformanceMetrics,
  FallbackFontKey,
  FileAdapter,
  FontAdapter,
  FontMatchReport,
  PageInspection,
  PdfColor,
  PixelDiffReport,
  RenderedPageBitmap,
  StorageAdapter,
  TextLineGroup,
  TextParagraphGroup,
  TextSearchMatch,
} from "@pdfjutsu/shared";
import { BeforeAfterDiff } from "./BeforeAfterDiff.js";
import { CommandPalette, type CommandItem } from "./CommandPalette.js";
import { FontBadge } from "./FontBadge.js";
import { PdfGpuCanvas, type RenderBackend } from "./PdfGpuCanvas.js";
import {
  applyThemePreference,
  getResolvedTheme,
  readStoredTheme,
  toggleNextTheme,
  type ThemePreference,
} from "../theme.js";

export interface SampleDocumentDef {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  fileName: string;
  loadBytes: () => Promise<Uint8Array>;
}

export interface StudioWorkspaceProps {
  fileAdapter?: FileAdapter;
  fontAdapter?: FontAdapter;
  storageAdapter?: StorageAdapter;
  wasmBinary?: ArrayBuffer;
  samples?: SampleDocumentDef[];
  /** Optional map of fallback font URLs (e.g. '/fonts/LiberationSans-Regular.ttf') loaded offline from local origin/bundle */
  fallbackFontUrls?: Partial<Record<"sans" | "sans-bold" | "serif" | "serif-bold" | "mono" | "arabic" | "urdu", string>>;
  /** Optional initial PDF bytes to open immediately (e.g. opened from desktop file association or extension tab) */
  initialDocument?: { fileName: string; bytes: Uint8Array; filePath?: string } | null;
  onBackHome?: () => void;
  platformLabel?: string;
}

const DEFAULT_FALLBACK_META: Record<
  "sans" | "sans-bold" | "serif" | "serif-bold" | "mono" | "arabic" | "urdu",
  { name: string; family: string; weight: number }
> = {
  sans: { name: "Liberation Sans", family: "Liberation Sans", weight: 400 },
  "sans-bold": { name: "Liberation Sans Bold", family: "Liberation Sans", weight: 700 },
  serif: { name: "Liberation Serif", family: "Liberation Serif", weight: 400 },
  "serif-bold": { name: "Liberation Serif Bold", family: "Liberation Serif", weight: 700 },
  mono: { name: "Liberation Mono", family: "Liberation Mono", weight: 400 },
  arabic: { name: "Noto Naskh Arabic", family: "Noto Naskh Arabic", weight: 400 },
  urdu: { name: "Noto Nastaliq Urdu", family: "Noto Nastaliq Urdu", weight: 400 },
};

const QUICK_COLOR_SWATCHES = ["#111113", "#ffffff", "#475569", "#1d4ed8", "#15803d", "#c83223"] as const;
const BUNDLED_FONT_CHOICES: Array<{ key: FallbackFontKey; label: string }> = [
  { key: "sans", label: "Liberation Sans" },
  { key: "serif", label: "Liberation Serif" },
  { key: "mono", label: "Liberation Mono" },
  { key: "arabic", label: "Noto Naskh Arabic" },
  { key: "urdu", label: "Noto Nastaliq Urdu" },
];
const MAX_LOCAL_DRAFTS = 5;
const MAX_AUTOSAVE_DRAFT_BYTES = 25 * 1024 * 1024;

interface PageThumbnailItemProps {
  idx: number;
  pageCount: number;
  active: boolean;
  docVersion: number;
  thumbUrl?: string;
  onRequestThumb: (idx: number) => void;
  onGoToPage: (idx: number) => void;
  onReorder: (idx: number, delta: -1 | 1) => void;
  onExtract: (idx: number) => void;
  onDelete: (idx: number) => void;
}

const PageThumbnailItem: React.FC<PageThumbnailItemProps> = React.memo(({
  idx,
  pageCount,
  active,
  docVersion,
  thumbUrl,
  onRequestThumb,
  onGoToPage,
  onReorder,
  onExtract,
  onDelete,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (thumbUrl) return;
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      onRequestThumb(idx);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onRequestThumb(idx);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [idx, docVersion, thumbUrl, onRequestThumb]);

  return (
    <div
      ref={hostRef}
      style={{
        border: active ? "1.5px solid var(--accent)" : "1px solid var(--border-hairline)",
        borderRadius: "var(--radius-sm)",
        padding: 8,
        background: active ? "var(--bg-elevated)" : "var(--bg-canvas)",
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <button
        type="button"
        style={{ padding: 0, border: 0, background: "transparent", cursor: "pointer", width: "100%" }}
        onClick={() => onGoToPage(idx)}
        aria-label={`Go to page ${idx + 1}`}
      >
        <div className="pj-thumb-frame">
          {thumbUrl ? (
            <img src={thumbUrl} alt={`Page ${idx + 1} preview`} />
          ) : (
            <span className="pj-mono">Page {idx + 1}</span>
          )}
        </div>
      </button>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <span className="pj-mono" style={{ fontSize: "0.72rem", fontWeight: 600 }}>
          {idx + 1}
        </span>
        <div style={{ display: "flex", gap: 1 }}>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 24, height: 24 }}
            disabled={idx === 0}
            aria-label={`Move page ${idx + 1} up`}
            onClick={() => onReorder(idx, -1)}
          >
            <ArrowUp size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 24, height: 24 }}
            disabled={idx === pageCount - 1}
            aria-label={`Move page ${idx + 1} down`}
            onClick={() => onReorder(idx, 1)}
          >
            <ArrowDown size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 24, height: 24 }}
            aria-label={`Extract page ${idx + 1}`}
            title="Extract page as standalone PDF"
            onClick={() => onExtract(idx)}
          >
            <FileOutput size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 24, height: 24 }}
            disabled={pageCount <= 1}
            aria-label={`Delete page ${idx + 1}`}
            onClick={() => onDelete(idx)}
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
});

function getBackingScale(displayScale: number): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const factor = Math.min(Math.max(dpr, 1.75), 2.5);
  return Number((displayScale * factor).toFixed(2));
}

function pdfColorToHex(c: PdfColor): string {
  const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`;
}

function hexToPdfColor(hex: string, alpha = 255): PdfColor {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return { r: 17, g: 17, b: 19, a: alpha };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
    a: alpha,
  };
}

function makeDraftId(fileName: string): string {
  const slug = fileName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `draft-${slug || "document"}`;
}

function bitmapToDataUrl(bitmap: RenderedPageBitmap): string | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = bitmap.width;
  c.height = bitmap.height;
  const ctx = c.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const img = new ImageData(
    new Uint8ClampedArray(bitmap.rgba.buffer as ArrayBuffer, bitmap.rgba.byteOffset, bitmap.rgba.byteLength),
    bitmap.width,
    bitmap.height,
  );
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

function formatBackendLabel(backend: RenderBackend): string {
  if (backend === "webgl2") return "WebGL2 GPU";
  if (backend === "webgl") return "WebGL GPU";
  return "Canvas 2D";
}

function downloadBlob(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

interface InlineTextEditorProps {
  selectedLine: TextLineGroup;
  selectedObj: EditableTextObject;
  paragraph: TextParagraphGroup | null;
  editScope: "line" | "paragraph";
  onEditScopeChange: (scope: "line" | "paragraph") => void;
  pageIndex: number;
  pageHeightPt: number;
  displayWidth: number;
  displayHeight: number;
  scale: number;
  userFonts: Array<{ name: string; family: string }>;
  selectedUserFont: string;
  onSelectUserFont: (name: string) => void;
  onUploadFontClick: () => void;
  onPreviewFont: (
    lineId: string,
    draftText: string,
    opts?: {
      preferredUserFontName?: string;
      preferredFallbackKey?: FallbackFontKey;
      bold?: boolean;
      italic?: boolean;
    },
  ) => Promise<FontMatchReport | null>;
  onNudge: (dxPt: number, dyPt: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCancel: () => void;
  onApply: (newText: string, opts?: EditTextOptions) => void;
  onApplyParagraph: (newText: string, opts?: EditTextOptions) => void;
  onDragDelta?: (dxPx: number, dyPx: number) => void;
  onDragEnd?: (dxPx: number, dyPx: number) => void;
}

const InlineTextEditor: React.FC<InlineTextEditorProps> = React.memo(({
  selectedLine,
  selectedObj,
  paragraph,
  editScope,
  onEditScopeChange,
  pageIndex,
  pageHeightPt,
  displayWidth,
  displayHeight,
  scale,
  userFonts,
  selectedUserFont,
  onSelectUserFont,
  onUploadFontClick,
  onPreviewFont,
  onNudge,
  onDuplicate,
  onDelete,
  onCancel,
  onApply,
  onApplyParagraph,
  onDragDelta,
  onDragEnd,
}) => {
  const computeOrigBold = (o: EditableTextObject) =>
    (o.fontWeight ?? 400) >= 600 || /bold|black|heavy/i.test(o.fontName) || o.renderMode === 2;
  const computeOrigItalic = (o: EditableTextObject) => Boolean(o.isItalic || o.isSyntheticItalic);
  const computeOrigOutline = (o: EditableTextObject) => o.renderMode === 1;
  const computeOrigOpacity = (o: EditableTextObject) =>
    Math.max(10, Math.min(100, Math.round(((o.fillColor.a ?? 255) / 255) * 100)));
  const computeOrigScalePct = (o: EditableTextObject) =>
    Math.max(75, Math.min(130, Math.round((o.horizontalScale ?? 1) * 100)));
  const computeOrigAngle = (o: EditableTextObject) => Math.round(o.rotationDeg ?? 0);

  const activeSourceText = editScope === "paragraph" && paragraph ? paragraph.text : selectedLine.text;
  const activeBounds = editScope === "paragraph" && paragraph ? paragraph.bounds : selectedLine.bounds;

  const [draftText, setDraftText] = useState(activeSourceText);
  const [fontChoice, setFontChoice] = useState(() => (selectedUserFont ? `user:${selectedUserFont}` : ""));
  const [draftSize, setDraftSize] = useState(() =>
    Number(Math.max(4, Math.min(144, selectedObj.fontSize || 12)).toFixed(1)),
  );
  const [draftColor, setDraftColor] = useState(() => pdfColorToHex(selectedObj.fillColor));
  const [draftOpacity, setDraftOpacity] = useState(() => computeOrigOpacity(selectedObj));
  const [draftBold, setDraftBold] = useState(() => computeOrigBold(selectedObj));
  const [draftItalic, setDraftItalic] = useState(() => computeOrigItalic(selectedObj));
  const [draftOutline, setDraftOutline] = useState(() => computeOrigOutline(selectedObj));
  const [draftScalePct, setDraftScalePct] = useState(() => computeOrigScalePct(selectedObj));
  const [draftAngle, setDraftAngle] = useState(() => computeOrigAngle(selectedObj));
  const [liveReport, setLiveReport] = useState<FontMatchReport | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraftText(editScope === "paragraph" && paragraph ? paragraph.text : selectedLine.text);
  }, [selectedLine.id, editScope, paragraph?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFontChoice(selectedUserFont ? `user:${selectedUserFont}` : "");
    setDraftSize(Number(Math.max(4, Math.min(144, selectedObj.fontSize || 12)).toFixed(1)));
    setDraftColor(pdfColorToHex(selectedObj.fillColor));
    setDraftOpacity(computeOrigOpacity(selectedObj));
    setDraftBold(computeOrigBold(selectedObj));
    setDraftItalic(computeOrigItalic(selectedObj));
    setDraftOutline(computeOrigOutline(selectedObj));
    setDraftScalePct(computeOrigScalePct(selectedObj));
    setDraftAngle(computeOrigAngle(selectedObj));
    setLiveReport(null);
  }, [selectedLine.id, selectedObj]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-select newly uploaded custom font immediately while editor stays open
  useEffect(() => {
    if (selectedUserFont) {
      setFontChoice(`user:${selectedUserFont}`);
    }
  }, [selectedUserFont]);

  // Dynamic spacious editor width scaled to the clicked line/paragraph box
  const boxWidthPx = (activeBounds.right - activeBounds.left) * scale;
  const editorWidth = Math.max(460, Math.min(620, Math.round(boxWidthPx + 48)));

  // Auto-resize textarea height between 72px and 200px so long lines/paragraphs wrap cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextH = Math.max(72, Math.min(200, el.scrollHeight + 2));
    el.style.height = `${nextH}px`;
  }, [draftText, editorWidth, selectedLine.id, editScope]);

  // Debounced live glyph coverage & font match preview
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const cleaned = draftText.replace(/\r?\n+/g, " ");
      if (!cleaned.trim()) {
        if (active) setLiveReport(null);
        return;
      }
      const preferredUserFontName = fontChoice.startsWith("user:") ? fontChoice.slice(5) : undefined;
      const preferredFallbackKey = fontChoice.startsWith("fallback:")
        ? (fontChoice.slice(9) as FallbackFontKey)
        : undefined;
      void onPreviewFont(selectedLine.id, cleaned, {
        preferredUserFontName,
        preferredFallbackKey,
        bold: draftBold,
        italic: draftItalic,
      }).then((report) => {
        if (active && report) setLiveReport(report);
      });
    }, 140);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [draftText, selectedLine.id, pageIndex, fontChoice, draftBold, draftItalic, onPreviewFont]);

  const activeDraftIsRtl = containsRtl(draftText);

  const origSize = Number((selectedObj.fontSize || 12).toFixed(1));
  const origColor = pdfColorToHex(selectedObj.fillColor);
  const origOpacity = computeOrigOpacity(selectedObj);
  const origBold = computeOrigBold(selectedObj);
  const origItalic = computeOrigItalic(selectedObj);
  const origOutline = computeOrigOutline(selectedObj);
  const origScalePct = computeOrigScalePct(selectedObj);
  const origAngle = computeOrigAngle(selectedObj);

  const handleReset = () => {
    setDraftText(activeSourceText);
    setFontChoice("");
    onSelectUserFont("");
    setDraftSize(Math.max(4, Math.min(144, origSize)));
    setDraftColor(origColor);
    setDraftOpacity(origOpacity);
    setDraftBold(origBold);
    setDraftItalic(origItalic);
    setDraftOutline(origOutline);
    setDraftScalePct(origScalePct);
    setDraftAngle(origAngle);
  };

  const triggerApply = () => {
    const cleanedText = draftText.replace(/\r?\n+/g, " ");
    const opts: EditTextOptions = {};
    if (fontChoice.startsWith("user:")) {
      opts.preferredUserFontName = fontChoice.slice(5);
    } else if (fontChoice.startsWith("fallback:")) {
      opts.preferredFallbackKey = fontChoice.slice(9) as FallbackFontKey;
    }
    if (Math.abs(draftSize - origSize) > 0.2) {
      opts.fontSize = draftSize;
    }
    if (draftColor.toLowerCase() !== origColor.toLowerCase() || draftOpacity !== origOpacity) {
      const alpha = Math.max(0, Math.min(255, Math.round((draftOpacity / 100) * 255)));
      opts.fillColor = hexToPdfColor(draftColor, alpha);
    }
    if (draftBold !== origBold) {
      opts.bold = draftBold;
    }
    if (draftItalic !== origItalic) {
      opts.italic = draftItalic;
    }
    if (draftOutline !== origOutline) {
      opts.renderMode = draftOutline ? 1 : draftBold ? 2 : 0;
    }
    if (draftScalePct !== origScalePct) {
      opts.horizontalScale = Number((draftScalePct / 100).toFixed(3));
    }
    if (draftAngle !== origAngle) {
      opts.rotationDeg = draftAngle;
    }
    if (editScope === "paragraph" && paragraph) {
      onApplyParagraph(cleanedText, Object.keys(opts).length > 0 ? opts : undefined);
    } else {
      onApply(cleanedText, Object.keys(opts).length > 0 ? opts : undefined);
    }
  };

  // Smart positioning: clamp comfortably inside viewport & flip above text box near bottom
  const clampedWidth = Math.min(editorWidth, Math.max(296, displayWidth - 16));
  const belowTop = (pageHeightPt - activeBounds.bottom) * scale + 8;
  const approxHeight = 304;
  const shouldFlipAbove =
    belowTop + approxHeight > displayHeight && (pageHeightPt - activeBounds.top) * scale > approxHeight;
  const topPx = shouldFlipAbove
    ? Math.max(8, (pageHeightPt - activeBounds.top) * scale - approxHeight - 8)
    : Math.max(8, Math.min(Math.max(8, displayHeight - 240), belowTop));
  const leftPx = Math.max(8, Math.min(Math.max(8, displayWidth - clampedWidth - 8), activeBounds.left * scale));

  return (
    <div
      className="pj-inline-editor"
      data-testid="inline-text-editor"
      style={{ left: leftPx, top: topPx, width: editorWidth }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header: Drag handle, scope toggle, coordinates, case transforms, reset & char count */}
      <div className="pj-inline-header">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0, flexWrap: "wrap" }}>
          <button
            type="button"
            className="pj-mini-btn"
            style={{ cursor: "grab" }}
            aria-label="Drag to reposition text"
            title="Drag to move on page"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              dragStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragStartRef.current) return;
              onDragDelta?.(e.clientX - dragStartRef.current.x, e.clientY - dragStartRef.current.y);
            }}
            onPointerUp={(e) => {
              if (!dragStartRef.current) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              dragStartRef.current = null;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              onDragEnd?.(dx, dy);
            }}
          >
            <Move size={11} aria-hidden="true" />
            <span>Move</span>
          </button>
          {paragraph && paragraph.lineIds.length > 1 && (
            <div className="pj-scope-toggle" role="group" aria-label="Edit scope">
              <button
                type="button"
                className="pj-scope-btn"
                data-testid="scope-line-btn"
                aria-pressed={editScope === "line"}
                onClick={() => onEditScopeChange("line")}
              >
                Line
              </button>
              <button
                type="button"
                className="pj-scope-btn"
                data-testid="scope-paragraph-btn"
                aria-pressed={editScope === "paragraph"}
                onClick={() => onEditScopeChange("paragraph")}
                title="Edit and rewrap all lines in this paragraph"
              >
                Paragraph ({paragraph.lineIds.length} lines · reflow)
              </button>
            </div>
          )}
          <span className="pj-mono pj-inline-coords">
            {Math.round(activeBounds.left)}, {Math.round(activeBounds.bottom)} pt
            {selectedLine.objectIds.length > 1 && editScope === "line"
              ? ` · ${selectedLine.objectIds.length} spans`
              : ""}
          </span>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className="pj-mini-btn pj-mono"
            title="Convert to UPPERCASE"
            onClick={() => setDraftText((t) => t.toUpperCase())}
          >
            AA
          </button>
          <button
            type="button"
            className="pj-mini-btn pj-mono"
            title="Convert to lowercase"
            onClick={() => setDraftText((t) => t.toLowerCase())}
          >
            aa
          </button>
          <button
            type="button"
            className="pj-mini-btn pj-mono"
            title="Convert to Title Case"
            onClick={() =>
              setDraftText((t) =>
                t.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()),
              )
            }
          >
            Aa
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 22 }}
            aria-label="Reset changes"
            title="Reset text and style"
            onClick={handleReset}
          >
            <RotateCcw size={11} aria-hidden="true" />
          </button>
          <span className="pj-mono pj-inline-coords">{draftText.length} ch</span>
        </div>
      </div>

      {/* Unreliable Extraction Prompt */}
      {!selectedLine.extractionReliable && (
        <div className="pj-inline-unreliable" role="note" data-testid="unreliable-extraction-note">
          <AlertTriangle size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            {selectedLine.extractionNote ||
              "Text extraction is unreliable on this line. View the original line above and type your replacement."}
          </span>
        </div>
      )}

      {/* Spacious Resizable Multi-Line Textarea */}
      <textarea
        ref={textareaRef}
        autoFocus
        rows={editScope === "paragraph" ? 4 : 3}
        dir={activeDraftIsRtl || selectedLine.isRtl ? "rtl" : "ltr"}
        className="pj-inline-textarea"
        data-testid="inline-text-input"
        value={draftText}
        onChange={(e) => setDraftText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (!e.shiftKey || e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            triggerApply();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
      />

      {/* Row 1: Font Family, Upload, Size Stepper & Bold/Italic/Outline */}
      <div className="pj-editor-row">
        <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1, minWidth: 160 }}>
          <select
            className="pj-select"
            aria-label="Font family"
            value={fontChoice}
            onChange={(e) => {
              const val = e.target.value;
              setFontChoice(val);
              onSelectUserFont(val.startsWith("user:") ? val.slice(5) : "");
            }}
          >
            <option value="">Original ({selectedObj.fontFamily || selectedObj.fontName})</option>
            <optgroup label="Bundled offline fonts">
              {BUNDLED_FONT_CHOICES.map((f) => (
                <option key={f.key} value={`fallback:${f.key}`}>
                  {f.label}
                </option>
              ))}
            </optgroup>
            {userFonts.length > 0 && (
              <optgroup label="Uploaded fonts">
                {userFonts.map((uf) => (
                  <option key={uf.name} value={`user:${uf.name}`}>
                    {uf.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 26, height: 26, border: "1px solid var(--border-hairline)", background: "var(--bg-elevated)", flexShrink: 0 }}
            aria-label="Upload custom font"
            title="Upload custom .ttf / .otf font"
            onClick={onUploadFontClick}
          >
            <Upload size={12} aria-hidden="true" />
          </button>
        </div>

        <div className="pj-stepper">
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 24 }}
            aria-label="Decrease font size"
            title="Decrease size (Shift = 5pt)"
            onClick={(e) => setDraftSize((s) => Number(Math.max(4, s - (e.shiftKey ? 5 : 1)).toFixed(1)))}
          >
            <Minus size={11} aria-hidden="true" />
          </button>
          <input
            type="number"
            className="pj-mono pj-size-input"
            aria-label="Font size in points"
            min={4}
            max={144}
            step={0.5}
            value={draftSize}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v)) {
                setDraftSize(Math.max(4, Math.min(144, v)));
              }
            }}
          />
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 24 }}
            aria-label="Increase font size"
            title="Increase size (Shift = 5pt)"
            onClick={(e) => setDraftSize((s) => Number(Math.min(144, s + (e.shiftKey ? 5 : 1)).toFixed(1)))}
          >
            <Plus size={11} aria-hidden="true" />
          </button>
        </div>

        <div className="pj-seg-group" role="group" aria-label="Text style">
          <button
            type="button"
            className="pj-seg-btn"
            aria-pressed={draftBold}
            aria-label="Toggle bold"
            title="Bold"
            onClick={() => setDraftBold((v) => !v)}
          >
            <Bold size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-seg-btn"
            aria-pressed={draftItalic}
            aria-label="Toggle italic"
            title="Italic"
            onClick={() => setDraftItalic((v) => !v)}
          >
            <Italic size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-seg-btn"
            aria-pressed={draftOutline}
            aria-label="Toggle outline stroke"
            title="Outline text"
            onClick={() => setDraftOutline((v) => !v)}
          >
            <TypeOutline size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Row 2: Color Swatches, Picker, Hex & Opacity */}
      <div className="pj-editor-row">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          {QUICK_COLOR_SWATCHES.map((sw) => (
            <button
              key={sw}
              type="button"
              className="pj-swatch"
              data-active={draftColor.toLowerCase() === sw ? "true" : "false"}
              aria-label={`Set text color ${sw}`}
              style={{
                background: sw,
                borderColor: sw === "#ffffff" ? "var(--border-strong)" : "rgba(128, 128, 128, 0.32)",
              }}
              onClick={() => setDraftColor(sw)}
            />
          ))}
          <label className="pj-color-wheel" title="Custom color">
            <input
              type="color"
              value={draftColor}
              onChange={(e) => setDraftColor(e.target.value)}
              aria-label="Pick custom text color"
            />
          </label>
          <span className="pj-mono pj-inline-coords" style={{ minWidth: 52 }}>
            {draftColor.toUpperCase()}
          </span>
        </div>

        <label className="pj-slider-field" title="Text opacity">
          <span className="pj-field-label">Opacity</span>
          <input
            type="range"
            className="pj-range"
            min={10}
            max={100}
            step={5}
            value={draftOpacity}
            aria-label="Text opacity percentage"
            onChange={(e) => setDraftOpacity(Number(e.target.value))}
          />
          <span className="pj-mono pj-field-val">{draftOpacity}%</span>
        </label>
      </div>

      {/* Row 3: Width Scale, Rotation Angle, Nudge, Duplicate & Delete */}
      <div className="pj-editor-row">
        <label className="pj-slider-field" title="Horizontal width scale (double-click readout to reset)">
          <span className="pj-field-label">Width</span>
          <input
            type="range"
            className="pj-range"
            min={75}
            max={130}
            step={5}
            value={draftScalePct}
            aria-label="Horizontal width scale percentage"
            onChange={(e) => setDraftScalePct(Number(e.target.value))}
          />
          <span
            className="pj-mono pj-field-val"
            style={{ cursor: "pointer" }}
            title="Double-click to reset to 100%"
            onDoubleClick={() => setDraftScalePct(100)}
          >
            {draftScalePct}%
          </span>
        </label>

        <div className="pj-stepper" title="Rotation angle (Shift = 1°, click value to reset)">
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 20, height: 22 }}
            aria-label="Rotate counter-clockwise"
            onClick={(e) => setDraftAngle((a) => Math.max(-180, a - (e.shiftKey ? 1 : 15)))}
          >
            <Minus size={10} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-mono pj-angle-btn"
            aria-label="Reset rotation angle"
            title="Click to reset to 0°"
            onClick={() => setDraftAngle(0)}
          >
            {draftAngle}°
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 20, height: 22 }}
            aria-label="Rotate clockwise"
            onClick={(e) => setDraftAngle((a) => Math.min(180, a + (e.shiftKey ? 1 : 15)))}
          >
            <Plus size={10} aria-hidden="true" />
          </button>
        </div>

        <span className="pj-vdiv" aria-hidden="true" />

        <div className="pj-nudge-group">
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 22 }}
            aria-label="Nudge left"
            title="Nudge left (Shift = 10pt)"
            onClick={(e) => onNudge(e.shiftKey ? -10 : -2, 0)}
          >
            <ArrowLeft size={11} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 22 }}
            aria-label="Nudge up"
            title="Nudge up (Shift = 10pt)"
            onClick={(e) => onNudge(0, e.shiftKey ? 10 : 2)}
          >
            <ArrowUp size={11} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 22 }}
            aria-label="Nudge down"
            title="Nudge down (Shift = 10pt)"
            onClick={(e) => onNudge(0, e.shiftKey ? -10 : -2)}
          >
            <ArrowDown size={11} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 22, height: 22 }}
            aria-label="Nudge right"
            title="Nudge right (Shift = 10pt)"
            onClick={(e) => onNudge(e.shiftKey ? 10 : 2, 0)}
          >
            <ArrowRight size={11} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className="pj-icon-btn"
          style={{ width: 24, height: 24 }}
          aria-label="Duplicate text object"
          title="Duplicate text below"
          onClick={onDuplicate}
        >
          <Copy size={12} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="pj-icon-btn pj-danger-icon-btn"
          style={{ width: 24, height: 24 }}
          aria-label="Delete text object"
          title="Delete text"
          onClick={onDelete}
        >
          <Trash2 size={12} aria-hidden="true" />
        </button>
      </div>

      {/* Footer: Live Font Match Badge + Cancel / Apply */}
      <div className="pj-editor-footer">
        <div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
          <FontBadge
            compact
            fontName={selectedObj.fontFamily || selectedObj.fontName}
            fontSizePt={draftSize}
            isEmbedded={selectedObj.isEmbedded}
            isSubset={selectedObj.isSubset}
            lastReport={liveReport}
            onUploadFontClick={onUploadFontClick}
          />
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="pj-btn pj-btn-ghost"
            style={{ minHeight: 28, padding: "0 9px", fontSize: "0.76rem" }}
            title="Esc"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pj-btn pj-btn-primary"
            data-testid="apply-edit-btn"
            style={{ minHeight: 28, padding: "0 14px", fontSize: "0.76rem" }}
            title="Enter"
            onClick={triggerApply}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
});

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  fileAdapter,
  fontAdapter,
  storageAdapter,
  wasmBinary,
  samples = [],
  fallbackFontUrls,
  initialDocument,
  onBackHome,
  platformLabel = "Web Studio",
}) => {
  const storage = useMemo(() => storageAdapter ?? new LocalDraftStorageAdapter(), [storageAdapter]);
  const engineRef = useRef<PdfJutsuEngine | null>(null);
  const viewportRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const signedDialogRef = useRef<HTMLDialogElement | null>(null);
  const passwordDialogRef = useRef<HTMLDialogElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const draftTimerRef = useRef<number | null>(null);
  const zoomRenderTimerRef = useRef<number | null>(null);
  const [pageJumpDraft, setPageJumpDraft] = useState("1");
  const [pendingLockedDoc, setPendingLockedDoc] = useState<{
    bytes: Uint8Array;
    fileName: string;
    filePath?: string;
  } | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    typeof window !== "undefined" ? readStoredTheme() : "system",
  );
  const [engineReady, setEngineReady] = useState(false);
  const [renderBackend, setRenderBackend] = useState<RenderBackend>("webgl2");
  const [perfMetrics, setPerfMetrics] = useState<EnginePerformanceMetrics | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>("Initializing local PDFium WASM engine...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [allowSignedEdit, setAllowSignedEdit] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const [docInfo, setDocInfo] = useState<DocumentInspection | null>(null);
  const [docPath, setDocPath] = useState<string | undefined>(undefined);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageInfo, setPageInfo] = useState<PageInspection | null>(null);
  const [bitmap, setBitmap] = useState<RenderedPageBitmap | null>(null);
  const [scale, setScale] = useState(1.25);

  const [toolMode, setToolMode] = useState<"edit" | "add-text">("edit");
  const [selectedLine, setSelectedLine] = useState<TextLineGroup | null>(null);
  const [editScope, setEditScope] = useState<"line" | "paragraph">("line");
  const [selectedNonText, setSelectedNonText] = useState<EditablePageObject | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
  const nonTextDragStartRef = useRef<{ x: number; y: number } | null>(null);

  const selectedObj = useMemo<EditableTextObject | null>(() => {
    if (!selectedLine || !pageInfo) return null;
    const objSet = new Set(selectedLine.objectIds);
    const matching = pageInfo.textObjects.filter((o) => objSet.has(o.id));
    if (matching.length === 0) return null;
    return (
      [...matching].sort((a, b) => {
        const aHas = a.fontName && a.fontName !== "Unknown" ? 1 : 0;
        const bHas = b.fontName && b.fontName !== "Unknown" ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        return b.text.trim().length - a.text.trim().length;
      })[0] ?? null
    );
  }, [selectedLine, pageInfo]);

  const selectedParagraph = useMemo<TextParagraphGroup | null>(() => {
    if (!selectedLine || !pageInfo) return null;
    const para = pageInfo.paragraphs.find((p) => p.id === selectedLine.paragraphId) ?? null;
    if (!para || para.lineIds.length <= 1) return null;
    const canEditPara =
      para.editable !== false || (allowSignedEdit && para.disabledCode === "DIGITALLY_SIGNED");
    return canEditPara ? para : null;
  }, [selectedLine, pageInfo, allowSignedEdit]);

  const [lastFontReport, setLastFontReport] = useState<FontMatchReport | null>(null);
  const [lastEditedFontSize, setLastEditedFontSize] = useState<number>(12);
  const [selectedUserFont, setSelectedUserFont] = useState<string>("");
  const [userFonts, setUserFonts] = useState<Array<{ name: string; family: string }>>([]);

  const [showRail, setShowRail] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [diffReport, setDiffReport] = useState<PixelDiffReport | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<Array<{ docId: string; meta: Record<string, unknown> }>>([]);

  // Thumbnails (lazy, invalidated on docVersion change)
  const [docVersion, setDocVersion] = useState(0);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  // In-document local search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<TextSearchMatch[]>([]);
  const [searchActiveIdx, setSearchActiveIdx] = useState(0);

  const notify = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  useEffect(() => {
    applyThemePreference(themePref);
  }, [themePref]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsavedChanges]);

  // Initialize local PDFium + HarfBuzz WASM engine & offline Tier 4 fonts
  useEffect(() => {
    let cancelled = false;
    const engine = new PdfJutsuEngine({ wasmBinary, fontAdapter, storageAdapter: storage });
    engineRef.current = engine;

    (async () => {
      try {
        await engine.init();
        if (fallbackFontUrls) {
          await Promise.all(
            Object.entries(fallbackFontUrls).map(async ([key, url]) => {
              if (!url) return;
              try {
                const res = await fetch(url);
                if (!res.ok) return;
                const buf = new Uint8Array(await res.arrayBuffer());
                const meta = DEFAULT_FALLBACK_META[key as keyof typeof DEFAULT_FALLBACK_META];
                if (meta && buf.byteLength > 0) {
                  engine.registerFallbackFont(key, {
                    name: meta.name,
                    family: meta.family,
                    weight: meta.weight,
                    italic: false,
                    bytes: buf,
                  });
                }
              } catch {
                // Skip optional missing fallback font cleanly
              }
            }),
          );
        }
        const drafts = await storage.listDrafts().catch(() => []);
        if (!cancelled) {
          setSavedDrafts(drafts);
          setEngineReady(true);
          setBusyLabel(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to initialize PDFium WASM engine.");
          setBusyLabel(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      engine.closeDocument();
    };
  }, [wasmBinary, fontAdapter, storage, fallbackFontUrls]);

  const scheduleLocalDraft = useCallback(
    (fileName: string, pageCount: number, byteLengthHint = 0) => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      if (byteLengthHint > MAX_AUTOSAVE_DRAFT_BYTES) return;
      const docId = makeDraftId(fileName);
      draftTimerRef.current = window.setTimeout(() => {
        draftTimerRef.current = null;
        const engine = engineRef.current;
        if (!engine) return;
        try {
          const bytes = engine.saveDocument();
          if (bytes.byteLength > MAX_AUTOSAVE_DRAFT_BYTES) return;
          void storage
            .saveDraft(docId, bytes, { fileName, pageCount })
            .then(() => storage.listDrafts())
            .then(async (drafts) => {
              if (drafts.length > MAX_LOCAL_DRAFTS) {
                for (const stale of drafts.slice(MAX_LOCAL_DRAFTS)) {
                  await storage.deleteDraft(stale.docId).catch(() => {});
                }
                setSavedDrafts(drafts.slice(0, MAX_LOCAL_DRAFTS));
              } else {
                setSavedDrafts(drafts);
              }
            })
            .catch(() => {});
        } catch {
          // Ignore draft serialization failure if doc was closed
        }
      }, 700);
    },
    [storage],
  );

  // Clean up debounce timers on unmount
  useEffect(() => {
    return () => {
      if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
      if (zoomRenderTimerRef.current !== null) window.clearTimeout(zoomRenderTimerRef.current);
    };
  }, []);

  // Keep bottom page-jump input synced with current pageIndex
  useEffect(() => {
    setPageJumpDraft(String(pageIndex + 1));
  }, [pageIndex]);

  const refreshPageView = useCallback(
    (targetPage: number, targetScale: number, captureBaseline = false): PageInspection | null => {
      const engine = engineRef.current;
      if (!engine) return null;
      const pInfo = engine.inspectPage(targetPage);
      const renderScale = getBackingScale(targetScale);
      const bmp = engine.renderPage(targetPage, renderScale, { captureBaseline });
      setPageInfo(pInfo);
      setBitmap(bmp);
      setPerfMetrics(engine.getPerformanceMetrics());
      setCanUndo(engine.canUndo());
      setCanRedo(engine.canRedo());
      return pInfo;
    },
    [],
  );

  // Viewport-driven thumbnail request using dedicated non-polluting thumbnailCache
  const requestThumbnail = useCallback((idx: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    window.setTimeout(() => {
      if (!engineRef.current) return;
      try {
        const bmp = engineRef.current.renderThumbnail(idx, 0.22);
        const url = bitmapToDataUrl(bmp);
        if (url) {
          setThumbnails((prev) => (prev[idx] === url ? prev : { ...prev, [idx]: url }));
        }
      } catch {
        // Ignore single thumbnail error
      }
    }, 0);
  }, []);

  // Idle adjacent-page prefetch so Next Page renders instantaneously on-device
  useEffect(() => {
    if (!docInfo || !engineRef.current || pageIndex + 1 >= docInfo.pageCount) return;
    const nextPage = pageIndex + 1;
    const targetScale = getBackingScale(scale);
    let cancelled = false;
    const run = () => {
      if (cancelled || !engineRef.current) return;
      try {
        engineRef.current.inspectPage(nextPage);
        engineRef.current.renderPage(nextPage, targetScale);
      } catch {
        // Non-fatal background prefetch
      }
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(run, { timeout: 600 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(run, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [docInfo, pageIndex, scale, docVersion]);

  // Clear thumbnail cache on docVersion change
  useEffect(() => {
    setThumbnails({});
  }, [docVersion]);

  const openPdfBytes = useCallback(
    async (bytes: Uint8Array, fileName: string, filePath?: string, password = "") => {
      const engine = engineRef.current;
      if (!engine) return;
      setErrorMsg(null);
      setAllowSignedEdit(false);
      setBusyLabel(`Opening ${fileName}...`);
      setSelectedLine(null);
      setEditScope("line");
      setSelectedNonText(null);
      setDragOffset(null);
      setLastFontReport(null);
      setShowDiff(false);
      setToolMode("edit");
      setSearchOpen(false);
      setSearchQuery("");
      setSearchMatches([]);
      try {
        const summary = await engine.openDocument(bytes, fileName, password);
        setPendingLockedDoc(null);
        setPasswordInput("");
        setPasswordError(null);
        passwordDialogRef.current?.close();
        setDocInfo(summary);
        setDocPath(filePath);
        setPageIndex(0);
        setHasUnsavedChanges(false);
        setDocVersion((v) => v + 1);
        refreshPageView(0, scale, true);
        scheduleLocalDraft(fileName, summary.pageCount, summary.byteLength);
        notify(`Opened ${fileName} (${summary.pageCount} page${summary.pageCount === 1 ? "" : "s"})`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not open PDF file.";
        if (msg.includes("PDF_PASSWORD_REQUIRED")) {
          setPendingLockedDoc({ bytes, fileName, filePath });
          setPasswordError(password ? "Incorrect password. Try again." : null);
          window.setTimeout(() => passwordDialogRef.current?.showModal(), 0);
        } else {
          setErrorMsg(msg);
        }
      } finally {
        setBusyLabel(null);
      }
    },
    [notify, refreshPageView, scale, scheduleLocalDraft],
  );

  // Open initial document automatically when provided by host
  useEffect(() => {
    if (engineReady && initialDocument && !docInfo) {
      void openPdfBytes(initialDocument.bytes, initialDocument.fileName, initialDocument.filePath);
    }
  }, [engineReady, initialDocument, docInfo, openPdfBytes]);

  const handleCloseDocument = useCallback(() => {
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    if (zoomRenderTimerRef.current !== null) {
      window.clearTimeout(zoomRenderTimerRef.current);
      zoomRenderTimerRef.current = null;
    }
    engineRef.current?.closeDocument();
    setDocInfo(null);
    setDocPath(undefined);
    setPageInfo(null);
    setBitmap(null);
    setSelectedLine(null);
    setEditScope("line");
    setSelectedNonText(null);
    setDragOffset(null);
    setLastFontReport(null);
    setShowDiff(false);
    setShowRail(false);
    setShowInspector(false);
    setSearchOpen(false);
    setSearchQuery("");
    setSearchMatches([]);
    setToolMode("edit");
    setCanUndo(false);
    setCanRedo(false);
    setHasUnsavedChanges(false);
    setThumbnails({});
    notify("Closed document");
  }, [notify]);

  const handleOpenPicker = useCallback(async () => {
    if (fileAdapter) {
      const picked = await fileAdapter.pickOpenPdf();
      if (picked) {
        await openPdfBytes(picked.bytes, picked.name, picked.path);
      }
      return;
    }
    fileInputRef.current?.click();
  }, [fileAdapter, openPdfBytes]);

  const handlePreviewFont = useCallback(
    async (
      lineId: string,
      draftText: string,
      opts?: {
        preferredUserFontName?: string;
        preferredFallbackKey?: FallbackFontKey;
        bold?: boolean;
        italic?: boolean;
      },
    ) => {
      const engine = engineRef.current;
      if (!engine) return null;
      try {
        return await engine.previewLineFontMatch(pageIndex, lineId, draftText, opts);
      } catch {
        return null;
      }
    },
    [pageIndex],
  );

  const handleApplyEdit = useCallback(
    async (nextText: string, opts?: EditTextOptions) => {
      const engine = engineRef.current;
      if (!engine || !selectedLine || !docInfo) return;
      if (nextText === selectedLine.text && !opts) {
        setSelectedLine(null);
        setEditScope("line");
        return;
      }
      setBusyLabel("Applying line edit...");
      setErrorMsg(null);
      try {
        const renderScale = getBackingScale(scale);
        const res = await engine.editLine(pageIndex, selectedLine.id, nextText, {
          ...opts,
          baselineScale: renderScale,
          allowSignedEdit,
        });
        setLastFontReport(res.fontReport);
        setLastEditedFontSize(res.fontSize ?? selectedLine.fontSize);
        setSelectedLine(null);
        setEditScope("line");
        setDragOffset(null);
        setHasUnsavedChanges(true);
        setDocVersion((v) => v + 1);
        refreshPageView(pageIndex, scale);
        scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
        notify(
          res.fontReport.tier === 1
            ? `Updated line · ${res.fontReport.originalNormalizedFamily || res.fontReport.originalFontName}`
            : `Updated line · ${res.fontReport.resolvedFontName}`,
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Edit refused to protect your PDF.");
        refreshPageView(pageIndex, scale);
      } finally {
        setBusyLabel(null);
      }
    },
    [allowSignedEdit, docInfo, notify, pageIndex, refreshPageView, scale, scheduleLocalDraft, selectedLine],
  );

  const handleApplyParagraph = useCallback(
    async (nextText: string, opts?: EditTextOptions) => {
      const engine = engineRef.current;
      if (!engine || !selectedParagraph || !docInfo) return;
      if (nextText === selectedParagraph.text && !opts) {
        setSelectedLine(null);
        setEditScope("line");
        return;
      }
      setBusyLabel("Rewrapping paragraph...");
      setErrorMsg(null);
      try {
        const renderScale = getBackingScale(scale);
        const res = await engine.editParagraph(pageIndex, selectedParagraph.id, nextText, {
          ...opts,
          baselineScale: renderScale,
          allowSignedEdit,
        });
        setLastFontReport(res.fontReport);
        setLastEditedFontSize(res.fontSize ?? selectedParagraph.fontSize);
        setSelectedLine(null);
        setEditScope("line");
        setDragOffset(null);
        setHasUnsavedChanges(true);
        setDocVersion((v) => v + 1);
        refreshPageView(pageIndex, scale);
        scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
        notify(
          `Rewrapped paragraph (${res.writtenLines.length} line${res.writtenLines.length === 1 ? "" : "s"}) · ${
            res.fontReport.tier === 1
              ? res.fontReport.originalNormalizedFamily || res.fontReport.originalFontName
              : res.fontReport.resolvedFontName
          }`,
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Paragraph edit refused to protect your PDF.");
        refreshPageView(pageIndex, scale);
      } finally {
        setBusyLabel(null);
      }
    },
    [allowSignedEdit, docInfo, notify, pageIndex, refreshPageView, scale, scheduleLocalDraft, selectedParagraph],
  );

  const handleDuplicateSelectedText = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !selectedObj || !docInfo) return;
    setBusyLabel("Duplicating text...");
    setErrorMsg(null);
    try {
      const dyPt = -Math.max(14, selectedObj.fontSize * 1.35);
      const res = await engine.duplicateTextObject(pageIndex, selectedObj.id, 0, dyPt);
      const updated = refreshPageView(pageIndex, scale);
      const createdLine =
        updated?.lines.find((l) => l.objectIds.includes(res.objectId)) ??
        updated?.lines[updated.lines.length - 1] ??
        null;
      setSelectedLine(createdLine);
      setEditScope("line");
      setDragOffset(null);
      setLastFontReport(res.fontReport);
      setHasUnsavedChanges(true);
      setDocVersion((v) => v + 1);
      scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
      notify("Duplicated text object");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not duplicate text.");
    } finally {
      setBusyLabel(null);
    }
  }, [docInfo, notify, pageIndex, refreshPageView, scale, scheduleLocalDraft, selectedObj]);

  const handleNudgeSelectedText = useCallback(
    (dxPt: number, dyPt: number) => {
      const engine = engineRef.current;
      if (!engine || !selectedLine || !pageInfo || !docInfo) return;
      try {
        const objSet = new Set(selectedLine.objectIds);
        const targets = pageInfo.textObjects.filter((o) => objSet.has(o.id));
        for (const t of targets) {
          engine.moveObject(pageIndex, t.objectIndex, dxPt, dyPt);
        }
        const primaryIndex = targets[0]?.objectIndex;
        const updated = refreshPageView(pageIndex, scale);
        const nextLine =
          primaryIndex !== undefined
            ? updated?.lines.find((l) =>
                l.objectIds.includes(`p${pageIndex}-o${primaryIndex}`),
              ) ?? null
            : null;
        setSelectedLine(nextLine);
        setHasUnsavedChanges(true);
        setDocVersion((v) => v + 1);
        scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not move text.");
      }
    },
    [docInfo, pageIndex, pageInfo, refreshPageView, scale, scheduleLocalDraft, selectedLine],
  );

  const handleDeleteSelectedText = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !selectedLine || !pageInfo || !docInfo) return;
    try {
      const objSet = new Set(selectedLine.objectIds);
      const targets = pageInfo.textObjects
        .filter((o) => objSet.has(o.id))
        .sort((a, b) => b.objectIndex - a.objectIndex);
      for (const t of targets) {
        engine.deleteObject(pageIndex, t.objectIndex);
      }
      setSelectedLine(null);
      setEditScope("line");
      setDragOffset(null);
      setHasUnsavedChanges(true);
      setDocVersion((v) => v + 1);
      refreshPageView(pageIndex, scale);
      scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
      notify("Deleted text line (Cmd/Ctrl+Z to undo)");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not delete text.");
    }
  }, [docInfo, notify, pageIndex, pageInfo, refreshPageView, scale, scheduleLocalDraft, selectedLine]);

  const handleAddTextAtPoint = useCallback(
    async (xPt: number, yPt: number, defaultText = "New text") => {
      const engine = engineRef.current;
      if (!engine || !docInfo) return;
      setBusyLabel("Adding text...");
      try {
        const res = await engine.addOverlayText(pageIndex, defaultText, xPt, yPt, 13);
        const updated = refreshPageView(pageIndex, scale);
        const createdLine =
          updated?.lines.find((l) => l.objectIds.includes(res.objectId)) ??
          updated?.lines[updated.lines.length - 1] ??
          null;
        setToolMode("edit");
        setSelectedNonText(null);
        setSelectedLine(createdLine);
        setEditScope("line");
        setLastFontReport(res.fontReport);
        setLastEditedFontSize(res.fontSize ?? 13);
        setHasUnsavedChanges(true);
        setDocVersion((v) => v + 1);
        scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
        notify("Placed new text — type your content and press Enter");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not add text.");
      } finally {
        setBusyLabel(null);
      }
    },
    [docInfo, notify, pageIndex, refreshPageView, scale, scheduleLocalDraft],
  );

  const performSave = useCallback(
    async (forceCopy: boolean) => {
      const engine = engineRef.current;
      if (!engine || !docInfo) return;
      setBusyLabel("Saving PDF locally...");
      try {
        const bytes = engine.saveDocument();
        const suggestedName = forceCopy
          ? proposeSafeCopyFilename(docInfo.fileName)
          : docInfo.fileName;

        if (fileAdapter) {
          const out = await fileAdapter.savePdf(bytes, suggestedName, {
            targetPath: forceCopy ? undefined : docPath,
            forceCopy,
          });
          if (out.saved) {
            notify(`Saved ${suggestedName} locally`);
          }
        } else {
          downloadBlob(bytes, suggestedName);
          notify(`Downloaded ${suggestedName} — zero cloud upload`);
        }
        setHasUnsavedChanges(false);
        const diff = engine.computePageDiff(pageIndex, getBackingScale(scale));
        setDiffReport(diff);
        setShowDiff(true);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Save failed.");
      } finally {
        setBusyLabel(null);
      }
    },
    [docInfo, docPath, fileAdapter, notify, pageIndex, scale],
  );

  const handleSaveClick = useCallback(() => {
    if (!docInfo) return;
    if (docInfo.hasDigitalSignature) {
      signedDialogRef.current?.showModal();
    } else {
      void performSave(false);
    }
  }, [docInfo, performSave]);

  const handleUndo = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !engine.canUndo()) return;
    const summary = engine.undo();
    setDocInfo(summary);
    const nextIdx = Math.min(pageIndex, summary.pageCount - 1);
    setPageIndex(nextIdx);
    setSelectedLine(null);
    setEditScope("line");
    setSelectedNonText(null);
    setDragOffset(null);
    setDocVersion((v) => v + 1);
    refreshPageView(nextIdx, scale);
    notify("Undid last change");
  }, [notify, pageIndex, refreshPageView, scale]);

  const handleRedo = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !engine.canRedo()) return;
    const summary = engine.redo();
    setDocInfo(summary);
    const nextIdx = Math.min(pageIndex, summary.pageCount - 1);
    setPageIndex(nextIdx);
    setSelectedLine(null);
    setEditScope("line");
    setSelectedNonText(null);
    setDragOffset(null);
    setDocVersion((v) => v + 1);
    refreshPageView(nextIdx, scale);
    notify("Redid change");
  }, [notify, pageIndex, refreshPageView, scale]);

  const handleRotatePage = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !docInfo) return;
    const nextRot = engine.rotatePage(pageIndex, 90);
    setHasUnsavedChanges(true);
    setDocVersion((v) => v + 1);
    refreshPageView(pageIndex, scale);
    notify(`Rotated page ${pageIndex + 1} to ${nextRot}°`);
  }, [docInfo, notify, pageIndex, refreshPageView, scale]);

  const handleReorderPage = useCallback(
    async (fromIdx: number, delta: -1 | 1) => {
      const engine = engineRef.current;
      if (!engine || !docInfo) return;
      const toIdx = fromIdx + delta;
      if (toIdx < 0 || toIdx >= docInfo.pageCount) return;
      const order = Array.from({ length: docInfo.pageCount }, (_, i) => i);
      [order[fromIdx], order[toIdx]] = [order[toIdx]!, order[fromIdx]!];
      const summary = await engine.reorderPages(order);
      setDocInfo(summary);
      setPageIndex(toIdx);
      setHasUnsavedChanges(true);
      setDocVersion((v) => v + 1);
      refreshPageView(toIdx, scale);
      notify(`Moved page ${fromIdx + 1} to position ${toIdx + 1}`);
    },
    [docInfo, notify, refreshPageView, scale],
  );

  const handleExtractPage = useCallback(
    async (idx: number) => {
      const engine = engineRef.current;
      if (!engine || !docInfo) return;
      try {
        const bytes = await engine.extractPages([idx]);
        const stem = docInfo.fileName.replace(/\.pdf$/i, "");
        downloadBlob(bytes, `${stem}-page-${idx + 1}.pdf`);
        notify(`Extracted page ${idx + 1} locally`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not extract page.");
      }
    },
    [docInfo, notify],
  );

  const handleDeletePage = useCallback(
    (idx: number) => {
      const engine = engineRef.current;
      if (!engine || !docInfo || docInfo.pageCount <= 1) return;
      const summary = engine.deletePage(idx);
      setDocInfo(summary);
      const nextIdx = Math.min(idx, summary.pageCount - 1);
      setPageIndex(nextIdx);
      setHasUnsavedChanges(true);
      setDocVersion((v) => v + 1);
      refreshPageView(nextIdx, scale);
      notify(`Deleted page ${idx + 1}`);
    },
    [docInfo, notify, refreshPageView, scale],
  );

  const handleUploadUserFont = useCallback(
    async (file: File) => {
      const engine = engineRef.current;
      if (!engine) return;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const cleanName = file.name.replace(/\.(ttf|otf)$/i, "");
      engine.registerUserFont({
        name: cleanName,
        family: cleanName,
        weight: /bold/i.test(cleanName) ? 700 : 400,
        italic: /italic|oblique/i.test(cleanName),
        bytes,
      });
      setUserFonts(engine.listUserFonts());
      setSelectedUserFont(cleanName);
      notify(`Loaded custom font "${cleanName}" (Tier 5 — local only)`);
    },
    [notify],
  );

  const changeZoom = useCallback(
    (nextScale: number) => {
      const clamped = Math.max(0.6, Math.min(2.5, Number(nextScale.toFixed(2))));
      // Immediate GPU texture scale at 60fps; debounce HiDPI WASM re-render
      setScale(clamped);
      if (zoomRenderTimerRef.current !== null) {
        window.clearTimeout(zoomRenderTimerRef.current);
      }
      if (docInfo) {
        zoomRenderTimerRef.current = window.setTimeout(() => {
          zoomRenderTimerRef.current = null;
          refreshPageView(pageIndex, clamped);
        }, 80);
      }
    },
    [docInfo, pageIndex, refreshPageView],
  );

  const handleFitWidth = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !pageInfo) return;
    const target = (vp.clientWidth - 48) / pageInfo.widthPt;
    changeZoom(target);
  }, [changeZoom, pageInfo]);

  const goToPage = useCallback(
    (target: number) => {
      if (!docInfo) return;
      if (zoomRenderTimerRef.current !== null) {
        window.clearTimeout(zoomRenderTimerRef.current);
        zoomRenderTimerRef.current = null;
      }
      const clamped = Math.max(0, Math.min(docInfo.pageCount - 1, target));
      setPageIndex(clamped);
      setSelectedLine(null);
      setEditScope("line");
      setSelectedNonText(null);
      setDragOffset(null);
      refreshPageView(clamped, scale, true);
    },
    [docInfo, refreshPageView, scale],
  );

  // Debounced local full-document search (120ms) backed by persistent pageTextCache
  useEffect(() => {
    if (!searchOpen || !docInfo || !engineRef.current) {
      setSearchMatches([]);
      setSearchActiveIdx(0);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!engineRef.current) return;
      const hits = engineRef.current.searchText(searchQuery);
      setSearchMatches(hits);
      setSearchActiveIdx(0);
      if (hits.length > 0 && hits[0]!.pageIndex !== pageIndex) {
        goToPage(hits[0]!.pageIndex);
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchOpen, docInfo, docVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const jumpToSearchMatch = useCallback(
    (delta: -1 | 1) => {
      if (searchMatches.length === 0) return;
      const next = (searchActiveIdx + delta + searchMatches.length) % searchMatches.length;
      setSearchActiveIdx(next);
      const hit = searchMatches[next]!;
      if (hit.pageIndex !== pageIndex) {
        goToPage(hit.pageIndex);
      }
    },
    [goToPage, pageIndex, searchActiveIdx, searchMatches],
  );

  const activeSearchMatch = searchMatches[searchActiveIdx] ?? null;

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === "f" && docInfo) {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (mod && e.key.toLowerCase() === "s" && docInfo) {
        e.preventDefault();
        handleSaveClick();
      } else if (mod && e.key.toLowerCase() === "z" && !e.shiftKey && docInfo && !selectedObj) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((mod && e.key.toLowerCase() === "z" && e.shiftKey) || (mod && e.key.toLowerCase() === "y")) &&
        docInfo &&
        !selectedObj
      ) {
        e.preventDefault();
        handleRedo();
      } else if (!mod && !isTyping) {
        const k = e.key.toLowerCase();
        if (k === "o") {
          e.preventDefault();
          void handleOpenPicker();
        } else if (k === "t" && docInfo) {
          e.preventDefault();
          setToolMode((m) => (m === "add-text" ? "edit" : "add-text"));
        } else if (k === "v" && docInfo) {
          e.preventDefault();
          setToolMode("edit");
        } else if ((e.key === "+" || e.key === "=") && docInfo) {
          e.preventDefault();
          changeZoom(scale + 0.25);
        } else if (e.key === "-" && docInfo) {
          e.preventDefault();
          changeZoom(scale - 0.25);
        } else if (e.key === "0" && docInfo) {
          e.preventDefault();
          handleFitWidth();
        } else if ((e.key === "PageDown" || e.key === "]") && docInfo) {
          e.preventDefault();
          goToPage(pageIndex + 1);
        } else if ((e.key === "PageUp" || e.key === "[") && docInfo) {
          e.preventDefault();
          goToPage(pageIndex - 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    changeZoom,
    docInfo,
    goToPage,
    handleFitWidth,
    handleOpenPicker,
    handleRedo,
    handleSaveClick,
    handleUndo,
    pageIndex,
    scale,
    selectedObj,
  ]);

  // Ctrl/Cmd + wheel zoom on viewport
  const handleViewportWheel = useCallback(
    (e: React.WheelEvent<HTMLElement>) => {
      if ((e.ctrlKey || e.metaKey) && docInfo) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        changeZoom(scale + delta);
      }
    },
    [changeZoom, docInfo, scale],
  );

  const commands: CommandItem[] = useMemo(
    () => [
      { id: "open", label: "Open local PDF...", shortcut: "O", onSelect: () => void handleOpenPicker() },
      { id: "save", label: "Save edited PDF", shortcut: "⌘S", disabled: !docInfo, onSelect: handleSaveClick },
      { id: "close", label: "Close current PDF", disabled: !docInfo, onSelect: handleCloseDocument },
      {
        id: "find",
        label: "Find text in PDF...",
        shortcut: "⌘F",
        disabled: !docInfo,
        onSelect: () => {
          setSearchOpen(true);
          window.setTimeout(() => searchInputRef.current?.focus(), 0);
        },
      },
      {
        id: "add-text",
        label: toolMode === "add-text" ? "Switch to Select / Edit mode" : "Add new text anywhere on page",
        shortcut: "T",
        disabled: !docInfo,
        onSelect: () => setToolMode((m) => (m === "add-text" ? "edit" : "add-text")),
      },
      {
        id: "diff",
        label: showDiff ? "Return to editor canvas" : "Compare Before / After diff",
        disabled: !docInfo,
        onSelect: () => {
          if (engineRef.current && docInfo) {
            setDiffReport(engineRef.current.computePageDiff(pageIndex, getBackingScale(scale)));
          }
          setShowDiff((v) => !v);
        },
      },
      { id: "undo", label: "Undo last edit", shortcut: "⌘Z", disabled: !canUndo, onSelect: handleUndo },
      { id: "redo", label: "Redo edit", shortcut: "⌘⇧Z", disabled: !canRedo, onSelect: handleRedo },
      { id: "rotate", label: "Rotate current page 90°", disabled: !docInfo, onSelect: handleRotatePage },
      { id: "extract", label: `Extract page ${pageIndex + 1} as PDF`, disabled: !docInfo, onSelect: () => void handleExtractPage(pageIndex) },
      { id: "font", label: "Upload custom .ttf / .otf font (Tier 5)", onSelect: () => fontInputRef.current?.click() },
      { id: "zoom-in", label: "Zoom in", shortcut: "+", disabled: !docInfo, onSelect: () => changeZoom(scale + 0.25) },
      { id: "zoom-out", label: "Zoom out", shortcut: "-", disabled: !docInfo, onSelect: () => changeZoom(scale - 0.25) },
      { id: "zoom-fit", label: "Fit page width", shortcut: "0", disabled: !docInfo, onSelect: handleFitWidth },
      {
        id: "theme",
        label: `Switch to ${getResolvedTheme(themePref) === "dark" ? "Light" : "Dark"} mode`,
        onSelect: () => setThemePref((cur) => toggleNextTheme(cur)),
      },
    ],
    [
      canRedo,
      canUndo,
      changeZoom,
      docInfo,
      handleCloseDocument,
      handleExtractPage,
      handleFitWidth,
      handleOpenPicker,
      handleRedo,
      handleRotatePage,
      handleSaveClick,
      handleUndo,
      pageIndex,
      scale,
      showDiff,
      themePref,
      toolMode,
    ],
  );

  const resolvedTheme = getResolvedTheme(themePref);
  const displayWidth = pageInfo ? Math.round(pageInfo.widthPt * scale) : bitmap?.width ?? 720;
  const displayHeight = pageInfo ? Math.round(pageInfo.heightPt * scale) : bitmap?.height ?? 920;

  return (
    <div className="pj-studio" data-testid="pdfjutsu-studio">
      {/* Hidden native inputs for file open, merge PDF, and custom TTF/OTF font upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: "none" }}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) {
            await openPdfBytes(new Uint8Array(await f.arrayBuffer()), f.name);
          }
        }}
      />
      <input
        ref={mergeInputRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: "none" }}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && engineRef.current && docInfo) {
            const summary = await engineRef.current.mergePdf(new Uint8Array(await f.arrayBuffer()));
            setDocInfo(summary);
            setHasUnsavedChanges(true);
            setDocVersion((v) => v + 1);
            refreshPageView(pageIndex, scale);
            notify(`Merged ${f.name} (${summary.pageCount} total pages)`);
          }
        }}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,font/ttf,font/otf"
        style={{ display: "none" }}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) await handleUploadUserFont(f);
        }}
      />

      {/* Quiet Precision Top Toolbar */}
      <header className="pj-topbar">
        <div className="pj-topbar-group">
          <button
            type="button"
            className="pj-brand-btn"
            onClick={onBackHome}
            title={onBackHome ? "Back to pdfjutsu.com" : "PDFJutsu"}
          >
            <svg width="22" height="22" viewBox="0 0 512 512" aria-hidden="true">
              <rect x="24" y="24" width="464" height="464" rx="108" fill="#0B0B0D" />
              <path d="M144 108H296L368 180V404H144V108Z" fill="#F6F5F0" />
              <rect x="180" y="220" width="112" height="22" rx="4" fill="#0B0B0D" />
              <rect x="180" y="264" width="152" height="22" rx="4" fill="#D93829" />
              <rect x="308" y="328" width="46" height="46" rx="8" fill="#D93829" />
            </svg>
            <span>
              PDF<span style={{ color: "var(--accent)" }}>Jutsu</span>
            </span>
          </button>

          {docInfo && (
            <>
              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Toggle pages panel"
                aria-pressed={showRail}
                onClick={() => setShowRail((v) => !v)}
              >
                <PanelLeft size={16} aria-hidden="true" />
              </button>
              <span
                className="pj-mono pj-hide-mobile"
                style={{
                  fontSize: "0.78rem",
                  color: "var(--text-secondary)",
                  maxWidth: 190,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
                title={hasUnsavedChanges ? `${docInfo.fileName} (unsaved changes)` : docInfo.fileName}
              >
                {hasUnsavedChanges && <span className="pj-unsaved-dot" aria-label="Unsaved changes" />}
                {docInfo.fileName}
              </span>
              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Close document"
                title="Close PDF"
                onClick={handleCloseDocument}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <div className="pj-topbar-group">
          {docInfo && (
            <>
              <button type="button" className="pj-btn" onClick={() => void handleOpenPicker()} disabled={!engineReady}>
                <FolderOpen size={14} aria-hidden="true" />
                <span className="pj-hide-mobile">Open PDF</span>
              </button>
              {/* Edit / Add Text Mode Toggle */}
              <div className="pj-tool-group" role="group" aria-label="Editing mode">
                <button
                  type="button"
                  className="pj-tool-btn"
                  aria-pressed={toolMode === "edit"}
                  onClick={() => setToolMode("edit")}
                  title="Select & edit text (V)"
                >
                  <MousePointer2 size={13} aria-hidden="true" />
                  <span className="pj-hide-mobile">Edit</span>
                </button>
                <button
                  type="button"
                  className="pj-tool-btn"
                  aria-pressed={toolMode === "add-text"}
                  onClick={() => {
                    setSelectedLine(null);
                    setEditScope("line");
                    setSelectedNonText(null);
                    setToolMode("add-text");
                    notify("Click anywhere on the page to place new text");
                  }}
                  title="Add new text (T)"
                >
                  <Type size={13} aria-hidden="true" />
                  <span className="pj-hide-mobile">Add Text</span>
                </button>
              </div>

              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={handleUndo}
                title="Undo (⌘Z)"
              >
                <Undo2 size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Redo"
                disabled={!canRedo}
                onClick={handleRedo}
                title="Redo (⌘⇧Z)"
              >
                <Redo2 size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Find text in document"
                aria-pressed={searchOpen}
                onClick={() => {
                  setSearchOpen((v) => {
                    const next = !v;
                    if (next) window.setTimeout(() => searchInputRef.current?.focus(), 0);
                    return next;
                  });
                }}
                title="Find text (⌘F)"
              >
                <Search size={15} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="pj-btn"
                aria-pressed={showDiff}
                onClick={() => {
                  if (engineRef.current) {
                    setDiffReport(engineRef.current.computePageDiff(pageIndex, getBackingScale(scale)));
                  }
                  setShowDiff((v) => !v);
                }}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span className="pj-hide-mobile">Before / After</span>
              </button>

              <button type="button" className="pj-btn pj-btn-primary" onClick={handleSaveClick}>
                <Download size={14} aria-hidden="true" />
                <span>Save PDF</span>
              </button>

              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Toggle document inspector"
                aria-pressed={showInspector}
                onClick={() => setShowInspector((v) => !v)}
              >
                <PanelRight size={16} aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            className="pj-icon-btn"
            aria-label="Open command palette"
            onClick={() => setCmdOpen(true)}
            title="Command Palette (⌘K)"
          >
            <Command size={15} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="pj-icon-btn"
            aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setThemePref((cur) => toggleNextTheme(cur))}
          >
            {resolvedTheme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Local In-Document Search Bar */}
      {docInfo && searchOpen && (
        <div className="pj-search-bar" role="search" aria-label="Search text inside PDF">
          <Search size={14} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                jumpToSearchMatch(e.shiftKey ? -1 : 1);
              } else if (e.key === "Escape") {
                setSearchOpen(false);
              }
            }}
            placeholder="Search text across all pages..."
            className="pj-inline-input"
            style={{ minHeight: 30, maxWidth: 280, padding: "4px 8px", fontSize: "0.82rem" }}
          />
          <span className="pj-mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)", minWidth: 52 }}>
            {searchMatches.length > 0 ? `${searchActiveIdx + 1} / ${searchMatches.length}` : searchQuery.trim() ? "0 hits" : ""}
          </span>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label="Previous match"
            disabled={searchMatches.length === 0}
            onClick={() => jumpToSearchMatch(-1)}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label="Next match"
            disabled={searchMatches.length === 0}
            onClick={() => jumpToSearchMatch(1)}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pj-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Honest Edge-Case Banners */}
      {docInfo?.canModify === false && (
        <div className="pj-banner pj-banner-danger" role="status" data-testid="readonly-pdf-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <ShieldAlert size={16} aria-hidden="true" style={{ color: "var(--status-danger)" }} />
            <strong>Read-Only PDF:</strong> {docInfo.modificationRestrictionReason || "Author permissions restrict content modification (modify=none). Editing is disabled."}
          </span>
        </div>
      )}

      {docInfo?.hasDigitalSignature && (
        <div className="pj-banner pj-banner-danger" role="status" data-testid="signed-pdf-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <ShieldAlert size={16} aria-hidden="true" style={{ color: "var(--status-danger)" }} />
            <strong>Digitally Signed PDF:</strong> Editing invalidates cryptographic signatures and is locked by default. Saving defaults to a copy (
            <code className="pj-mono">{proposeSafeCopyFilename(docInfo.fileName)}</code>).
          </span>
          {!allowSignedEdit && (
            <button
              type="button"
              className="pj-btn"
              onClick={() => {
                setAllowSignedEdit(true);
                setErrorMsg(null);
              }}
            >
              Unlock copy editing
            </button>
          )}
        </div>
      )}

      {pageInfo?.isScanned && (
        <div className="pj-banner pj-banner-warn" role="status" data-testid="scanned-page-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={16} aria-hidden="true" style={{ color: "var(--status-fallback)" }} />
            <strong>Scanned image-only page:</strong> No selectable text objects exist on page {pageIndex + 1}. You can place overlay text on top.
          </span>
          <button
            type="button"
            className="pj-btn"
            onClick={() => void handleAddTextAtPoint(72, pageInfo.heightPt - 96, "New text overlay")}
          >
            <Plus size={14} aria-hidden="true" />
            Add Overlay Text
          </button>
        </div>
      )}

      {pageInfo?.hasCMapErrors && !pageInfo.isScanned && (
        <div className="pj-banner pj-banner-warn" role="status">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} aria-hidden="true" style={{ color: "var(--status-fallback)" }} />
            Notice: {pageInfo.cmapErrorCount} glyph(s) on this page use missing or custom Unicode mappings. Editing is disabled on unreadable lines to protect the file.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="pj-banner pj-banner-danger" role="alert">
          <span>{errorMsg}</span>
          <button type="button" className="pj-btn" onClick={() => setErrorMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Body */}
      <div className="pj-workspace-body">
        {/* Left Collapsible Page Organizer Rail with Real Thumbnails */}
        {docInfo && showRail && (
          <aside className="pj-rail" aria-label="Page organizer">
            <div
              style={{
                padding: "10px 12px",
                borderBottom: "1px solid var(--border-hairline)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <strong style={{ fontSize: "0.82rem", fontFamily: "var(--font-display)" }}>
                Pages ({docInfo.pageCount})
              </strong>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  className="pj-icon-btn"
                  title="Merge another PDF"
                  aria-label="Merge another PDF"
                  onClick={() => mergeInputRef.current?.click()}
                >
                  <FilePlus2 size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="pj-icon-btn"
                  title="Rotate current page 90°"
                  aria-label="Rotate current page 90°"
                  onClick={handleRotatePage}
                >
                  <RotateCw size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 10 }}>
              {Array.from({ length: docInfo.pageCount }, (_, idx) => (
                <PageThumbnailItem
                  key={idx}
                  idx={idx}
                  pageCount={docInfo.pageCount}
                  active={idx === pageIndex}
                  docVersion={docVersion}
                  thumbUrl={thumbnails[idx]}
                  onRequestThumb={requestThumbnail}
                  onGoToPage={goToPage}
                  onReorder={(i, d) => void handleReorderPage(i, d)}
                  onExtract={(i) => void handleExtractPage(i)}
                  onDelete={handleDeletePage}
                />
              ))}
            </div>
          </aside>
        )}

        {/* Center Document Viewport */}
        <main
          ref={viewportRef}
          className="pj-canvas-viewport"
          onWheel={handleViewportWheel}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f && (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"))) {
              await openPdfBytes(new Uint8Array(await f.arrayBuffer()), f.name);
            }
          }}
        >
          {busyLabel && (
            <div
              role="status"
              style={{
                position: "sticky",
                top: 8,
                zIndex: 40,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                borderRadius: 999,
                padding: "6px 14px",
                fontSize: "0.8rem",
                marginBottom: 12,
                boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
              }}
            >
              {busyLabel}
            </div>
          )}

          {!docInfo ? (
            <div className="pj-empty-stage">
              <div className="pj-dropzone" data-dragging={isDragging ? "true" : "false"}>
                <div className="pj-dropzone-body">
                  <div className="pj-dropzone-icon" aria-hidden="true">
                    <FileText size={20} strokeWidth={1.5} />
                  </div>
                  <h1 className="pj-dropzone-title">Drop a PDF here</h1>
                  <p className="pj-dropzone-desc">
                    Edit text in place without changing fonts or layout. Files stay on your device.
                  </p>
                  <div className="pj-dropzone-actions">
                    <button
                      type="button"
                      className="pj-btn pj-btn-primary"
                      disabled={!engineReady}
                      onClick={() => void handleOpenPicker()}
                      style={{ minHeight: 38, padding: "0 16px", fontSize: "0.86rem" }}
                    >
                      <FolderOpen size={15} aria-hidden="true" />
                      Open PDF
                    </button>
                    <span className="pj-dropzone-hint">
                      or press <kbd className="pj-kbd pj-mono">O</kbd>
                    </span>
                  </div>
                </div>
              </div>

              {savedDrafts.length > 0 && (
                <section className="pj-list-section" aria-label="Recent local drafts">
                  <div className="pj-list-header">Recent drafts</div>
                  <div className="pj-sample-list">
                    {savedDrafts.slice(0, MAX_LOCAL_DRAFTS).map((d) => {
                      const dName = String(d.meta.fileName || "recovered-draft.pdf");
                      const dPages = Number(d.meta.pageCount || 1);
                      return (
                        <div key={d.docId} className="pj-sample-row">
                          <button
                            type="button"
                            className="pj-row-main-btn"
                            disabled={!engineReady}
                            onClick={async () => {
                              const draft = await storage.loadDraft(d.docId);
                              if (draft) {
                                await openPdfBytes(draft.bytes, dName);
                              }
                            }}
                          >
                            <FileText size={15} strokeWidth={1.6} className="pj-row-icon" aria-hidden="true" />
                            <span className="pj-row-text">
                              <span className="pj-row-title">{dName}</span>
                              <span className="pj-row-sub">
                                {dPages} page{dPages === 1 ? "" : "s"} stored locally
                              </span>
                            </span>
                          </button>
                          <div className="pj-row-trailing">
                            <span className="pj-sample-tag">Draft</span>
                            <button
                              type="button"
                              className="pj-icon-btn pj-danger-icon-btn"
                              style={{ width: 26, height: 26 }}
                              aria-label={`Delete local draft ${dName}`}
                              onClick={async () => {
                                await storage.deleteDraft(d.docId).catch(() => {});
                                const refreshed = await storage.listDrafts().catch(() => []);
                                setSavedDrafts(refreshed);
                              }}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {samples.length > 0 && (
                <section className="pj-list-section" aria-label="Sample documents">
                  <div className="pj-list-header">Try a sample</div>
                  <div className="pj-sample-list">
                    {samples.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="pj-sample-row pj-sample-row-btn"
                        disabled={!engineReady}
                        data-testid={`sample-${s.id}`}
                        onClick={async () => {
                          setBusyLabel(`Loading ${s.title}...`);
                          try {
                            const bytes = await s.loadBytes();
                            await openPdfBytes(bytes, s.fileName);
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : "Could not load sample PDF.");
                            setBusyLabel(null);
                          }
                        }}
                      >
                        <FileText size={15} strokeWidth={1.6} className="pj-row-icon" aria-hidden="true" />
                        <span className="pj-row-text">
                          <span className="pj-row-title">{s.title}</span>
                          <span className="pj-row-sub">{s.subtitle}</span>
                        </span>
                        <span className="pj-row-trailing">
                          <span className="pj-sample-tag">{s.badge}</span>
                          <ChevronRight size={14} className="pj-row-chevron" aria-hidden="true" />
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : showDiff ? (
            <BeforeAfterDiff
              before={engineRef.current?.getBaselineBitmap(pageIndex, getBackingScale(scale)) ?? null}
              after={bitmap}
              diffReport={diffReport}
              onClose={() => setShowDiff(false)}
            />
          ) : (
            <>
              {/* Quiet Centered Font Status Pill above the sheet */}
              {lastFontReport && (
                <div className="pj-floating-font-strip">
                  <FontBadge
                    fontName={lastFontReport.originalFontName}
                    fontSizePt={selectedObj?.fontSize ?? lastEditedFontSize}
                    isEmbedded={lastFontReport.tier === 1}
                    isSubset={lastFontReport.wasSubsetMiss}
                    lastReport={lastFontReport}
                    onUploadFontClick={() => fontInputRef.current?.click()}
                    onDismiss={() => setLastFontReport(null)}
                  />
                </div>
              )}

              {/* GPU-Accelerated Rendered PDF Page Stage */}
              {bitmap && pageInfo && (
                <div
                  className="pj-sheet-stage"
                  style={{
                    width: displayWidth,
                    height: displayHeight,
                    cursor: toolMode === "add-text" ? "crosshair" : "default",
                  }}
                  data-testid="pdf-sheet-stage"
                  onClick={(e) => {
                    if (toolMode === "add-text") {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ox = e.clientX - rect.left;
                      const oy = e.clientY - rect.top;
                      const xPt = ox / scale;
                      const yPt = pageInfo.heightPt - oy / scale;
                      void handleAddTextAtPoint(xPt, yPt, "New text");
                      return;
                    }
                    if (selectedLine || selectedNonText) {
                      setSelectedLine(null);
                      setEditScope("line");
                      setSelectedNonText(null);
                      setDragOffset(null);
                    }
                  }}
                >
                  <PdfGpuCanvas
                    bitmap={bitmap}
                    displayWidth={displayWidth}
                    displayHeight={displayHeight}
                    onBackendDetected={setRenderBackend}
                  />

                  {/* Paragraph Outline Highlight when Paragraph Reflow scope is active */}
                  {toolMode === "edit" && editScope === "paragraph" && selectedParagraph && (
                    <div
                      className="pj-paragraph-outline"
                      data-testid="active-paragraph-outline"
                      style={{
                        left: selectedParagraph.bounds.left * scale - 4,
                        top: (pageInfo.heightPt - selectedParagraph.bounds.top) * scale - 4,
                        width: Math.max(24, (selectedParagraph.bounds.right - selectedParagraph.bounds.left) * scale) + 8,
                        height: Math.max(18, (selectedParagraph.bounds.top - selectedParagraph.bounds.bottom) * scale) + 8,
                      }}
                    />
                  )}

                  {/* Interactive In-Place Whole-Line Overlays (Phase 2) */}
                  {toolMode === "edit" &&
                    pageInfo.lines.map((line) => {
                      const left = line.bounds.left * scale;
                      const top = (pageInfo.heightPt - line.bounds.top) * scale;
                      const width = Math.max(24, (line.bounds.right - line.bounds.left) * scale);
                      const height = Math.max(16, (line.bounds.top - line.bounds.bottom) * scale);
                      const isSelected = selectedLine?.id === line.id;
                      const isInSelectedPara =
                        editScope === "paragraph" &&
                        selectedParagraph !== null &&
                        selectedParagraph.lineIds.includes(line.id);
                      const isSearchHit =
                        searchOpen &&
                        searchMatches.some(
                          (m) => m.pageIndex === pageIndex && line.objectIds.includes(m.objectId),
                        );
                      const isActiveSearch =
                        searchOpen &&
                        activeSearchMatch?.pageIndex === pageIndex &&
                        line.objectIds.includes(activeSearchMatch.objectId);
                      const isDisabled =
                        line.editable === false &&
                        !(allowSignedEdit && line.disabledCode === "DIGITALLY_SIGNED");
                      return (
                        <button
                          key={line.id}
                          type="button"
                          className="pj-text-hotspot"
                          data-selected={isSelected || isInSelectedPara ? "true" : "false"}
                          data-disabled={isDisabled ? "true" : "false"}
                          data-search-match={isSearchHit ? "true" : "false"}
                          data-search-active={isActiveSearch ? "true" : "false"}
                          data-object-count={line.objectIds.length}
                          data-testid={`text-line-${line.id}`}
                          aria-label={
                            isDisabled
                              ? `Editing disabled: ${line.text}`
                              : `Edit line: ${line.text}`
                          }
                          title={
                            isDisabled
                              ? line.disabledReason || "Editing this line is not supported yet."
                              : `${line.fontFamily || line.fontName} · ${line.fontSize.toFixed(1)}pt${
                                  line.objectIds.length > 1 ? ` · ${line.objectIds.length} spans grouped` : ""
                                } — Click to edit whole line`
                          }
                          style={{
                            left: left - 2,
                            top: top - 2,
                            width: width + 4,
                            height: height + 4,
                            cursor: isDisabled ? "not-allowed" : undefined,
                            transform:
                              isSelected && dragOffset
                                ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
                                : undefined,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNonText(null);
                            setDragOffset(null);
                            if (isDisabled) {
                              setSelectedLine(null);
                              setEditScope("line");
                              setErrorMsg(
                                line.disabledReason ||
                                  "Editing this line is not yet supported. No changes were made to your file.",
                              );
                              return;
                            }
                            setErrorMsg(null);
                            setSelectedLine(line);
                            setEditScope("line");
                          }}
                        />
                      );
                    })}

                  {/* Selected Non-Text Object Highlight + Direct Drag */}
                  {toolMode === "edit" && selectedNonText && (
                    <div
                      className="pj-nontext-overlay"
                      style={{
                        left: selectedNonText.bounds.left * scale,
                        top: (pageInfo.heightPt - selectedNonText.bounds.top) * scale,
                        width: Math.max(16, (selectedNonText.bounds.right - selectedNonText.bounds.left) * scale),
                        height: Math.max(16, (selectedNonText.bounds.top - selectedNonText.bounds.bottom) * scale),
                        transform: dragOffset ? `translate(${dragOffset.x}px, ${dragOffset.y}px)` : undefined,
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        nonTextDragStartRef.current = { x: e.clientX, y: e.clientY };
                      }}
                      onPointerMove={(e) => {
                        if (!nonTextDragStartRef.current) return;
                        setDragOffset({
                          x: e.clientX - nonTextDragStartRef.current.x,
                          y: e.clientY - nonTextDragStartRef.current.y,
                        });
                      }}
                      onPointerUp={(e) => {
                        if (!nonTextDragStartRef.current || !engineRef.current || !docInfo) return;
                        const dx = e.clientX - nonTextDragStartRef.current.x;
                        const dy = e.clientY - nonTextDragStartRef.current.y;
                        nonTextDragStartRef.current = null;
                        setDragOffset(null);
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                          engineRef.current.moveObject(pageIndex, selectedNonText.objectIndex, dx / scale, -dy / scale);
                          const updated = refreshPageView(pageIndex, scale);
                          const nextNT = updated?.nonTextObjects.find((n) => n.objectIndex === selectedNonText.objectIndex) ?? null;
                          setSelectedNonText(nextNT);
                          setHasUnsavedChanges(true);
                          setDocVersion((v) => v + 1);
                          scheduleLocalDraft(docInfo.fileName, docInfo.pageCount, docInfo.byteLength);
                        }
                      }}
                    />
                  )}

                  {/* Contextual In-Place Editor Popover */}
                  {selectedLine && selectedObj && (
                    <InlineTextEditor
                      selectedLine={selectedLine}
                      selectedObj={selectedObj}
                      paragraph={selectedParagraph}
                      editScope={editScope}
                      onEditScopeChange={setEditScope}
                      pageIndex={pageIndex}
                      pageHeightPt={pageInfo.heightPt}
                      displayWidth={displayWidth}
                      displayHeight={displayHeight}
                      scale={scale}
                      userFonts={userFonts}
                      selectedUserFont={selectedUserFont}
                      onSelectUserFont={setSelectedUserFont}
                      onUploadFontClick={() => fontInputRef.current?.click()}
                      onPreviewFont={handlePreviewFont}
                      onNudge={handleNudgeSelectedText}
                      onDuplicate={() => void handleDuplicateSelectedText()}
                      onDelete={handleDeleteSelectedText}
                      onCancel={() => {
                        setSelectedLine(null);
                        setEditScope("line");
                        setDragOffset(null);
                      }}
                      onApply={(nextText, opts) => void handleApplyEdit(nextText, opts)}
                      onApplyParagraph={(nextText, opts) => void handleApplyParagraph(nextText, opts)}
                      onDragDelta={(dx, dy) => setDragOffset({ x: dx, y: dy })}
                      onDragEnd={(dx, dy) => {
                        setDragOffset(null);
                        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                          handleNudgeSelectedText(dx / scale, -dy / scale);
                        }
                      }}
                    />
                  )}
                </div>
              )}

              {/* Bottom Navigation & Zoom Pill (accessible on desktop & mobile) */}
              {docInfo && pageInfo && (
                <div className="pj-bottom-bar" aria-label="Page navigation and zoom">
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Previous page"
                      disabled={pageIndex === 0}
                      onClick={() => goToPage(pageIndex - 1)}
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = parseInt(pageJumpDraft, 10);
                        if (Number.isFinite(parsed)) {
                          goToPage(parsed - 1);
                        } else {
                          setPageJumpDraft(String(pageIndex + 1));
                        }
                      }}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label="Jump to page"
                        className="pj-mono pj-page-jump"
                        value={pageJumpDraft}
                        onChange={(e) => setPageJumpDraft(e.target.value.replace(/[^\d]/g, ""))}
                        onBlur={() => {
                          const parsed = parseInt(pageJumpDraft, 10);
                          if (Number.isFinite(parsed) && parsed !== pageIndex + 1) {
                            goToPage(parsed - 1);
                          } else {
                            setPageJumpDraft(String(pageIndex + 1));
                          }
                        }}
                      />
                      <span className="pj-mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        / {docInfo.pageCount}
                      </span>
                    </form>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Next page"
                      disabled={pageIndex >= docInfo.pageCount - 1}
                      onClick={() => goToPage(pageIndex + 1)}
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>

                  <span aria-hidden="true" style={{ width: 1, height: 18, background: "var(--border-hairline)" }} />

                  <div style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Zoom out"
                      onClick={() => changeZoom(scale - 0.25)}
                    >
                      <ZoomOut size={14} aria-hidden="true" />
                    </button>
                    <span className="pj-mono" style={{ fontSize: "0.75rem", minWidth: 42, textAlign: "center" }}>
                      {Math.round(scale * 100)}%
                    </span>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Zoom in"
                      onClick={() => changeZoom(scale + 0.25)}
                    >
                      <ZoomIn size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Fit page width"
                      title="Fit width (0)"
                      onClick={handleFitWidth}
                    >
                      <Maximize2 size={13} aria-hidden="true" />
                    </button>
                  </div>

                  <span className="pj-mono pj-hide-mobile" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                    {pageInfo.lines.length} lines
                    {pageInfo.paragraphs.some((p) => p.lineIds.length > 1)
                      ? ` · ${pageInfo.paragraphs.filter((p) => p.lineIds.length > 1).length} paragraphs`
                      : ""}
                  </span>
                </div>
              )}
            </>
          )}
        </main>

        {/* Right Collapsible Document & Object Inspector */}
        {docInfo && showInspector && (
          <aside className="pj-inspector" aria-label="Document inspector">
            {/* On-Device Processing Transparency Card */}
            <section className="pj-engine-card" aria-label="On-device runtime status">
              <strong style={{ fontSize: "0.78rem", fontFamily: "var(--font-display)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Cpu size={13} style={{ color: "var(--status-exact)" }} aria-hidden="true" />
                On-Device Engine
              </strong>
              <div className="pj-engine-row">
                <span style={{ color: "var(--text-muted)" }}>PDF Core</span>
                <span className="pj-mono">PDFium + HarfBuzz WASM</span>
              </div>
              <div className="pj-engine-row">
                <span style={{ color: "var(--text-muted)" }}>Renderer</span>
                <span className="pj-mono" style={{ color: "var(--status-exact)" }}>
                  {formatBackendLabel(renderBackend)}
                </span>
              </div>
              <div className="pj-engine-row">
                <span style={{ color: "var(--text-muted)" }}>Storage</span>
                <span className="pj-mono">Local IndexedDB</span>
              </div>
              <div className="pj-engine-row">
                <span style={{ color: "var(--text-muted)" }}>Cloud Uploads</span>
                <span className="pj-mono" style={{ color: "var(--status-exact)" }}>0 B (100% Local)</span>
              </div>
              {perfMetrics && (
                <div className="pj-engine-row">
                  <span style={{ color: "var(--text-muted)" }}>Speed</span>
                  <span className="pj-mono" data-testid="engine-perf-metrics">
                    {perfMetrics.lastRenderMs.toFixed(1)}ms · {perfMetrics.lastInspectMs.toFixed(1)}ms
                  </span>
                </div>
              )}
            </section>

            <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <strong style={{ fontSize: "0.82rem", fontFamily: "var(--font-display)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Type size={14} aria-hidden="true" />
                  Document Fonts ({docInfo.embeddedFonts.length})
                </strong>
                <button type="button" className="pj-btn" style={{ minHeight: 28, fontSize: "0.74rem" }} onClick={() => fontInputRef.current?.click()}>
                  <Upload size={12} aria-hidden="true" />
                  Add .ttf
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {docInfo.embeddedFonts.map((f) => (
                  <div
                    key={f.name}
                    style={{
                      padding: "7px 9px",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border-hairline)",
                      background: "var(--bg-canvas)",
                      fontSize: "0.78rem",
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>{f.family}</div>
                    <div className="pj-mono" style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                      {f.isEmbedded ? (f.isSubset ? "Embedded subset" : "Embedded full") : "Unembedded"} · w{f.weight}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {pageInfo && (
              <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <strong style={{ fontSize: "0.82rem", fontFamily: "var(--font-display)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Layers size={14} aria-hidden="true" />
                  Images &amp; Shapes ({pageInfo.nonTextObjects.length})
                </strong>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflowY: "auto" }}>
                  {pageInfo.nonTextObjects.map((item) => {
                    const active = selectedNonText?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          padding: "6px 8px",
                          borderRadius: "var(--radius-sm)",
                          border: active ? "1.5px solid var(--accent)" : "1px solid var(--border-hairline)",
                          background: active ? "var(--bg-elevated)" : "var(--bg-canvas)",
                          fontSize: "0.75rem",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                          <button
                            type="button"
                            className="pj-btn pj-btn-ghost"
                            style={{ padding: "0 4px", minHeight: 24, fontSize: "0.74rem" }}
                            onClick={() => {
                              setSelectedLine(null);
                              setEditScope("line");
                              setDragOffset(null);
                              setSelectedNonText(active ? null : item);
                            }}
                          >
                            <span className="pj-mono">
                              {item.kind} #{item.objectIndex}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="pj-icon-btn"
                            style={{ width: 24, height: 24 }}
                            aria-label={`Delete ${item.kind} ${item.objectIndex}`}
                            onClick={() => {
                              if (!engineRef.current) return;
                              engineRef.current.deleteObject(pageIndex, item.objectIndex);
                              if (active) setSelectedNonText(null);
                              setHasUnsavedChanges(true);
                              setDocVersion((v) => v + 1);
                              refreshPageView(pageIndex, scale);
                              notify(`Deleted ${item.kind} #${item.objectIndex}`);
                            }}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                        {active && (
                          <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                            {([
                              ["left", -4, 0, ArrowLeft],
                              ["up", 0, 4, ArrowUp],
                              ["down", 0, -4, ArrowDown],
                              ["right", 4, 0, ArrowRight],
                            ] as const).map(([label, dx, dy, Icon]) => (
                              <button
                                key={label}
                                type="button"
                                className="pj-icon-btn"
                                style={{ width: 24, height: 24 }}
                                aria-label={`Nudge ${item.kind} ${label}`}
                                onClick={() => {
                                  if (!engineRef.current) return;
                                  engineRef.current.moveObject(pageIndex, item.objectIndex, dx, dy);
                                  const updated = refreshPageView(pageIndex, scale);
                                  setSelectedNonText(updated?.nonTextObjects.find((n) => n.objectIndex === item.objectIndex) ?? null);
                                  setHasUnsavedChanges(true);
                                  setDocVersion((v) => v + 1);
                                }}
                              >
                                <Icon size={12} aria-hidden="true" />
                              </button>
                            ))}
                            <span className="pj-mono" style={{ fontSize: "0.68rem", color: "var(--text-muted)", marginLeft: 4 }}>
                              or drag on page
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </aside>
        )}
      </div>

      {/* Transient Non-Intrusive Status Toast */}
      {statusToast && (
        <div role="status" aria-live="polite" className="pj-toast">
          {statusToast}
        </div>
      )}

      {/* Native <dialog> Modal for Digitally Signed PDF Safe Copy */}
      <dialog ref={signedDialogRef} aria-labelledby="pj-signed-title">
        <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <h1 id="pj-signed-title" style={{ margin: 0, fontSize: "1.1rem", fontFamily: "var(--font-display)", display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldAlert size={20} style={{ color: "var(--status-danger)" }} aria-hidden="true" />
            Save Edited Copy of Signed PDF?
          </h1>
          <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            This document contains a cryptographic digital signature. Modifying its bytes invalidates the original signature. PDFJutsu recommends saving a separate copy so your signed original remains untouched.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="pj-btn"
              onClick={() => signedDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="pj-btn pj-btn-primary"
              autoFocus
              onClick={() => {
                signedDialogRef.current?.close();
                void performSave(true);
              }}
            >
              Save Copy ({docInfo ? proposeSafeCopyFilename(docInfo.fileName) : "edited.pdf"})
            </button>
          </div>
        </div>
      </dialog>

      {/* Native <dialog> for Password-Protected PDFs (100% local unlock) */}
      <dialog ref={passwordDialogRef} aria-labelledby="pj-pw-title">
        <form
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!pendingLockedDoc) return;
            void openPdfBytes(
              pendingLockedDoc.bytes,
              pendingLockedDoc.fileName,
              pendingLockedDoc.filePath,
              passwordInput,
            );
          }}
        >
          <h1 id="pj-pw-title" style={{ margin: 0, fontSize: "1.05rem", fontFamily: "var(--font-display)", display: "flex", alignItems: "center", gap: 8 }}>
            <Lock size={17} aria-hidden="true" />
            Unlock PDF
          </h1>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {pendingLockedDoc?.fileName || "This file"} is password-protected. The password stays strictly in your browser memory.
          </p>
          <input
            type="password"
            autoFocus
            className="pj-inline-input"
            placeholder="Enter PDF password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
          />
          {passwordError && (
            <span style={{ fontSize: "0.78rem", color: "var(--status-danger)" }}>{passwordError}</span>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <button
              type="button"
              className="pj-btn pj-btn-ghost"
              onClick={() => {
                passwordDialogRef.current?.close();
                setPendingLockedDoc(null);
                setPasswordInput("");
                setPasswordError(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="pj-btn pj-btn-primary" disabled={!passwordInput}>
              Unlock
            </button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog> Command Palette */}
      <CommandPalette open={cmdOpen} commands={commands} onClose={() => setCmdOpen(false)} />
    </div>
  );
};
