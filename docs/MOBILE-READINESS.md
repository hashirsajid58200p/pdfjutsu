# Mobile Readiness Blueprint — Phase 11+ (iOS & Android via Capacitor)

Mobile apps are intentionally deferred past Phase 10, while every architectural boundary in `@pdfjutsu/shared`, `@pdfjutsu/engine`, and `@pdfjutsu/ui` is already mobile-ready.

---

## 1. Zero-Rewrite Adapter Wiring

Because `@pdfjutsu/engine` and `@pdfjutsu/ui` have zero `@tauri-apps/*` or `chrome.*` imports, wrapping them in `apps/mobile` (Capacitor 7) requires implementing only three small adapters:

| Adapter | Mobile Implementation (`apps/mobile/src/adapters/`) |
| :--- | :--- |
| `FileAdapter` | Capacitor Document Picker + `@capacitor/filesystem` + native Share Sheet export |
| `FontAdapter` | Thin Swift (`CTFontManagerCopyAvailableFontURLs`) / Kotlin (`/system/fonts` scanner) Capacitor plugin returning local OS font bytes for Tier 2 matching |
| `StorageAdapter` | `@capacitor/filesystem` app-private `Directory.Data` crash-safe draft snapshots |

---

## 2. Critical Platform Compliance Guardrails (Phase 11+)

1. **Android 16 KB Memory Page Size Compliance:**
   - Google Play mandates 16 KB ELF alignment for all native `.so` libraries on Android 15+.
   - Keeping the initial mobile build on WebView WebAssembly (`pdfium.wasm` + `harfbuzz.wasm`) avoids native `.so` alignment pitfalls immediately; when adding an optional native PDFium C++ bridge later, compile with NDK r28+ and `-Wl,-z,max-page-size=16384`.
2. **Large-File WebView Memory Thresholds (iOS WKWebView Jetsam):**
   - WKWebView jetsam limits typically kick in around 300–450 MB per web content process.
   - Enforce `MAX_CACHED_RENDERS = 4`, `MAX_UNDO_SNAPSHOTS = 5`, and `scale <= 1.25` when `isMobileWebView` is detected; for >50 MB PDFs on iOS, route through a native PDFium plugin (MegaPDF Apache-2.0 strategy).
3. **Apple App Store Review Guideline 4.2 (Minimum Functionality):**
   - Provide real native value beyond a bare website wrapper: iOS Files.app "Open In PDFJutsu" document handler (`CFBundleDocumentTypes` for `com.adobe.pdf`), offline iOS system font matching (Tier 2), Haptic feedback on edit confirmation, and full Airplane Mode operation.
   - Store title locked at 28/30 chars: **`PDFJutsu: Offline PDF Editor`**.
