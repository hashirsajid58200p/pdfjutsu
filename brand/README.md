# PDFJutsu — Placeholder Brand Kit & Phase 11 Swap Guide

This directory holds clean, geometric placeholder SVG icons and wordmark lockups for Phases 1–10.
In **Phase 11**, replace the files below with your final illustrated PDFJutsu logo/mascots and run **one command** to regenerate every web, extension, and desktop icon automatically:

```bash
node scripts/sync-brand-assets.mjs
```

---

## Brand Palette

| Swatch | Hex | Role |
| :--- | :--- | :--- |
| **Sumi Obsidian** | `#0B0B0D` | Dark app surface, icon container, dark lockup ground |
| **Washi Paper** | `#F6F5F0` | Light app surface, document sheet, text on dark |
| **Hanko Vermilion** | `#D93829` | Primary brand seal, active edit indicator, CTA accent |
| **Exact Jade** | `#15803D` / `#22C55E` | Tier 1 exact embedded font verified badge |
| **Honest Amber** | `#B45309` / `#F59E0B` | Tier 2–4 metric-matched fallback badge |

---

## Phase 11 Drop-In Asset Slots

| Path | Format / Size | Synced Targets (`scripts/sync-brand-assets.mjs`) |
| :--- | :--- | :--- |
| `brand/icons/pdfjutsu-icon-dark.svg` (or `pdfjutsu-icon-dark-1024.png`) | SVG or 1024×1024 PNG | Web favicon + `/brand/icon-dark.png`, Extension `icons/icon-{16,32,48,96,128}.png`, Desktop `src-tauri/icons/{32x32,128x128,128x128@2x}.png`, `icon.ico`, `icon.icns` |
| `brand/icons/pdfjutsu-icon-light.svg` (or `pdfjutsu-icon-light-1024.png`) | SVG or 1024×1024 PNG | Web `/brand/icon-light.png` & light-mode README/docs |
| `brand/lockups/pdfjutsu-lockup-dark.svg` | Horizontal SVG | Dark navbar, OG card, dark README |
| `brand/lockups/pdfjutsu-lockup-light.svg` | Horizontal SVG | Light navbar, print docs, light README |
| `brand/mascots/` *(optional Phase 11)* | 512×512 transparent PNG | Empty state, offline privacy badge, 404 page |
