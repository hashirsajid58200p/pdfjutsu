import React from "react";
import { Globe, Laptop, Puzzle } from "lucide-react";

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate }) => {
  return (
    <section className="site-section" style={{ borderBottom: 0 }}>
      <div className="site-container" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <header>
          <h1 className="site-h1" style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.65rem)" }}>
            Download PDFJutsu — Free &amp; 100% Offline
          </h1>
          <p className="site-lead">
            Every target shares the same MIT-licensed PDFium + HarfBuzz core engine. Current build: <code className="pj-mono">v0.1.0</code>.
          </p>
        </header>

        <div className="platform-grid">
          <article className="platform-card">
            <Globe size={22} style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.2rem" }}>Web Studio</h2>
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
              Zero installation. Runs locally inside Chromium, Firefox, or Safari via WebAssembly with offline IndexedDB draft recovery.
            </p>
            <button type="button" className="pj-btn pj-btn-primary" onClick={() => onNavigate("/app")}>
              Open Web Studio
            </button>
          </article>

          <article className="platform-card">
            <Puzzle size={22} style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.2rem" }}>Browser Extension (MV3)</h2>
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
              Chrome, Edge, and Firefox Manifest V3 packages with 100% locally bundled WASM and zero remote code execution.
            </p>
            <span className="pj-mono" style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
              Store publishing prepared for Phase 12 · Build locally via pnpm --filter extension zip
            </span>
          </article>

          <article className="platform-card">
            <Laptop size={22} style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.2rem" }}>Desktop App (Windows, macOS, Linux)</h2>
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
              Native Tauri v2 + Rust binary unlocks full local OS system font discovery (Tier 2), `.pdf` double-click file associations, and atomic safe-save.
            </p>
            <span className="pj-mono" style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
              Windows NSIS/MSI · macOS Universal DMG · Linux deb/AppImage (Release tags in Phase 12)
            </span>
          </article>
        </div>
      </div>
    </section>
  );
};
