<p align="center">
  <img src="./brand/icons/pdfjutsu-icon-dark-512.png" width="96" height="96" alt="PDFJutsu logo" />
</p>

<h1 align="center">PDFJutsu</h1>

<p align="center">
  <strong>Free, 100% offline, on-device PDF text editor (in active development).</strong><br />
  Edit supported Latin PDF text directly in your browser with zero cloud uploads, honest font-fallback reporting, and automatic rollback if an edit would corrupt the page.
</p>

<p align="center">
  <a href="https://pdfjutsu.com"><img src="https://img.shields.io/badge/Website-pdfjutsu.com-C83223?style=flat-square&logoColor=FFFFFF" alt="Website pdfjutsu.com" /></a>
  <img src="https://img.shields.io/badge/Version-v0.1.0-0B0B0D?style=flat-square" alt="Version v0.1.0" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Offline-15803D?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Engine-PDFium%20%2B%20HarfBuzz%20WASM-18181D?style=flat-square" alt="PDFium and HarfBuzz WASM" />
  <img src="https://img.shields.io/badge/License-MIT-46474F?style=flat-square" alt="MIT License" />
</p>

---

## Current Support Status (Verified Against 50 Real PDFs)

See [docs/BASELINE.md](./docs/BASELINE.md) for the full 50-PDF pixel and text extraction audit.

| Capability | Status | Notes |
| :--- | :--- | :--- |
| **Single-object Latin text editing** | Supported (Phase 1) | Uses embedded font when glyphs exist; reports fallback font transparently when subset glyphs are missing |
| **Never-break-a-file safety checks** | Supported (Phase 1) | Pre-edit HarfBuzz glyph coverage check + post-edit render, overlap, and margin check with automatic rollback |
| **Read-only, signed, scanned & legacy CMap detection** | Supported (Phase 1) | Refuses `modify=none` and unreadable CMap lines; locks signed PDFs by default; flags image-only scans |
| **Multi-object lines & wrapped paragraph reflow** | In progress (Phase 2) | Currently disabled on fragmented lines to prevent old and new text from overlapping |
| **Urdu (Naskh & Nastaliq) & Arabic** | Disabled (Phases 2–3) | Disabled in the editor until line grouping, HarfBuzz CID glyph positioning, and Unicode search pass tests |
| **Hindi (Devanagari) & Chinese (CJK)** | Disabled (Phases 3–4) | Refused cleanly instead of printing missing-glyph boxes; script fonts and shaping planned for Phases 3–4 |

> **Scope note:** Web Studio (`apps/web`) is the active build target. `apps/extension` and `apps/desktop` are frozen until the web editor passes Phase 4.

---

## Core Architecture & Safety Guarantees

- **Pre-Edit Glyph Coverage & Honest Font Reporting:** Inspects embedded font glyph coverage first, verifies every shaped glyph exists via HarfBuzz before applying, and clearly reports whenever a local or bundled fallback font (`Liberation Sans/Serif/Mono`) is used instead of the original subset.
- **Post-Edit Render Verification & Automatic Rollback:** Renders the edited page area after writing and verifies that old text was replaced, no new text collisions or page-margin overflows occurred, and outside regions stayed intact — rolling back byte-for-byte with an explanation on any failure.
- **Honest Refusals for Unsupported Cases:** Disables editing on fragmented multi-object lines, legacy non-Unicode CMaps, `modify=none` restricted PDFs, and scripts not yet proven by tests (Urdu, Arabic, Hindi, Chinese). Digitally signed `/Sig` PDFs are locked by default and save to a separate `-edited.pdf` copy.
- **100% On-Device & Free Core:** Zero accounts, zero telemetry, zero cloud uploads — all PDF processing runs locally via PDFium and HarfBuzz WebAssembly.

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
