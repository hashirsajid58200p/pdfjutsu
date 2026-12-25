# PDFJutsu System Architecture (`ARCHITECTURE.md`)

## 1. High-Level Monorepo Topology

```text
                    ┌──────────────────────────────────────────┐
                    │            @pdfjutsu/shared              │
                    │  Adapter Interfaces · Metric Font Map    │
                    │  Document/Page/Font Types · Brand Meta   │
                    └───────────────┬──────────────┬───────────┘
                                    │              │
                     ┌──────────────▼──┐      ┌────▼─────────────┐
                     │ @pdfjutsu/engine │      │   @pdfjutsu/ui   │
                     │ PDFium WASM      │◄─────┤ React 19 Studio  │
                     │ HarfBuzz WASM    │      │ FontBadge        │
                     │ BiDi UAX #9      │      │ BeforeAfterDiff  │
                     │ 5-Tier Resolver  │      │ CommandPalette   │
                     │ Pixel-Diff Core  │      │ Washi/Sumi CSS   │
                     └────────┬─────────┘      └────┬─────────────┘
                              │                     │
          ┌───────────────────┼─────────────────────┼────────────────────┐
          ▼                   ▼                     ▼                    ▼
    apps/web           apps/extension          apps/desktop        (Phase 11+)
  pdfjutsu.com       Chrome/Edge/Firefox    Tauri v2 + Rust      Capacitor Mobile
  Static Pre-render   WXT MV3 (Local WASM)   pdfjutsu-native      iOS / Android
  /app Web Studio     Zero <all_urls>        fontdb OS Fonts      Same adapters
```

## 2. Strict Cross-Layer Isolation
- `packages/shared`, `packages/engine`, and `packages/ui` contain **ZERO** imports of `@tauri-apps/*`, `chrome.*`, `browser.*`, or Node `fs` in runtime modules.
- Every host injects platform capabilities strictly through `FileAdapter`, `FontAdapter`, and `StorageAdapter`.

## 3. Memory & WASM Lifecycle Safety
- Every PDFium Emscripten `malloc` is strictly paired with `free` inside `try / finally`.
- Every `FPDF_PAGE`, `FPDF_TEXTPAGE`, `FPDF_BITMAP`, and `FPDF_DOCUMENT` handle is deterministically closed on completion or document unload.
- Rendered RGBA page bitmaps use a bounded LRU eviction cache (`MAX_CACHED_RENDERS = 16`) and undo snapshots are capped (`MAX_UNDO_SNAPSHOTS = 18`) so 60–150+ page PDFs never trigger WebAssembly OOM.

## 4. Security & Offline Privacy Model
- Zero backend servers, zero accounts, zero analytics, zero telemetry.
- Strict Content Security Policy across Web, MV3 Extension (`script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`), and Tauri Desktop (`connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost`).
- Desktop file writes use atomic temporary-file `sync_all()` + `fs::rename` so crashes never corrupt existing PDFs.
- Digitally signed PDFs (`/Sig` + `/ByteRange`) trigger an explicit warning and default to saving a non-overwriting copy (`<name>-edited.pdf`).
