# PDFJutsu Engine Contract (`ENGINE-CONTRACT.md`)

This document specifies the strict contract between `@pdfjutsu/engine` (Web Worker / Node runtime), `@pdfjutsu/shared` (platform adapter interfaces), and `@pdfjutsu/ui` (React Studio frontend).

---

## 1. Platform Adapter Boundaries (100% Platform-Agnostic Core)

Neither `@pdfjutsu/engine` nor `@pdfjutsu/ui` may import `@tauri-apps/*`, `chrome.*`, `browser.*`, or Node `fs` in browser bundles. Every host provides three adapters:

| Adapter | Web App (`apps/web`) | Browser Extension (`apps/extension`) | Desktop App (`apps/desktop`) | Future Mobile (Capacitor) |
| :--- | :--- | :--- | :--- | :--- |
| `FileAdapter` | `<input type="file">` / File System Access API + Blob download | File picker + active tab `.pdf` fetch + Blob download | Native Tauri open/save dialog + Rust atomic `*.tmp -> rename` | Capacitor Filesystem + Document Picker |
| `FontAdapter` | Local Font Access API (`window.queryLocalFonts`) when granted + bundled OFL Tier 4 fonts + user upload | Bundled local OFL Tier 4 fonts + user upload | **Rust `pdfjutsu-native` OS font scanner (`fontdb`)** indexing Windows/macOS/Linux system fonts | Native iOS/Android system font registry |
| `StorageAdapter` | OPFS / IndexedDB crash-safe drafts + cached open fonts | IndexedDB / OPFS extension-local drafts | Native `$APPLOCALDATA/pdfjutsu/` drafts | Capacitor Filesystem app sandbox |

---

## 2. Typed Web Worker RPC Protocol

All PDFium WASM and HarfBuzz WASM operations execute off the main UI thread inside `pdfjutsu-worker.ts`.

### Request Envelope
```ts
export interface EngineRpcRequest {
  id: number;
  method:
    | "init"
    | "openDocument"
    | "closeDocument"
    | "inspectPage"
    | "renderPage"
    | "editText"
    | "addOverlayText"
    | "moveObject"
    | "deleteObject"
    | "rotatePage"
    | "deletePage"
    | "reorderPages"
    | "mergePdf"
    | "extractPages"
    | "undo"
    | "redo"
    | "registerUserFont"
    | "registerFallbackFont"
    | "saveDocument"
    | "computePageDiff";
  payload?: unknown;
}
```

### Response Envelope
```ts
export interface EngineRpcResponse {
  id: number;
  ok: boolean;
  result?: unknown;
  error?: string;
}
```

### Binary Transfer Rules
- Large `Uint8Array` payloads (PDF documents, rendered RGBA bitmaps, font binaries) use transferable `ArrayBuffer` buffers where safe, and clone before mutation so Undo/Redo snapshots remain immutable.
- Every WASM heap allocation (`malloc`) is paired inside `try / finally` with `free`, and every `FPDF_PAGE` / `FPDF_TEXTPAGE` / `FPDF_BITMAP` / `FPDF_DOCUMENT` handle is deterministically closed on `closeDocument` or page eviction.

---

## 3. 5-Tier Honest Font Resolution Contract

On every `editText(pageIndex, objectId, newText)` call:
1. **Tier 1 (Embedded Original):** Inspect embedded font bytes (`FPDFFont_GetFontData`) and glyph coverage for every character in `newText`. If all glyphs exist in the embedded font AND text is not RTL requiring fresh shaping (or embedded font supports all shaped codepoints), apply in-place `FPDFText_SetText` directly on the existing font. Report `{ tier: 1, isExactMatch: true }`.
2. **Tier 2 (Local OS Font):** If Tier 1 misses any glyph (subset font) or font is unembedded, query `FontAdapter.findLocalFont(...)` (Rust `fontdb` on Desktop or Local Font Access API on supported browsers). Load matched TTF/OTF via `FPDFText_LoadFont(doc, ptr, len, FPDF_FONT_TRUETYPE, cid=true)`. Report `{ tier: 2, isExactMatch: true/false, wasSubsetMiss }`.
3. **Tier 3 (Cached Open Font):** Check local offline font cache (`StorageAdapter.getCachedFont`) for matching open-source font family. Report `{ tier: 3 }`.
4. **Tier 4 (Metric-Compatible Free Font):** Resolve via `METRIC_COMPATIBLE_MAP` (`Liberation Sans/Serif/Mono`, `Noto Naskh Arabic`, `Noto Nastaliq Urdu`) so line widths and layout remain intact. Report `{ tier: 4, isExactMatch: false }`.
5. **Tier 5 (User-Uploaded Font):** If the user uploaded a `.ttf`/`.otf` in the Font Inspector, prefer matching user font before Tier 4 (or explicitly when selected). Report `{ tier: 5 }`.

**Invariant:** No text edit may ever silently substitute a font. Every edit returns an explicit `FontMatchReport`.
