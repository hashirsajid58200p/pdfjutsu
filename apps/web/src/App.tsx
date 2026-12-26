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
    if (typeof window === "undefined") return;
    const url = new URL(nextPath, window.location.origin);
    const norm = normalizeRoute(url.pathname);
    if (window.location.pathname + window.location.search !== url.pathname + url.search) {
      window.history.pushState({}, "", url.pathname + url.search);
    }
    setRoute(norm);
    window.scrollTo({ top: 0 });
  }, []);

  // Full offline Studio keeps its own Washi/Sumi theme & zero marketing wrappers
  if (route === "/app") {
    return <WebStudioPage onBackHome={() => navigate("/")} />;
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
