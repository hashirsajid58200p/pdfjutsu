import React, { useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { getResolvedTheme, type ThemePreference } from "@pdfjutsu/ui";

export interface SiteChromeProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  themePref: ThemePreference;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const SiteChrome: React.FC<SiteChromeProps> = ({
  currentPath,
  onNavigate,
  themePref,
  onToggleTheme,
  children,
}) => {
  const resolved = getResolvedTheme(themePref);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const linkClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <div className="site-shell">
      <header className="site-nav">
        <div className="site-container site-nav-inner">
          <a
            href="/"
            onClick={linkClick("/")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 9,
              textDecoration: "none",
              color: "var(--text-primary)",
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              fontSize: "1.05rem",
              letterSpacing: "-0.03em",
            }}
          >
            <img
              src={resolved === "dark" ? "/brand/pdfjutsu-icon-dark.svg" : "/brand/pdfjutsu-icon-light.svg"}
              width={28}
              height={28}
              alt="PDFJutsu icon"
              style={{ borderRadius: 6 }}
            />
            <span>
              PDF<span style={{ color: "var(--accent)" }}>Jutsu</span>
            </span>
          </a>

          <nav className="site-nav-links" aria-label="Primary navigation">
            <a
              href="/edit-pdf-without-changing-font"
              onClick={linkClick("/edit-pdf-without-changing-font")}
              className="site-link"
              aria-current={currentPath === "/edit-pdf-without-changing-font" ? "page" : undefined}
            >
              Same-Font Editing
            </a>
            <a
              href="/urdu-arabic-pdf-editor"
              onClick={linkClick("/urdu-arabic-pdf-editor")}
              className="site-link"
              aria-current={currentPath === "/urdu-arabic-pdf-editor" ? "page" : undefined}
            >
              Urdu &amp; Arabic RTL
            </a>
            <a
              href="/why-does-the-font-change-when-i-edit-a-pdf"
              onClick={linkClick("/why-does-the-font-change-when-i-edit-a-pdf")}
              className="site-link"
              aria-current={currentPath === "/why-does-the-font-change-when-i-edit-a-pdf" ? "page" : undefined}
            >
              Why Fonts Change
            </a>
            <a
              href="/download"
              onClick={linkClick("/download")}
              className="site-link"
              aria-current={currentPath === "/download" ? "page" : undefined}
            >
              Download
            </a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="pj-icon-btn"
              onClick={onToggleTheme}
              aria-label={resolved === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {resolved === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
            <a
              href="/app"
              onClick={linkClick("/app")}
              className="pj-btn pj-btn-primary"
              style={{ textDecoration: "none", minHeight: 38, padding: "0 14px" }}
            >
              Open Offline Studio
            </a>
            <button
              type="button"
              className="pj-icon-btn site-mobile-menu-btn"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="site-mobile-drawer" aria-label="Mobile navigation">
            <a href="/edit-pdf-without-changing-font" onClick={linkClick("/edit-pdf-without-changing-font")} className="site-link">
              Same-Font Editing
            </a>
            <a href="/urdu-arabic-pdf-editor" onClick={linkClick("/urdu-arabic-pdf-editor")} className="site-link">
              Urdu &amp; Arabic RTL
            </a>
            <a href="/why-does-the-font-change-when-i-edit-a-pdf" onClick={linkClick("/why-does-the-font-change-when-i-edit-a-pdf")} className="site-link">
              Why Fonts Change
            </a>
            <a href="/offline-pdf-editor" onClick={linkClick("/offline-pdf-editor")} className="site-link">
              100% Offline Proof
            </a>
            <a href="/download" onClick={linkClick("/download")} className="site-link">
              Download
            </a>
            <a href="/privacy" onClick={linkClick("/privacy")} className="site-link">
              Privacy Policy
            </a>
          </nav>
        )}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="site-container footer-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <strong style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)", fontSize: "1rem" }}>
              PDFJutsu
            </strong>
            <p style={{ margin: 0, lineHeight: 1.55, maxWidth: "34ch" }}>
              Free, 100% offline Same-Font PDF Editor for Web, Browser Extension, and Windows/macOS/Linux Desktop. Zero cloud uploads.
            </p>
            <span className="pj-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
              v0.1.0 · MIT Core · pdfjutsu.com
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Product</strong>
            <a href="/app" onClick={linkClick("/app")} className="site-link">Web Studio (/app)</a>
            <a href="/download" onClick={linkClick("/download")} className="site-link">Desktop &amp; Extensions</a>
            <a href="/offline-pdf-editor" onClick={linkClick("/offline-pdf-editor")} className="site-link">100% Offline Proof</a>
            <a href="/privacy" onClick={linkClick("/privacy")} className="site-link">Privacy Policy</a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Guides</strong>
            <a href="/edit-pdf-without-changing-font" onClick={linkClick("/edit-pdf-without-changing-font")} className="site-link">Edit PDF without changing font</a>
            <a href="/edit-pdf-same-font" onClick={linkClick("/edit-pdf-same-font")} className="site-link">PDF editor same font</a>
            <a href="/edit-pdf-without-losing-formatting" onClick={linkClick("/edit-pdf-without-losing-formatting")} className="site-link">Keep PDF formatting</a>
            <a href="/why-does-the-font-change-when-i-edit-a-pdf" onClick={linkClick("/why-does-the-font-change-when-i-edit-a-pdf")} className="site-link">Why PDF fonts change</a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Scripts &amp; Source</strong>
            <a href="/urdu-arabic-pdf-editor" onClick={linkClick("/urdu-arabic-pdf-editor")} className="site-link">Urdu &amp; Arabic RTL Editor</a>
            <a href="https://github.com/hashirsajid58200p/pdfjutsu" target="_blank" rel="noreferrer" className="site-link">GitHub Repository</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
