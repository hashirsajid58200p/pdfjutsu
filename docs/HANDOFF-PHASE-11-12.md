# Phase 11 & Phase 12 Handoff Checklist (`PDFJutsu`)

All engineering, testing, pre-rendered SEO pages, browser extension builds, and Tauri v2 + Rust desktop work for **Phases 0–10** are complete locally with **zero active `.github/workflows/`** and **zero publishing triggered**.

---

## Phase 11 — Drop In Final Brand Artwork & Mascots

1. Place your final high-resolution assets into `brand/`:
   - `brand/icons/pdfjutsu-icon-dark-1024.png` (1024×1024 transparent outer corners)
   - `brand/icons/pdfjutsu-icon-light-1024.png` (1024×1024 transparent outer corners)
   - `brand/lockups/pdfjutsu-lockup-dark.svg` & `brand/lockups/pdfjutsu-lockup-light.svg`
   - Optional `brand/mascots/*.png` (512×512 transparent)
2. Regenerate EVERY Web, Extension, and Desktop icon (`PNG`, `ICO`, `ICNS`) in one command:
   ```bash
   node scripts/sync-brand-assets.mjs
   ```
3. Add a final `1200x630` OpenGraph banner at `apps/web/public/og-image.png` and refresh README visual screenshots if desired.
4. Commit locally:
   ```bash
   git add brand/ apps/web/public/ apps/extension/public/icons/ apps/desktop/src-tauri/icons/
   git commit -m "feat(brand): swap in final PDFJutsu icons, lockups, and OG card"
   ```

---

## Phase 12 — Activate CI/CD & Public Launch (After GitHub Actions Reset)

1. **Purchase domain & configure Cloudflare:**
   - Register `pdfjutsu.com` and configure `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` repository secrets in GitHub.
2. **Enable CI/CD workflows (only after monthly Actions quota resets):**
   ```bash
   mkdir -p .github/workflows
   cp docs/ci-templates/*.yml .github/workflows/
   git add .github/workflows/
   git commit -m "ci: enable verification, Cloudflare website deploy, and desktop release workflows"
   ```
3. **Push `main` cleanly (history preserves `72ab908`!):**
   ```bash
   git push origin main
   ```
4. **Deploy Website (`pdfjutsu.com`):**
   - Runs automatically via `.github/workflows/deploy-website.yml`, or locally via:
     ```bash
     pnpm --filter web build && npx --prefix apps/web wrangler deploy
     ```
5. **Cut Desktop Release (`v0.1.0` — Windows NSIS/MSI, macOS Universal DMG, Linux deb/AppImage):**
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
6. **Upload Browser Extension Packages:**
   ```bash
   pnpm --filter extension zip:chrome
   pnpm --filter extension zip:firefox
   ```
   - **Chrome Web Store:** Upload `apps/extension/.output/extension-0.1.0-chrome.zip` using copy in `docs/store/CHROMEWEBSTORE.md`.
   - **Microsoft Edge Add-ons:** Upload `apps/extension/.output/extension-0.1.0-chrome.zip` using copy in `docs/store/EDGE_ADDONS.md`.
   - **Firefox AMO:** Upload `apps/extension/.output/extension-0.1.0-firefox.zip` + source bundle `apps/extension/.output/extension-0.1.0-sources.zip` with `docs/store/BUILD_FIREFOX_REVIEWER.md`.
7. **Submit Sitemap:** Submit `https://pdfjutsu.com/sitemap.xml` to Google Search Console and Bing Webmaster Tools.
