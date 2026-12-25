# Privacy Policy — PDFJutsu

**Effective Date:** December 25, 2026  
**Product:** PDFJutsu (`pdfjutsu.com`, Browser Extension, Desktop App)  
**Developer:** Hashir Sajid  
**Source Code:** https://github.com/hashirsajid58200p/pdfjutsu

---

## Summary

**PDFJutsu collects zero user data and uploads zero PDF files.** Every PDF inspection, in-place text edit, 5-tier font lookup, HarfBuzz Urdu/Arabic RTL shaping pass, pixel-diff calculation, and file save executes 100% locally on your own device.

---

## 1. Data We Never Collect
- PDF contents, filenames, embedded fonts, images, or digital signatures
- Personal information, email addresses, IP addresses, or device identifiers
- Analytics, usage telemetry, crash reports, or third-party tracking beacons

## 2. Local-Only Storage
- **Web & Browser Extension:** Optional crash-safe work-in-progress drafts and theme preferences are saved strictly in your browser's local IndexedDB/localStorage. Clearing site data or uninstalling removes them immediately.
- **Desktop App:** Recent file history is saved locally in your OS user data folder (`$APPLOCALDATA/pdfjutsu/recent-files.json`). Local OS fonts are read strictly on-device via Rust `fontdb` to match embedded PDF typography and never leave your machine.

## 3. Permissions (Browser Extension MV3)
| Permission | Purpose |
| :--- | :--- |
| `activeTab` | Detects if the active tab is a `.pdf` URL for 1-click popup launch. |
| `storage` | Persists light/dark theme preference locally. |
| `unlimitedStorage` | Stores local crash-safe PDF drafts in browser IndexedDB. |
| `contextMenus` | Adds `"Edit with PDFJutsu (Offline)"` to right-click menu on PDF links/pages. |

Zero `<all_urls>` host permissions. Zero remote code execution.

## 4. Contact
Open an issue at https://github.com/hashirsajid58200p/pdfjutsu/issues.
