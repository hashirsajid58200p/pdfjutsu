# PDFJutsu Post-Launch Roadmap (Phase 11+)

## Phase 11 — Final Brand Artwork & Mascots (Owner-Led)
- Drop final high-resolution `PDFJutsu` icons, horizontal lockups, and optional mascots into `brand/`.
- Run `node scripts/sync-brand-assets.mjs` to update Web, Extension, and Desktop icons in one command.
- Refresh OG card (`1200x630`) and README screenshots.

## Phase 12 — Public Launch & CI/CD Activation (After GitHub Actions Reset)
- Purchase `pdfjutsu.com` and configure Cloudflare Workers Static Assets.
- Move tested YAML workflows from `docs/ci-templates/` into `.github/workflows/`.
- Tag `v0.1.0` to build signed/notarized Windows NSIS/MSI, macOS Universal DMG, and Linux deb/AppImage installers.
- Submit `apps/extension/.output/extension-0.1.0-{chrome,firefox}.zip` to Chrome Web Store, Microsoft Edge Add-ons, and Firefox AMO.

## Phase 13 — Optional Local OCR for Scanned PDFs (Strictly Permissive)
- Integrate local on-device OCR (e.g., `tesseract.js` Apache-2.0 or native Apple Vision / Windows OCR API via Rust in Desktop) for `isScanned: true` pages.
- Place invisible searchable text layer or editable font-matched replacement runs while preserving scanned background cleanly.

## Phase 14 — Layout-Preserving PDF Translation (Strictly Non-AGPL)
- **Hard License Rule:** NEVER bundle or copy AGPL projects (`BabelDOC`, `PDFMathTranslate`, `MuPDF`).
- Build a clean-room MIT/Apache-2.0 layout-preserving translation pipeline directly on `@pdfjutsu/engine`'s geometry-aware paragraph model + HarfBuzz RTL shaper + user-chosen local LLM / BYOK API endpoint, preserving exact bounding boxes, columns, and fonts.

## Phase 15 — Mobile Apps (iOS & Android Capacitor) & Sustainable Optional Pro Add-Ons
- Wrap `@pdfjutsu/engine` + `@pdfjutsu/ui` in Capacitor following [MOBILE-READINESS.md](./MOBILE-READINESS.md).
- Keep core same-font editing, RTL shaping, and offline privacy **100% free forever**; evaluate optional paid convenience packs (batch CLI automation, enterprise font bundles, Apple IAP / Google Play Billing compliance) only after core adoption.
