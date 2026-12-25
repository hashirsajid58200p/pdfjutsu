# Desktop Releases Checklist — Windows, macOS & Linux (`apps/desktop`)

## App Identity
- **Product Name:** `PDFJutsu`
- **Bundle Identifier:** `com.pdfjutsu.app`
- **File Associations:** `.pdf` (`application/pdf`, Editor role)

## Target Installers (Built in Phase 12 via `docs/ci-templates/release-desktop.yml`)
- **Windows (x64):** NSIS `.exe` (`currentUser`, LZMA compression) & MSI installer
- **macOS (Apple Silicon + Intel Universal):** Universal `.dmg` (`minimumSystemVersion: "11.0"`)
- **Linux (x64):** `.deb` (`office` section) and `.AppImage`

## Local Build & Verification Commands
```bash
# Build frontend
pnpm --filter desktop build

# Run Rust unit tests & strict Clippy audit
cargo test --manifest-path apps/desktop/Cargo.toml
cargo clippy --manifest-path apps/desktop/Cargo.toml --all-targets -- -D warnings

# Build Linux binary locally (no publishing)
cargo build --release --manifest-path apps/desktop/Cargo.toml
```
