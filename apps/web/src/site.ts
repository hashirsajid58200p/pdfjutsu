import type { PlatformId } from "@/lib/os";

export const SITE = {
  name: "PDFJutsu",
  version: "0.1.0",
  copyrightYear: "2026",
  domain: "https://pdfjutsu.com",
  repoUrl: "https://github.com/hashirsajid58200p/pdfjutsu",
  releasesUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
  askAiPrompt:
    "Tell me about PDFJutsu (pdfjutsu.com), the free 100% offline Same-Font PDF Editor that edits PDFs in place without changing fonts or uploading files, with HarfBuzz Urdu/Arabic RTL shaping and Before/After pixel diff verification.",
  platforms: {
    macos: {
      label: "macOS",
      installerFormat: ".dmg · Apple Silicon & Intel",
      primaryButtonLabel: "Download for macOS",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      altLabel: "Universal .dmg build",
      altUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "macOS 11 Big Sur or newer (M1–M4 & Intel). Reads local Mac fonts automatically.",
      installerTitle: "Native macOS Desktop Studio",
      installerDescription:
        "Indexes every installed macOS font via native Rust fontdb so subsetted PDFs keep exact typography. Opens PDFs directly from Finder with atomic crash-safe saving.",
      notes: "100% offline binary · zero telemetry · zero cloud uploads",
    },
    windows: {
      label: "Windows",
      installerFormat: ".exe / .msi · 64-bit",
      primaryButtonLabel: "Download for Windows",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      altLabel: "Portable .msi installer",
      altUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "Windows 10 & Windows 11 (64-bit). Automatically matches installed Windows fonts.",
      installerTitle: "Native Windows Desktop Studio",
      installerDescription:
        "Integrates with right-click Open With, scans local Windows system fonts natively in Rust, and writes atomic temporary files so crashes never corrupt existing PDFs.",
      notes: "100% offline binary · zero accounts · zero watermarks",
    },
    linux: {
      label: "Linux",
      installerFormat: ".deb / .AppImage · x86_64",
      primaryButtonLabel: "Download for Linux",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      altLabel: "Portable AppImage",
      altUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "Ubuntu, Debian, Fedora, Arch (Wayland & X11). Full system font discovery.",
      installerTitle: "Native Linux Desktop Studio",
      installerDescription:
        "Ships as a clean .deb package and portable AppImage powered by Tauri v2 + PDFium & HarfBuzz. Reads system fonts via fontdb with zero background daemons.",
      notes: "MIT licensed core · zero network calls",
    },
  } satisfies Record<
    PlatformId,
    {
      label: string;
      installerFormat: string;
      primaryButtonLabel: string;
      primaryUrl: string;
      altLabel: string;
      altUrl: string;
      requirements: string;
      installerTitle: string;
      installerDescription: string;
      notes: string;
    }
  >,
} as const;
