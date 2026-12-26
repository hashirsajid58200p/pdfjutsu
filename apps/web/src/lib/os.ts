export type BrowserId = "chrome" | "edge" | "firefox";
export type DownloadTabId = BrowserId | "web";

export function detectBrowserId(): BrowserId {
  if (typeof navigator === "undefined") return "chrome";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("edg/")) return "edge";
  if (ua.includes("firefox")) return "firefox";
  return "chrome";
}

export function getBrowserDisplayName(browser: BrowserId): string {
  switch (browser) {
    case "edge":
      return "Edge";
    case "firefox":
      return "Firefox";
    default:
      return "Chrome";
  }
}

export function readInitialDownloadTabFromUrl(): DownloadTabId {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const key = (params.get("browser") || params.get("tab") || "").toLowerCase();
    if (key === "chrome" || key === "edge" || key === "firefox" || key === "web") {
      return key;
    }
  }
  return detectBrowserId();
}
