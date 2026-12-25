# Changelog

All notable changes to **PDFJutsu** are documented in this file.

## [0.1.0] — 2026-12-25 (Pre-Release Local Production Build)

### Added
- **Core Engine (`@pdfjutsu/engine`):** Clean-room TypeScript engine over `@embedpdf/pdfium@2.15.1` WASM with deterministic heap lifecycle management, geometry-aware line/column grouping, multi-step Undo/Redo, non-text image/shape move & delete, page reorder/rotate/delete/merge/extract, and automated outside-ROI pixel-diff verification (`0.0000%` unintended drift).
- **Honest 5-Tier Font Resolver:** Inspects embedded font `cmap` tables and `.notdef` glyph path fingerprints before every edit; resolves Embedded Original -> Local OS Font -> Cached Open Font -> Metric-Compatible Free Font -> User Uploaded `.ttf`/`.otf` with explicit `FontMatchReport` (never silently swaps fonts).
- **Urdu & Arabic RTL Shaping:** Local `harfbuzzjs@1.6.4` (HarfBuzz `15.0.0`) + `bidi-js` shaping with contextual forms, mandatory Lam-Alef ligatures, diacritics, and intact inline LTR digits/English.
- **Edge-Case Hardening:** Scanned image-only page detection + overlay text mode, cryptographic `/Sig` + `/ByteRange` digital signature detection + safe copy default, ToUnicode CMap flags, IndexedDB crash-safe drafts, and 60-page LRU viewport eviction stress testing.
- **Shared Studio UI (`@pdfjutsu/ui`):** Zero-AI-slop *Washi Paper / Sumi Obsidian / Hanko Vermilion* precision Studio with live click-to-edit hotspots, `FontBadge`, `BeforeAfterDiff` split slider & side-by-side proof, native `<dialog>` Command Palette (`⌘K`) & Signed-PDF modal, Light/Dark/System themes, and responsive layout (`375px`–`1440px+`).
- **Web App & SEO Site (`apps/web`):** Instant offline `/app` Studio + 10 pre-rendered static HTML routes with unique canonicals, OG/Twitter tags, `sitemap.xml`, `robots.txt`, JSON-LD, and `wrangler.jsonc`.
- **Browser Extension (`apps/extension`):** Chrome, Edge, and Firefox MV3 builds with locally bundled PDFium & HarfBuzz WASM, minimal permissions, `Alt+Shift+P` shortcut, context menu, and AMO reviewer guide.
- **Native Desktop App (`apps/desktop`):** Tauri v2 + Rust `pdfjutsu-native` crate with cross-platform OS system font scanning (`fontdb`), atomic crash-safe file writes, `.pdf` file associations, and Linux Wayland/X11 WebKitGTK hardening.
- **Pre-Release Tooling:** 1-command `scripts/sync-brand-assets.mjs` for Phase 11 logo swaps, `scripts/verify-licenses.mjs`, `scripts/verify-zero-ci.mjs`, and ready-to-enable `docs/ci-templates/`.
