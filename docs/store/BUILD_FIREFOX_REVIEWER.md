# Building PDFJutsu for Firefox (AMO Reviewer Guide)

This source archive reproduces the exact `apps/extension/.output/firefox-mv3` extension bundle submitted to addons.mozilla.org.

## Environment
- **Node.js:** `>= 20.x` (tested on Node 22 / 24 LTS)
- **pnpm:** `>= 10.x` (tested on pnpm 12.5.1)
- **OS:** Linux, macOS, or Windows

## Exact Reproducible Build Commands

```bash
pnpm install --frozen-lockfile
pnpm --filter @pdfjutsu/shared build
pnpm --filter @pdfjutsu/engine build
pnpm --filter @pdfjutsu/ui build
pnpm --filter extension build:firefox
```

The built Firefox MV3 extension is written to:

```text
apps/extension/.output/firefox-mv3/
```

## Security & CSP Verification
- Zero remote code is fetched or executed at runtime (`script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`).
- PDFium (`@embedpdf/pdfium@2.15.1`) and HarfBuzz (`harfbuzzjs@1.6.4`) WASM modules plus SIL OFL fallback fonts are bundled locally by Vite + WXT.
- Zero external network endpoints are contacted during PDF opening, editing, or saving.
