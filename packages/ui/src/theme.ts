export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "pdfjutsu-color-scheme";

export function readStoredTheme(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Blocked storage — fall back to system
  }
  return "system";
}

export function getResolvedTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "light" || pref === "dark") return pref;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function applyThemePreference(pref: ThemePreference): void {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const metaValue = pref === "system" ? "light dark" : pref;
  if (meta) {
    meta.content = metaValue;
  }
  if (pref === "system") {
    document.documentElement.removeAttribute("data-theme");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  } else {
    document.documentElement.setAttribute("data-theme", pref);
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // Ignore
    }
  }
}

export function toggleNextTheme(currentPref: ThemePreference): ThemePreference {
  const rendered = getResolvedTheme(currentPref);
  const target: "light" | "dark" = rendered === "dark" ? "light" : "dark";
  const systemDark =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const systemScheme: "light" | "dark" = systemDark ? "dark" : "light";
  const nextPref: ThemePreference = target === systemScheme ? "system" : target;
  applyThemePreference(nextPref);
  return nextPref;
}
