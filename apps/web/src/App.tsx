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
      document.title = "Download PDFJutsu — Web, Browser Extension & Desktop (Win/Mac/Linux)";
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
    const norm = normalizeRoute(nextPath);
    if (norm !== route) {
      window.history.pushState({}, "", norm);
      setRoute(norm);
      window.scrollTo({ top: 0 });
    }
  }, [route]);

  if (route === "/app") {
    return <WebStudioPage onBackHome={() => navigate("/")} />;
  }

  const seoPage = SEO_PAGES[route];

  return (
    <SiteChrome
      currentPath={route}
      onNavigate={navigate}
      themePref={themePref}
      onToggleTheme={() => setThemePref((cur) => toggleNextTheme(cur))}
    >
      {route === "/download" ? (
        <DownloadPage onNavigate={navigate} />
      ) : route === "/privacy" ? (
        <PrivacyPage />
      ) : seoPage ? (
        <SeoLandingPage page={seoPage} onNavigate={navigate} />
      ) : (
        <LandingPage onNavigate={navigate} />
      )}
    </SiteChrome>
  );
};
