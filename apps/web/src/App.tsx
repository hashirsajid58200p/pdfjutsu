import React, { useCallback, useEffect, useState } from "react";
import {
  applyThemePreference,
  readStoredTheme,
  toggleNextTheme,
  type ThemePreference,
} from "@pdfjutsu/ui";
import { SiteChrome } from "./components/SiteChrome.js";
import { SEO_PAGES } from "./data/seoPages.js";
import { DownloadPage } from "./pages/DownloadPage.js";
import { LandingPage } from "./pages/LandingPage.js";
import { PrivacyPage } from "./pages/PrivacyPage.js";
import { SeoLandingPage } from "./pages/SeoLandingPage.js";
import { WebStudioPage } from "./pages/WebStudioPage.js";

function normalizeRoute(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  return trimmed;
}

class StudioErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            minHeight: "100dvh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            background: "var(--bg-canvas)",
            color: "var(--text-primary)",
          }}
        >
          <div
            style={{
              maxWidth: 480,
              width: "100%",
              padding: 24,
              borderRadius: "var(--radius-lg)",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-surface)",
              boxShadow: "var(--shadow-sheet)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.25rem" }}>
              Something went wrong in PDFJutsu Studio
            </h1>
            <p
              className="pj-mono"
              style={{
                margin: 0,
                padding: 10,
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-elevated)",
                color: "var(--status-danger)",
                fontSize: "0.78rem",
                overflowWrap: "anywhere",
              }}
            >
              {this.state.error.message || "Unexpected rendering error."}
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="pj-btn pj-btn-primary"
                onClick={() => window.location.reload()}
              >
                Reload Studio
              </button>
              <button
                type="button"
                className="pj-btn"
                onClick={() => this.setState({ error: null })}
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<string>(() =>
    typeof window !== "undefined" ? normalizeRoute(window.location.pathname) : "/",
  );
  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    typeof window !== "undefined" ? readStoredTheme() : "system",
  );

  useEffect(() => {
    applyThemePreference(themePref);
  }, [themePref]);

  useEffect(() => {
    const canonicalUrl = `https://pdfjutsu.com${route === "/" ? "/" : route}`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = canonicalUrl;
    }
    const seo = SEO_PAGES[route];
    let nextTitle = "PDFJutsu — Free Offline PDF Editor (Keep Same Font & Layout)";
    let nextDesc =
      "Edit existing PDF text in place while keeping original fonts, kerning, layout, and Urdu/Arabic RTL script intact. Free & 100% offline with zero cloud uploads.";

    if (seo) {
      nextTitle = seo.title;
      nextDesc = seo.description;
    } else if (route === "/app") {
      nextTitle = "PDFJutsu Offline Web Studio — Edit PDF In-Place (Zero Uploads)";
      nextDesc =
        "Open any local PDF directly in your browser. Runs PDFium and HarfBuzz WebAssembly 100% on-device with zero uploads and zero signups.";
    } else if (route === "/download") {
      nextTitle = "Download PDFJutsu — Web, Browser Extension & Desktop (Win/Mac/Linux)";
      nextDesc =
        "Run PDFJutsu instantly in your browser, install the Chrome/Edge/Firefox MV3 extension, or download the native Desktop app for Windows, macOS, and Linux.";
    } else if (route === "/privacy") {
      nextTitle = "Privacy Policy — PDFJutsu (Zero Uploads, Zero Telemetry)";
      nextDesc =
        "PDFJutsu collects zero user data and uploads zero PDF files. Everything runs 100% locally on your device.";
    } else if (route !== "/") {
      nextTitle = "Page Not Found — PDFJutsu";
      nextDesc = "The requested page was not found on pdfjutsu.com.";
    }

    document.title = nextTitle;
    document.querySelector('meta[name="description"]')?.setAttribute("content", nextDesc);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", nextTitle);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", nextDesc);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
  }, [route]);

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const norm = normalizeRoute(nextPath);
    if (norm !== route) {
      window.history.pushState({}, "", norm);
      setRoute(norm);
      window.scrollTo({ top: 0 });
    }
  }, [route]);

  if (route === "/app") {
    return (
      <StudioErrorBoundary>
        <WebStudioPage onBackHome={() => navigate("/")} />
      </StudioErrorBoundary>
    );
  }

  const seoPage = SEO_PAGES[route];

  return (
    <SiteChrome
      currentPath={route}
      onNavigate={navigate}
      themePref={themePref}
      onToggleTheme={() => setThemePref((cur) => toggleNextTheme(cur))}
    >
      {route === "/" ? (
        <LandingPage onNavigate={navigate} />
      ) : route === "/download" ? (
        <DownloadPage onNavigate={navigate} />
      ) : route === "/privacy" ? (
        <PrivacyPage />
      ) : seoPage ? (
        <SeoLandingPage page={seoPage} onNavigate={navigate} />
      ) : (
        <section className="site-section" style={{ borderBottom: 0 }}>
          <div className="site-container" style={{ maxWidth: 640, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <span className="pj-mono" style={{ fontSize: "0.85rem", color: "var(--accent)", fontWeight: 600 }}>
              404
            </span>
            <h1 className="site-h1" style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.4rem)" }}>
              Page not found
            </h1>
            <p className="site-lead" style={{ margin: 0 }}>
              That route doesn&apos;t exist on PDFJutsu. Head back home or open the offline Web Studio directly.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 6, flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" className="pj-btn pj-btn-primary" onClick={() => navigate("/app")}>
                Open Offline Studio
              </button>
              <button type="button" className="pj-btn" onClick={() => navigate("/")}>
                Back to Home
              </button>
            </div>
          </div>
        </section>
      )}
    </SiteChrome>
  );
};
