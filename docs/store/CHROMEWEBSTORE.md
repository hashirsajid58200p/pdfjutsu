# Chrome Web Store Submission Pack — PDFJutsu

## Store Metadata
- **Extension Name:** `PDFJutsu: Free Offline PDF Editor (Same Font)`
- **Short Name:** `PDFJutsu`
- **Category:** Productivity
- **Homepage / Privacy URL:** `https://pdfjutsu.com` / `https://pdfjutsu.com/privacy`

## Short Description (127 / 132 chars)
Edit PDF text in place while keeping original fonts, layout, and Urdu/Arabic RTL intact. 100% offline, zero cloud uploads.

## Permission Justifications (Minimal MV3 Surface)
| Permission | Justification |
| :--- | :--- |
| `activeTab` | Detects when the currently active browser tab is viewing a `.pdf` URL so the popup can offer a 1-click "Edit Current Tab PDF" shortcut. Zero background tracking. |
| `storage` | Stores user theme preference (Light/Dark/System) locally. |
| `unlimitedStorage` | Stores local crash-safe work-in-progress PDF drafts in browser-local IndexedDB/OPFS so large PDFs are never lost on accidental tab close. |
| `contextMenus` | Adds a single right-click `"Edit with PDFJutsu (Offline)"` menu item on PDF links and pages. |

## Remote Code & Privacy Declaration
- **Remote code execution:** None. All JavaScript, React UI, PDFium WASM, HarfBuzz WASM, and SIL OFL fallback fonts are bundled locally inside the extension archive (`script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`).
- **Data collection:** None. Zero user data is collected, transmitted, or sold.
