import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import warningIcon from "@iconify-icons/ph/warning";
import arrowDownIcon from "@iconify-icons/ph/arrow-down";
import arrowUpIcon from "@iconify-icons/ph/arrow-up";
import checkIcon from "@iconify-icons/ph/check";
import commandIcon from "@iconify-icons/ph/command";
import downloadSimpleIcon from "@iconify-icons/ph/download-simple";
import filePlusIcon from "@iconify-icons/ph/file-plus";
import fileTextIcon from "@iconify-icons/ph/file-text";
import folderOpenIcon from "@iconify-icons/ph/folder-open";
import stackIcon from "@iconify-icons/ph/stack";
import lockSimpleIcon from "@iconify-icons/ph/lock-simple";
import moonIcon from "@iconify-icons/ph/moon";
import sidebarSimpleIcon from "@iconify-icons/ph/sidebar-simple";
import plusIcon from "@iconify-icons/ph/plus";
import arrowUUpRightIcon from "@iconify-icons/ph/arrow-u-up-right";
import arrowClockwiseIcon from "@iconify-icons/ph/arrow-clockwise";
import shieldWarningIcon from "@iconify-icons/ph/shield-warning";
import slidersHorizontalIcon from "@iconify-icons/ph/sliders-horizontal";
import sunIcon from "@iconify-icons/ph/sun";
import trashIcon from "@iconify-icons/ph/trash";
import textAaIcon from "@iconify-icons/ph/text-aa";
import arrowUUpLeftIcon from "@iconify-icons/ph/arrow-u-up-left";
import uploadSimpleIcon from "@iconify-icons/ph/upload-simple";
import magnifyingGlassPlusIcon from "@iconify-icons/ph/magnifying-glass-plus";
import magnifyingGlassMinusIcon from "@iconify-icons/ph/magnifying-glass-minus";
import {
  LocalDraftStorageAdapter,
  PdfJutsuEngine,
  containsRtl,
  proposeSafeCopyFilename,
} from "@pdfjutsu/engine";
import type {
  DocumentInspection,
  EditableTextObject,
  FileAdapter,
  FontAdapter,
  FontMatchReport,
  PageInspection,
  PixelDiffReport,
  RenderedPageBitmap,
  StorageAdapter,
} from "@pdfjutsu/shared";
import { BeforeAfterDiff } from "./BeforeAfterDiff.js";
import { CommandPalette, type CommandItem } from "./CommandPalette.js";
import { FontBadge } from "./FontBadge.js";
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

function getBackingScale(displayScale: number): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const factor = Math.min(Math.max(dpr, 1.75), 2.5);
  return Number((displayScale * factor).toFixed(2));
}

interface InlineTextEditorProps {
  selectedObj: EditableTextObject;
  pageHeightPt: number;
  displayWidth: number;
  displayHeight: number;
  scale: number;
  userFonts: Array<{ name: string; family: string }>;
  selectedUserFont: string;
  onSelectUserFont: (name: string) => void;
  onUploadFontClick: () => void;
  onCancel: () => void;
  onApply: (newText: string) => void;
}

const InlineTextEditor: React.FC<InlineTextEditorProps> = React.memo(({
  selectedObj,
  pageHeightPt,
  displayWidth,
  displayHeight,
  scale,
  userFonts,
  selectedUserFont,
  onSelectUserFont,
  onUploadFontClick,
  onCancel,
  onApply,
}) => {
  const [draftText, setDraftText] = useState(selectedObj.text);

  useEffect(() => {
    setDraftText(selectedObj.text);
  }, [selectedObj]);

  const activeDraftIsRtl = containsRtl(draftText);

  return (
    <div
      className="pj-inline-editor"
      data-testid="inline-text-editor"
      style={{
        left: Math.max(8, Math.min(displayWidth - 300, selectedObj.bounds.left * scale)),
        top: Math.min(
          displayHeight - 140,
          (pageHeightPt - selectedObj.bounds.bottom) * scale + 8,
        ),
      }}
    >
      <FontBadge
        fontName={selectedObj.fontFamily || selectedObj.fontName}
        fontSizePt={selectedObj.fontSize}
        isEmbedded={selectedObj.isEmbedded}
        isSubset={selectedObj.isSubset}
        onUploadFontClick={onUploadFontClick}
      />

      <input
        type="text"
        autoFocus
        dir={activeDraftIsRtl || selectedObj.isRtl ? "rtl" : "ltr"}
        className="pj-inline-input"
        data-testid="inline-text-input"
        value={draftText}
        onChange={(e) => setDraftText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onApply(draftText);
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
      />

      {userFonts.length > 0 && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.75rem" }}>
          <span style={{ color: "var(--text-muted)" }}>Custom font:</span>
          <select
            value={selectedUserFont}
            onChange={(e) => onSelectUserFont(e.target.value)}
            style={{
              flex: 1,
              minHeight: 28,
              borderRadius: 4,
              border: "1px solid var(--border-strong)",
              background: "var(--bg-canvas)",
              color: "var(--text-primary)",
              fontSize: "0.75rem",
            }}
          >
            <option value="">Auto (match original font)</option>
            {userFonts.map((uf) => (
              <option key={uf.name} value={uf.name}>
                {uf.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
          {activeDraftIsRtl || selectedObj.isRtl ? "Right-to-left ready · Press Enter" : "Press Enter to apply · Esc to cancel"}
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="pj-btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="pj-btn pj-btn-primary"
            data-testid="apply-edit-btn"
            onClick={() => onApply(draftText)}
          >
            <Icon icon={checkIcon} width={14} height={14} aria-hidden="true" />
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const signedDialogRef = useRef<HTMLDialogElement | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    typeof window !== "undefined" ? readStoredTheme() : "system",
  );
  const [engineReady, setEngineReady] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>("Opening offline studio...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<{ msg: string; undoable?: boolean } | null>(null);

  const [docInfo, setDocInfo] = useState<DocumentInspection | null>(null);
  const [docPath, setDocPath] = useState<string | undefined>(undefined);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageInfo, setPageInfo] = useState<PageInspection | null>(null);
  const [bitmap, setBitmap] = useState<RenderedPageBitmap | null>(null);
  const [scale, setScale] = useState(1.25);

  const [selectedObj, setSelectedObj] = useState<EditableTextObject | null>(null);
  const [lastFontReport, setLastFontReport] = useState<FontMatchReport | null>(null);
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
  const [savedDrafts, setSavedDrafts] = useState<Array<{ docId: string; meta: Record<string, unknown> }>>([]);

  const notify = useCallback((msg: string, undoable = false) => {
    setStatusToast({ msg, undoable });
    window.setTimeout(() => {
      setStatusToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4200);
  }, []);

  // Initialize theme + engine + bundled offline Tier 4 fallback fonts
  useEffect(() => {
    applyThemePreference(themePref);
  }, [themePref]);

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

  const refreshPageView = useCallback(
    (targetPage: number, targetScale: number, captureBaseline = false) => {
      const engine = engineRef.current;
      if (!engine) return;
      const pInfo = engine.inspectPage(targetPage);
      const renderScale = getBackingScale(targetScale);
      const bmp = engine.renderPage(targetPage, renderScale, { captureBaseline });
      setPageInfo(pInfo);
      setBitmap(bmp);
      setCanUndo(engine.canUndo());
      setCanRedo(engine.canRedo());
    },
    [],
  );

  // Paint rendered HiDPI RGBA bitmap into the visible <canvas> without double-copying
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmap) return;
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    const img = new ImageData(
      new Uint8ClampedArray(bitmap.rgba.buffer as ArrayBuffer, bitmap.rgba.byteOffset, bitmap.rgba.byteLength),
      bitmap.width,
      bitmap.height,
    );
    ctx.putImageData(img, 0, 0);
  }, [bitmap]);

  const openPdfBytes = useCallback(
    async (bytes: Uint8Array, fileName: string, filePath?: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      setErrorMsg(null);
      setBusyLabel(`Opening ${fileName}...`);
      setSelectedObj(null);
      setLastFontReport(null);
      setShowDiff(false);
      try {
        const summary = await engine.openDocument(bytes, fileName);
        setDocInfo(summary);
        setDocPath(filePath);
        setPageIndex(0);
        refreshPageView(0, scale, true);
        // Save local crash-safe draft snapshot asynchronously so UI stays instant
        window.setTimeout(() => {
          void storage
            .saveDraft("latest", bytes, { fileName, pageCount: summary.pageCount })
            .then(() => storage.listDrafts())
            .then((drafts) => setSavedDrafts(drafts))
            .catch(() => {});
        }, 50);
        notify(`Opened ${fileName} (${summary.pageCount} page${summary.pageCount === 1 ? "" : "s"}) — 100% offline`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not open PDF file.");
      } finally {
        setBusyLabel(null);
      }
    },
    [notify, refreshPageView, scale, storage],
  );

  // Open initial document automatically when provided by host (e.g. Desktop file association / Extension tab)
  useEffect(() => {
    if (engineReady && initialDocument && !docInfo) {
      void openPdfBytes(initialDocument.bytes, initialDocument.fileName, initialDocument.filePath);
    }
  }, [engineReady, initialDocument, docInfo, openPdfBytes]);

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

  const handleApplyEdit = useCallback(async (nextText: string) => {
    const engine = engineRef.current;
    if (!engine || !selectedObj || !docInfo) return;
    if (nextText === selectedObj.text && !selectedUserFont) {
      setSelectedObj(null);
      return;
    }
    setBusyLabel("Applying in-place edit...");
    setErrorMsg(null);
    try {
      const renderScale = getBackingScale(scale);
      const res = await engine.editText(pageIndex, selectedObj.id, nextText, {
        preferredUserFontName: selectedUserFont || undefined,
        baselineScale: renderScale,
      });
      setLastFontReport(res.fontReport);
      setSelectedObj(null);
      refreshPageView(pageIndex, scale);
      const saved = engine.saveDocument();
      window.setTimeout(() => {
        void storage
          .saveDraft("latest", saved, { fileName: docInfo.fileName, pageCount: docInfo.pageCount })
          .catch(() => {});
      }, 50);
      notify(
        res.fontReport.tier === 1
          ? `Updated with original font (${res.fontReport.originalNormalizedFamily})`
          : `Updated using close match (${res.fontReport.resolvedFontName})`,
        true,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Edit failed.");
    } finally {
      setBusyLabel(null);
    }
  }, [docInfo, notify, pageIndex, refreshPageView, scale, selectedObj, selectedUserFont, storage]);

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
          const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = suggestedName;
          a.click();
          URL.revokeObjectURL(url);
          notify(`Downloaded ${suggestedName} — zero cloud upload`);
        }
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
    setSelectedObj(null);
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
    setSelectedObj(null);
    refreshPageView(nextIdx, scale);
    notify("Redid change");
  }, [notify, pageIndex, refreshPageView, scale]);

  const handleRotatePage = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !docInfo) return;
    const nextRot = engine.rotatePage(pageIndex, 90);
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
      refreshPageView(toIdx, scale);
      notify(`Moved page ${fromIdx + 1} to position ${toIdx + 1}`);
    },
    [docInfo, notify, refreshPageView, scale],
  );

  const handleDeletePage = useCallback(
    (idx: number) => {
      const engine = engineRef.current;
      if (!engine || !docInfo || docInfo.pageCount <= 1) return;
      const summary = engine.deletePage(idx);
      setDocInfo(summary);
      const nextIdx = Math.min(idx, summary.pageCount - 1);
      setPageIndex(nextIdx);
      refreshPageView(nextIdx, scale);
      notify(`Deleted page ${idx + 1}`);
    },
    [docInfo, notify, refreshPageView, scale],
  );

  const handleAddScannedOverlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !pageInfo) return;
    setBusyLabel("Adding overlay text...");
    try {
      await engine.addOverlayText(pageIndex, "New text overlay (click to edit)", 72, pageInfo.heightPt - 96, 13);
      refreshPageView(pageIndex, scale);
      notify("Added editable text overlay on scanned page");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not add overlay text.");
    } finally {
      setBusyLabel(null);
    }
  }, [notify, pageIndex, pageInfo, refreshPageView, scale]);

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
      setScale(clamped);
      if (docInfo) {
        refreshPageView(pageIndex, clamped);
      }
    },
    [docInfo, pageIndex, refreshPageView],
  );

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+Z, Cmd/Ctrl+S, +/-)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === "s" && docInfo) {
        e.preventDefault();
        handleSaveClick();
      } else if (mod && e.key.toLowerCase() === "z" && !e.shiftKey && docInfo && !selectedObj) {
        e.preventDefault();
        handleUndo();
      } else if (mod && e.key.toLowerCase() === "z" && e.shiftKey && docInfo && !selectedObj) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [docInfo, handleRedo, handleSaveClick, handleUndo, selectedObj]);

  const commands: CommandItem[] = useMemo(
    () => [
      { id: "open", label: "Open local PDF...", shortcut: "O", onSelect: () => void handleOpenPicker() },
      { id: "save", label: "Save edited PDF", shortcut: "⌘S", disabled: !docInfo, onSelect: handleSaveClick },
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
      { id: "font", label: "Upload custom .ttf / .otf font (Tier 5)", onSelect: () => fontInputRef.current?.click() },
      { id: "zoom-in", label: "Zoom in", shortcut: "+", disabled: !docInfo, onSelect: () => changeZoom(scale + 0.25) },
      { id: "zoom-out", label: "Zoom out", shortcut: "-", disabled: !docInfo, onSelect: () => changeZoom(scale - 0.25) },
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
      handleOpenPicker,
      handleRedo,
      handleRotatePage,
      handleSaveClick,
      handleUndo,
      pageIndex,
      scale,
      showDiff,
      themePref,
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
            <svg width="24" height="24" viewBox="0 0 512 512" aria-hidden="true">
              <rect x="20" y="20" width="472" height="472" rx="116" fill="#0B0B0D" />
              <path d="M132 104C132 90.7452 142.745 80 156 80H292L380 168V248L244 384H156C142.745 384 132 373.255 132 360V104Z" fill="#F6F5F0" />
              <path d="M292 80V152C292 160.837 299.163 168 308 168H380L292 80Z" fill="#CBC7BC" />
              <path d="M380 286V396C380 415.882 363.882 432 344 432H234L380 286Z" fill="#E84A3A" />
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
                <Icon icon={sidebarSimpleIcon} width={17} height={17} aria-hidden="true" />
              </button>
              <span
                className="pj-mono pj-hide-mobile"
                style={{
                  fontSize: "0.78rem",
                  color: "var(--text-secondary)",
                  maxWidth: 200,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={docInfo.fileName}
              >
                {docInfo.fileName}
              </span>
            </>
          )}
        </div>

        <div className="pj-topbar-group">
          <button type="button" className="pj-btn" onClick={() => void handleOpenPicker()} disabled={!engineReady}>
            <Icon icon={folderOpenIcon} width={15} height={15} aria-hidden="true" />
            <span>Open PDF</span>
          </button>

          {docInfo && (
            <>
              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={handleUndo}
                title="Undo (⌘Z)"
              >
                <Icon icon={arrowUUpLeftIcon} width={16} height={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Redo"
                disabled={!canRedo}
                onClick={handleRedo}
                title="Redo (⌘⇧Z)"
              >
                <Icon icon={arrowUUpRightIcon} width={16} height={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="pj-icon-btn pj-hide-mobile"
                aria-label="Zoom out"
                onClick={() => changeZoom(scale - 0.25)}
              >
                <Icon icon={magnifyingGlassMinusIcon} width={16} height={16} aria-hidden="true" />
              </button>
              <span className="pj-mono pj-hide-mobile" style={{ fontSize: "0.76rem", minWidth: 42, textAlign: "center" }}>
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                className="pj-icon-btn pj-hide-mobile"
                aria-label="Zoom in"
                onClick={() => changeZoom(scale + 0.25)}
              >
                <Icon icon={magnifyingGlassPlusIcon} width={16} height={16} aria-hidden="true" />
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
                <Icon icon={slidersHorizontalIcon} width={15} height={15} aria-hidden="true" />
                <span className="pj-hide-mobile">Before / After</span>
              </button>

              <button type="button" className="pj-btn pj-btn-primary" onClick={handleSaveClick}>
                <Icon icon={downloadSimpleIcon} width={15} height={15} aria-hidden="true" />
                <span>Save PDF</span>
              </button>

              <button
                type="button"
                className="pj-icon-btn"
                aria-label="Toggle fonts and objects panel"
                aria-pressed={showInspector}
                onClick={() => setShowInspector((v) => !v)}
              >
                <Icon icon={textAaIcon} width={16} height={16} aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            className="pj-icon-btn"
            aria-label="Open quick actions"
            onClick={() => setCmdOpen(true)}
            title="Quick actions (⌘K)"
          >
            <Icon icon={commandIcon} width={16} height={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="pj-icon-btn"
            aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setThemePref((cur) => toggleNextTheme(cur))}
          >
            <Icon icon={resolvedTheme === "dark" ? sunIcon : moonIcon} width={16} height={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Honest Edge-Case Banners */}
      {docInfo?.hasDigitalSignature && (
        <div className="pj-banner pj-banner-danger" role="status" data-testid="signed-pdf-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Icon icon={shieldWarningIcon} width={17} height={17} aria-hidden="true" style={{ color: "var(--status-danger)" }} />
            <strong>Signed PDF:</strong> Editing changes the file, so we&apos;ll save a separate copy (
            <code className="pj-mono">{proposeSafeCopyFilename(docInfo.fileName)}</code>) and keep your original intact.
          </span>
        </div>
      )}

      {pageInfo?.isScanned && (
        <div className="pj-banner pj-banner-warn" role="status" data-testid="scanned-page-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Icon icon={warningIcon} width={17} height={17} aria-hidden="true" style={{ color: "var(--status-fallback)" }} />
            <strong>Scanned page:</strong> Page {pageIndex + 1} is an image without selectable text. You can place clean text on top.
          </span>
          <button type="button" className="pj-btn" onClick={() => void handleAddScannedOverlay()}>
            <Icon icon={plusIcon} width={14} height={14} aria-hidden="true" />
            Add text
          </button>
        </div>
      )}

      {pageInfo?.hasCMapErrors && !pageInfo.isScanned && (
        <div className="pj-banner pj-banner-warn" role="status">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Icon icon={warningIcon} width={16} height={16} aria-hidden="true" style={{ color: "var(--status-fallback)" }} />
            Some characters on this page use custom font encoding. Untouched lines stay protected when you edit.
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
        {/* Left Collapsible Page Organizer Rail */}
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
                  <Icon icon={filePlusIcon} width={16} height={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="pj-icon-btn"
                  title="Rotate current page 90°"
                  aria-label="Rotate current page 90°"
                  onClick={handleRotatePage}
                >
                  <Icon icon={arrowClockwiseIcon} width={16} height={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              {Array.from({ length: docInfo.pageCount }, (_, idx) => (
                <div
                  key={idx}
                  style={{
                    border: idx === pageIndex ? "1.5px solid var(--accent)" : "1px solid var(--border-hairline)",
                    borderRadius: "var(--radius-sm)",
                    padding: "8px 10px",
                    background: idx === pageIndex ? "var(--bg-elevated)" : "var(--bg-canvas)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    className="pj-btn pj-btn-ghost"
                    style={{ padding: "0 4px", minHeight: 28 }}
                    onClick={() => {
                      setPageIndex(idx);
                      setSelectedObj(null);
                      refreshPageView(idx, scale, true);
                    }}
                  >
                    <Icon icon={fileTextIcon} width={15} height={15} aria-hidden="true" />
                    <span className="pj-mono">Page {idx + 1}</span>
                  </button>
                  <div style={{ display: "flex", gap: 2 }}>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 26, height: 26 }}
                      disabled={idx === 0}
                      aria-label={`Move page ${idx + 1} up`}
                      onClick={() => void handleReorderPage(idx, -1)}
                    >
                      <Icon icon={arrowUpIcon} width={14} height={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 26, height: 26 }}
                      disabled={idx === docInfo.pageCount - 1}
                      aria-label={`Move page ${idx + 1} down`}
                      onClick={() => void handleReorderPage(idx, 1)}
                    >
                      <Icon icon={arrowDownIcon} width={14} height={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="pj-icon-btn"
                      style={{ width: 26, height: 26 }}
                      disabled={docInfo.pageCount <= 1}
                      aria-label={`Delete page ${idx + 1}`}
                      onClick={() => handleDeletePage(idx)}
                    >
                      <Icon icon={trashIcon} width={14} height={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Center Document Viewport */}
        <main
          className="pj-canvas-viewport"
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
                <img
                  src="/brand/mascot-welcome.png"
                  width={68}
                  height={68}
                  alt=""
                  aria-hidden="true"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  style={{ objectFit: "contain", marginBottom: 2 }}
                />
                <span className="pj-badge pj-badge-exact">
                  <Icon icon={lockSimpleIcon} width={13} height={13} aria-hidden="true" />
                  100% private · {platformLabel} · Files stay on your device
                </span>
                <h1
                  style={{
                    margin: "4px 0 0",
                    fontFamily: "var(--font-display)",
                    fontSize: "clamp(1.45rem, 3vw, 2rem)",
                    letterSpacing: "-0.03em",
                    lineHeight: 1.12,
                  }}
                >
                  Drop a PDF to edit text in place
                </h1>
                <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.94rem", maxWidth: "46ch" }}>
                  Click any line directly on the page and type. Your font, spacing, and Urdu/Arabic layout stay intact before you save.
                </p>
                <div style={{ display: "flex", gap: 10, marginTop: 6, flexWrap: "wrap", justifyContent: "center" }}>
                  <button
                    type="button"
                    className="pj-btn pj-btn-primary"
                    disabled={!engineReady}
                    onClick={() => void handleOpenPicker()}
                    style={{ minHeight: 42, padding: "0 18px", fontSize: "0.9rem" }}
                  >
                    <Icon icon={folderOpenIcon} width={16} height={16} aria-hidden="true" />
                    Choose PDF
                  </button>
                  {savedDrafts.length > 0 && (
                    <button
                      type="button"
                      className="pj-btn"
                      disabled={!engineReady}
                      style={{ minHeight: 42 }}
                      onClick={async () => {
                        const draft = await storage.loadDraft("latest");
                        if (draft) {
                          await openPdfBytes(
                            draft.bytes,
                            String(draft.meta.fileName || "recovered-draft.pdf"),
                          );
                        }
                      }}
                    >
                      Resume {String(savedDrafts[0]?.meta.fileName || "last draft")}
                    </button>
                  )}
                </div>
              </div>

              {samples.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                      Or open a sample PDF right now
                    </span>
                  </div>
                  <div className="pj-sample-grid">
                    {samples.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="pj-sample-card"
                        disabled={!engineReady}
                        data-testid={`sample-${s.id}`}
                        onClick={async () => {
                          setBusyLabel(`Loading sample ${s.title}...`);
                          try {
                            const bytes = await s.loadBytes();
                            await openPdfBytes(bytes, s.fileName);
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : "Could not load sample PDF.");
                            setBusyLabel(null);
                          }
                        }}
                      >
                        <span className="pj-mono" style={{ fontSize: "0.7rem", color: "var(--accent)" }}>
                          {s.badge}
                        </span>
                        <strong style={{ fontSize: "0.88rem", fontFamily: "var(--font-display)" }}>
                          {s.title}
                        </strong>
                        <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{s.subtitle}</span>
                      </button>
                    ))}
                  </div>
                </div>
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
              {/* Active Font Honesty Strip above the sheet */}
              {lastFontReport && (
                <div style={{ width: "100%", maxWidth: displayWidth, marginBottom: 12 }}>
                  <FontBadge
                    fontName={lastFontReport.originalFontName}
                    fontSizePt={selectedObj?.fontSize ?? 12}
                    isEmbedded={lastFontReport.tier === 1}
                    isSubset={lastFontReport.wasSubsetMiss}
                    lastReport={lastFontReport}
                    onUploadFontClick={() => fontInputRef.current?.click()}
                  />
                </div>
              )}

              {/* Rendered HiDPI PDF Page Canvas + Click-to-Edit Text Hotspots */}
              {bitmap && pageInfo && (
                <div
                  className="pj-sheet-stage"
                  style={{ width: displayWidth, height: displayHeight }}
                  data-testid="pdf-sheet-stage"
                >
                  <canvas
                    ref={canvasRef}
                    style={{ display: "block", width: displayWidth, height: displayHeight }}
                  />

                  {/* Interactive In-Place Text Object Overlays */}
                  {pageInfo.textObjects.map((obj) => {
                    const left = obj.bounds.left * scale;
                    const top = (pageInfo.heightPt - obj.bounds.top) * scale;
                    const width = Math.max(24, (obj.bounds.right - obj.bounds.left) * scale);
                    const height = Math.max(16, (obj.bounds.top - obj.bounds.bottom) * scale);
                    const isSelected = selectedObj?.id === obj.id;
                    return (
                      <button
                        key={obj.id}
                        type="button"
                        className="pj-text-hotspot"
                        data-selected={isSelected ? "true" : "false"}
                        data-testid={`text-obj-${obj.objectIndex}`}
                        aria-label={`Edit text: ${obj.text}`}
                        title={`${obj.fontFamily} · ${obj.fontSize.toFixed(1)}pt — Click to edit in place`}
                        style={{ left: left - 2, top: top - 2, width: width + 4, height: height + 4 }}
                        onClick={() => setSelectedObj(obj)}
                      />
                    );
                  })}

                  {/* Contextual In-Place Editor Popover (memoized isolated state -> zero typing lag!) */}
                  {selectedObj && (
                    <InlineTextEditor
                      selectedObj={selectedObj}
                      pageHeightPt={pageInfo.heightPt}
                      displayWidth={displayWidth}
                      displayHeight={displayHeight}
                      scale={scale}
                      userFonts={userFonts}
                      selectedUserFont={selectedUserFont}
                      onSelectUserFont={setSelectedUserFont}
                      onUploadFontClick={() => fontInputRef.current?.click()}
                      onCancel={() => setSelectedObj(null)}
                      onApply={(nextText) => void handleApplyEdit(nextText)}
                    />
                  )}
                </div>
              )}

              {/* Subtle Bottom Page Hint */}
              {docInfo && pageInfo && (
                <div
                  style={{
                    marginTop: 14,
                    fontSize: "0.78rem",
                    color: "var(--text-muted)",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    flexWrap: "wrap",
                  }}
                >
                  <span className="pj-mono">
                    Page {pageIndex + 1} of {docInfo.pageCount}
                  </span>
                  <span>Click any text on the page to edit</span>
                </div>
              )}
            </>
          )}
        </main>

        {/* Right Collapsible Document & Object Inspector */}
        {docInfo && showInspector && (
          <aside className="pj-inspector" aria-label="Document inspector">
            <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <strong style={{ fontSize: "0.82rem", fontFamily: "var(--font-display)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Icon icon={textAaIcon} width={15} height={15} aria-hidden="true" />
                  Fonts in this PDF ({docInfo.embeddedFonts.length})
                </strong>
                <button type="button" className="pj-btn" style={{ minHeight: 28, fontSize: "0.74rem" }} onClick={() => fontInputRef.current?.click()}>
                  <Icon icon={uploadSimpleIcon} width={13} height={13} aria-hidden="true" />
                  Add font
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
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      {f.isEmbedded ? (f.isSubset ? "Built-in (partial set)" : "Built-in (complete)") : "Not included"}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {pageInfo && (
              <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <strong style={{ fontSize: "0.82rem", fontFamily: "var(--font-display)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Icon icon={stackIcon} width={15} height={15} aria-hidden="true" />
                  Images &amp; shapes ({pageInfo.nonTextObjects.length})
                </strong>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto" }}>
                  {pageInfo.nonTextObjects.slice(0, 15).map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "6px 8px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-hairline)",
                        background: "var(--bg-canvas)",
                        fontSize: "0.75rem",
                      }}
                    >
                      <span className="pj-mono">
                        {item.kind} #{item.objectIndex}
                      </span>
                      <button
                        type="button"
                        className="pj-icon-btn"
                        style={{ width: 26, height: 26 }}
                        aria-label={`Delete ${item.kind} ${item.objectIndex}`}
                        onClick={() => {
                          if (!engineRef.current) return;
                          engineRef.current.deleteObject(pageIndex, item.objectIndex);
                          refreshPageView(pageIndex, scale);
                          notify(`Removed ${item.kind} #${item.objectIndex}`, true);
                        }}
                      >
                        <Icon icon={trashIcon} width={14} height={14} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        )}
      </div>

      {/* Sonner-Style Bottom-Right Status Toast with Undo */}
      {statusToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: 16,
            right: 16,
            zIndex: 50,
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-md)",
            padding: "9px 12px 9px 14px",
            fontSize: "0.82rem",
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            boxShadow: "0 12px 32px rgba(0,0,0,0.22)",
          }}
        >
          <span>{statusToast.msg}</span>
          {statusToast.undoable && canUndo && (
            <button
              type="button"
              className="pj-btn"
              style={{ minHeight: 28, padding: "0 10px", fontSize: "0.76rem", fontWeight: 600 }}
              onClick={() => {
                handleUndo();
                setStatusToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Native <dialog> Modal for Digitally Signed PDF Safe Copy */}
      <dialog ref={signedDialogRef} aria-labelledby="pj-signed-title">
        <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <h1 id="pj-signed-title" style={{ margin: 0, fontSize: "1.1rem", fontFamily: "var(--font-display)", display: "flex", alignItems: "center", gap: 8 }}>
            <Icon icon={shieldWarningIcon} width={20} height={20} style={{ color: "var(--status-danger)" }} aria-hidden="true" />
            Save a separate copy?
          </h1>
          <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            This PDF has a digital signature. Saving directly over it breaks the signature, so we recommend saving a separate copy and keeping your signed original untouched.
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

      {/* Native <dialog> Command Palette */}
      <CommandPalette open={cmdOpen} commands={commands} onClose={() => setCmdOpen(false)} />
    </div>
  );
};
