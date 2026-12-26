export type PlatformId = "macos" | "windows" | "linux";
export type DownloadTabId = PlatformId | "extension" | "web";

export function detectPlatform(): PlatformId {
  if (typeof navigator === "undefined") return "windows";
  const ua = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "windows";
}

export function detectBrowserName(): "Chrome" | "Edge" | "Firefox" {
  if (typeof navigator === "undefined") return "Chrome";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("edg/")) return "Edge";
  if (ua.includes("firefox")) return "Firefox";
  return "Chrome";
}

export function getPlatformDisplayName(platform: PlatformId): string {
  switch (platform) {
    case "macos":
      return "macOS";
    case "linux":
      return "Linux";
    default:
      return "Windows";
  }
}

export function readInitialDownloadTabFromUrl(): DownloadTabId {
  if (typeof window !== "undefined") {
    const os = new URLSearchParams(window.location.search).get("os")?.toLowerCase();
    if (os === "macos" || os === "windows" || os === "linux" || os === "extension" || os === "web") {
      return os;
    }
  }
  return detectPlatform();
}
