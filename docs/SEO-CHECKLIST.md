# SEO & Search Readiness Checklist (`pdfjutsu.com`)

## Locked Metadata
- **Primary `<title>`:** `PDFJutsu — Free Offline PDF Editor (Keep Same Font & Layout)`
- **Primary H1:** `Edit PDF without changing font or format — free & 100% offline.`
- **Extension Title:** `PDFJutsu: Free Offline PDF Editor (Same Font)`
- **Future Store Titles (<=30 chars):** `PDFJutsu: Offline PDF Editor` (28 chars)

## Pre-Rendered Static HTML Routes (Verified in `apps/web/dist/`)
1. `/` — Flagship landing page with interactive Invoice & Urdu RTL same-font demo
2. `/app` — Zero-signup offline Web Studio
3. `/edit-pdf-without-changing-font` — Targets `edit pdf without changing font or format`
4. `/edit-pdf-same-font` — Targets `pdf editor same font`, `edit pdf with same font`
5. `/edit-pdf-without-losing-formatting` — Targets `edit pdf without losing formatting`
6. `/why-does-the-font-change-when-i-edit-a-pdf` — Technical explainer guide (subset fonts, ToUnicode, kerning)
7. `/urdu-arabic-pdf-editor` — Targets `urdu arabic pdf editor`
8. `/offline-pdf-editor` — Targets `free offline pdf editor`
9. `/download` — Cross-platform Web, Extension, Desktop downloads
10. `/privacy` — Verifiable zero-upload privacy policy

## Technical SEO Verification
- [x] Unique `<title>`, `<meta name="description">`, `<link rel="canonical">`, OpenGraph, and Twitter tags per route
- [x] Crawl-ready static HTML inside `apps/web/dist/<route>/index.html` (no JS hydration required for Googlebot)
- [x] Valid `sitemap.xml` and `robots.txt`
- [x] Valid JSON-LD (`SoftwareApplication`, `WebApplication`, `FAQPage`)
- [ ] Phase 11: Add final `1200x630` branded `og-image.png`
- [ ] Phase 12: Connect `pdfjutsu.com` in Cloudflare Workers and submit `https://pdfjutsu.com/sitemap.xml` to Google Search Console & Bing Webmaster Tools
