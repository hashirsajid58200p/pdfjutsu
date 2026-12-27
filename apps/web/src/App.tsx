import React, { useCallback, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import ClickSpark from "@/components/reactbits/ClickSpark";
import { SiteChrome } from "@/components/SiteChrome";
import { SEO_PAGES } from "@/data/seoPages";
import { DownloadPage } from "@/pages/DownloadPage";
import { LandingPage } from "@/pages/LandingPage";
import { PrivacyPage } from "@/pages/PrivacyPage";
import { SeoLandingPage } from "@/pages/SeoLandingPage";
import { WebStudioPage } from "@/pages/WebStudioPage";

function normalizeRoute(pathname: string): string {
  const pathOnly = pathname.split("?")[0]?.split("#")[0] || "/";
  return pathOnly.replace(/\/+$/, "") || "/";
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

  useEffect(() => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = `https://pdfjutsu.com${route === "/" ? "/" : route}`;
    }
    const seo = SEO_PAGES[route];
    if (seo) {
      document.title = seo.title;
    } else if (route === "/app") {
      document.title = "PDFJutsu Offline Web Studio — Edit PDF In-Place (Zero Uploads)";
    } else if (route === "/download") {
      document.title = "PDFJutsu Browser Extension — Chrome, Edge, Firefox & Web Studio";
    } else if (route === "/privacy") {
      document.title = "Privacy Policy — PDFJutsu (Zero Uploads, Zero Telemetry)";
    } else {
      document.title = "PDFJutsu — Free Offline PDF Editor (Keep Same Font & Layout)";
    }
  }, [route]);

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window === "undefined") return;
    const url = new URL(nextPath, window.location.origin);
    const norm = normalizeRoute(url.pathname);
    if (window.location.pathname + window.location.search !== url.pathname + url.search) {
      window.history.pushState({}, "", url.pathname + url.search);
    }
    setRoute(norm);
    window.scrollTo({ top: 0 });
  }, []);

  if (route === "/app") {
    return (
      <StudioErrorBoundary>
        <WebStudioPage onBackHome={() => navigate("/")} />
      </StudioErrorBoundary>
    );
  }

  const seoPage = SEO_PAGES[route];

  let view: React.ReactNode;
  if (route === "/download") {
    view = <DownloadPage onNavigate={navigate} />;
  } else if (route === "/privacy") {
    view = (
      <SiteChrome currentPath={route} onNavigate={navigate}>
        <PrivacyPage />
      </SiteChrome>
    );
  } else if (seoPage) {
    view = (
      <SiteChrome currentPath={route} onNavigate={navigate}>
        <SeoLandingPage page={seoPage} onNavigate={navigate} />
      </SiteChrome>
    );
  } else {
    view = <LandingPage onNavigate={navigate} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <ClickSpark sparkColor="#FF5A4A" sparkSize={8} sparkRadius={18} sparkCount={6}>
        {view}
      </ClickSpark>
    </MotionConfig>
  );
};
