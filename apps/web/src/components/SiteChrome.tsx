import React from "react";
import { Icon } from "@iconify/react";
import moonIcon from "@iconify-icons/ph/moon";
import sunIcon from "@iconify-icons/ph/sun";
import githubIcon from "@iconify-icons/fa6-brands/github";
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

  const linkClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="site-shell">
      <header className="site-nav">
        <div className="site-container site-nav-inner">
          <a href="/" onClick={linkClick("/")} className="site-brand">
            <img
              src="/brand/pdfjutsu-icon-dark.svg"
              width={28}
              height={28}
              alt="PDFJutsu"
              style={{ borderRadius: 7 }}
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
              Same font
            </a>
            <a
              href="/urdu-arabic-pdf-editor"
              onClick={linkClick("/urdu-arabic-pdf-editor")}
              className="site-link"
              aria-current={currentPath === "/urdu-arabic-pdf-editor" ? "page" : undefined}
            >
              Urdu &amp; Arabic
            </a>
            <a
              href="/privacy"
              onClick={linkClick("/privacy")}
              className="site-link"
              aria-current={currentPath === "/privacy" ? "page" : undefined}
            >
              Privacy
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
            <a
              href="https://github.com/hashirsajid58200p/pdfjutsu"
              target="_blank"
              rel="noreferrer"
              className="pj-icon-btn"
              aria-label="PDFJutsu on GitHub"
              title="GitHub"
            >
              <Icon icon={githubIcon} width={16} height={16} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="pj-icon-btn"
              onClick={onToggleTheme}
              aria-label={resolved === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              <Icon icon={resolved === "dark" ? sunIcon : moonIcon} width={16} height={16} aria-hidden="true" />
            </button>
            <a
              href="/app"
              onClick={linkClick("/app")}
              className="pj-btn pj-btn-primary site-nav-cta"
            >
              Open Studio
            </a>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="site-container footer-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <img
                src="/brand/pdfjutsu-icon-dark.svg"
                width={22}
                height={22}
                alt=""
                aria-hidden="true"
                style={{ borderRadius: 5 }}
              />
              <strong style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)", fontSize: "1rem" }}>
                PDFJutsu
              </strong>
            </div>
            <p style={{ margin: 0, lineHeight: 1.55, maxWidth: "32ch" }}>
              Edit PDF text in place without losing the original font or layout. Runs on your device with zero uploads.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Product</strong>
            <a href="/app" onClick={linkClick("/app")} className="site-link">Web Studio</a>
            <a href="/download" onClick={linkClick("/download")} className="site-link">Download</a>
            <a href="/offline-pdf-editor" onClick={linkClick("/offline-pdf-editor")} className="site-link">Offline proof</a>
            <a href="/privacy" onClick={linkClick("/privacy")} className="site-link">Privacy</a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Guides</strong>
            <a href="/edit-pdf-without-changing-font" onClick={linkClick("/edit-pdf-without-changing-font")} className="site-link">Edit PDF without changing font</a>
            <a href="/edit-pdf-same-font" onClick={linkClick("/edit-pdf-same-font")} className="site-link">Same-font PDF editor</a>
            <a href="/why-does-the-font-change-when-i-edit-a-pdf" onClick={linkClick("/why-does-the-font-change-when-i-edit-a-pdf")} className="site-link">Why PDF fonts change</a>
            <a href="/urdu-arabic-pdf-editor" onClick={linkClick("/urdu-arabic-pdf-editor")} className="site-link">Urdu &amp; Arabic PDF editor</a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: "var(--text-primary)", fontSize: "0.85rem" }}>Community</strong>
            <a href="https://github.com/hashirsajid58200p/pdfjutsu" target="_blank" rel="noreferrer" className="site-link">GitHub</a>
            <a href="/edit-pdf-without-losing-formatting" onClick={linkClick("/edit-pdf-without-losing-formatting")} className="site-link">Keep PDF formatting</a>
          </div>
        </div>

        <div className="site-container footer-wordmark" aria-hidden="true">
          PDFJutsu
        </div>
      </footer>
    </div>
  );
};
