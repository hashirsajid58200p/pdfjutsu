<p align="center">
  <img src="./brand/icons/pdfjutsu-icon-dark-512.png" width="96" height="96" alt="PDFJutsu logo" />
</p>

<h1 align="center">PDFJutsu</h1>

<p align="center">
  <strong>Free, 100% offline, on-device Same-Font PDF Editor for Web, Browser Extension, and Desktop.</strong><br />
  Edit existing PDF text in place while keeping original fonts, kerning, layout, and Urdu/Arabic RTL script intact — zero cloud uploads, zero silent font swaps.
</p>

<p align="center">
  <a href="https://pdfjutsu.com"><img src="https://img.shields.io/badge/Website-pdfjutsu.com-C83223?style=flat-square&logoColor=FFFFFF" alt="Website pdfjutsu.com" /></a>
  <img src="https://img.shields.io/badge/Version-v0.1.0-0B0B0D?style=flat-square" alt="Version v0.1.0" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Offline-15803D?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Engine-PDFium%20%2B%20HarfBuzz%20WASM-18181D?style=flat-square" alt="PDFium and HarfBuzz WASM" />
  <img src="https://img.shields.io/badge/License-MIT-46474F?style=flat-square" alt="MIT License" />
</p>

---

## Visual Previews (Real Local Captures)

![PDFJutsu — Same font, zero uploads](./apps/web/public/og-image.png)

| In-Place Same-Font Editing | Before / After Proof (`0.00%` Outside Drift) |
| :---: | :---: |
| <img src="./docs/store/screenshots/01-overview-1280x800.png" width="440" alt="In-place invoice edit with honest font status" /> | <img src="./docs/store/screenshots/02-before-after-1280x800.png" width="440" alt="Before and After split-slider proof showing 0.00% outside pixel drift" /> |
| *Click any line directly on the PDF and edit in place* | *Verify untouched regions stayed pixel-identical before saving* |

| Urdu & Arabic RTL Support | Fonts & Page Organizer |
| :---: | :---: |
| <img src="./docs/store/screenshots/03-rtl-1280x800.png" width="440" alt="Connected Urdu and Arabic right-to-left editing" /> | <img src="./docs/store/screenshots/04-inspector-1280x800.png" width="440" alt="Inspect built-in fonts and organize PDF pages offline" /> |
| *Connected right-to-left letters with intact numbers* | *Upload custom .ttf/.otf fonts, rotate, reorder, or merge* |

---

## Core Differentiators

- **Honest 5-Tier Font Resolution (Zero Silent Substitutions):**
  1. **Tier 1 — Embedded PDF Font:** Inspects embedded OpenType `cmap` and `.notdef` glyph path fingerprints; edits directly in place when all glyphs exist.
  2. **Tier 2 — Local OS System Font:** Native Rust `fontdb` scanner in Desktop (`Windows`, `macOS`, `Linux`) or Local Font Access API in supported browsers.
  3. **Tier 3 — Offline Cached Open Font:** Reuses locally cached open-source fonts from IndexedDB/OPFS.
  4. **Tier 4 — Metric-Compatible Free Font:** Bundles SIL OFL `Liberation Sans/Serif/Mono` + `Noto Naskh Arabic` / `Noto Nastaliq Urdu` so line widths never shift.
  5. **Tier 5 — User `.ttf` / `.otf` Upload:** Drop any local brand font directly into the inspector.
- **First-Class Urdu & Arabic RTL Support:** Local **HarfBuzz `15.0.0` WASM** (`harfbuzzjs`) + Unicode **BiDi UAX #9** (`bidi-js`) keeps cursive Urdu/Arabic letters connected, Lam-Alef ligatures formed, and inline English/digits LTR.
- **Pixel-Safe In-Place Editing:** Targeted PDFium content updates + built-in **Before / After Diff** verifying `0.00%` unintended pixel drift across multi-column memos, vector flyers, tables, and invoices.
- **Real-World Edge-Case Honesty:** Automatically flags scanned image-only PDFs (offering clean overlay text) and digitally signed `/Sig` ByteRange PDFs (defaulting to non-overwriting `-edited.pdf` copies).
- **100% Offline & Free Core:** Zero accounts, zero telemetry, zero cloud uploads — verified by automated Playwright network assertions.

---

## Monorepo Architecture

```text
pdfjutsu/
├── packages/
│   ├── shared/              # Platform adapter interfaces, types, metric-compatible font map
│   ├── engine/              # PDFium WASM + HarfBuzz WASM + BiDi + 5-Tier Font Resolver + Pixel Diff
│   └── ui/                  # Shared React 19 + Washi/Sumi Studio UI (Canvas, FontBadge, Before/After Diff)
├── apps/
│   ├── web/                 # pdfjutsu.com marketing site, 10 pre-rendered SEO routes & /app Web Studio
│   ├── extension/           # WXT Manifest V3 Extension (Chrome, Edge, Firefox) with bundled local WASM
│   └── desktop/             # Tauri v2 + Rust (crates/pdfjutsu-native: OS fontdb scanner + atomic save)
├── fixtures/pdfs/           # 9 real-world PDF fixture categories + deterministic generator
├── brand/                   # Placeholder geometric SVGs + Phase 11 drop-in slots
├── scripts/                 # sync-brand-assets.mjs, verify-licenses.mjs, verify-zero-ci.mjs
└── docs/                    # PHASE-0-BENCHMARK, ENGINE-CONTRACT, ARCHITECTURE, QA-REPORT, store/, ci-templates/
```

---

## Build & Verify Locally

Requires **Node.js 20+**, **pnpm 12+**, and **Rust (stable)** with Tauri v2 system dependencies.

```bash
# Install all workspace dependencies
pnpm install

# Full local verification (Zero-CI guard, License audit, Typecheck, Build, Engine & Rust tests)
node scripts/verify-zero-ci.mjs && \
node scripts/verify-licenses.mjs && \
pnpm -r typecheck && \
pnpm -r build && \
pnpm test && \
cargo test --manifest-path apps/desktop/Cargo.toml

# Run Playwright E2E (Web Studio, 10 SEO routes, Zero-Upload proof & Unpacked MV3 Extension)
pnpm exec playwright test

# Package Browser Extension Zips locally (Chrome/Edge & Firefox MV3 + AMO sources)
pnpm --filter extension zip:chrome
pnpm --filter extension zip:firefox

# Sync final Phase 11 icons from brand/ across Web, Extension & Desktop in 1 command
node scripts/sync-brand-assets.mjs
```

See [docs/HANDOFF-PHASE-11-12.md](./docs/HANDOFF-PHASE-11-12.md) for the exact Phase 11 (final brand artwork swap) and Phase 12 (CI/CD activation & public launch) checklist.

---

## Support & Follow

<p align="center">
  <a href="https://pdfjutsu.com"><img src="https://img.shields.io/badge/Website-pdfjutsu.com-0B0B0D?style=for-the-badge" alt="PDFJutsu Website" /></a>
  <a href="https://www.patreon.com/c/HashirSajid"><img src="https://img.shields.io/badge/Tip%20Me-Patreon-FF424D?style=for-the-badge&logo=patreon&logoColor=white" alt="Tip me on Patreon" /></a>
  <a href="https://x.com/hs58200p"><img src="https://img.shields.io/badge/Follow%20on%20X-%40hs58200p-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow on X" /></a>
  <a href="https://discord.com/users/1348037205976940547"><img src="https://img.shields.io/badge/Discord-hashirsajid58200p-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Connect on Discord" /></a>
  <a href="https://github.com/hashirsajid58200p"><img src="https://img.shields.io/badge/GitHub-hashirsajid58200p-181717?style=for-the-badge&logo=github&logoColor=white" alt="Follow on GitHub" /></a>
</p>
