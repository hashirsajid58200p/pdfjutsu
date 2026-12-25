# Security Policy — PDFJutsu

## Local-Only Security Model
- **Zero Cloud Attack Surface:** PDFJutsu has no file upload server, no authentication database, and no remote script loader.
- **Strict Content Security Policy:**
  - Extension MV3: `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`
  - Desktop Tauri v2: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost`
- **Atomic Crash-Safe Writes (Desktop):** Saved PDFs are written to a hidden sibling `.tmp` file, flushed via `sync_all()`, and atomically renamed so crashes or invalid buffers never corrupt existing files.
- **Digital Signature Protection:** PDFs containing `/Sig` / `ByteRange` cryptographic signatures are flagged automatically before editing and default to saving a non-overwriting copy (`<name>-edited.pdf`).
- **License & Supply-Chain Guard:** `node scripts/verify-licenses.mjs` audits all installed dependencies to block forbidden AGPL/GPL packages.

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories at https://github.com/hashirsajid58200p/pdfjutsu/security/advisories/new or open a responsible disclosure report. Do not post exploit payloads for active user vulnerabilities publicly before coordination.
