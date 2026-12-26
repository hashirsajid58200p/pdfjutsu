import type { BrowserId } from "@/lib/os";

export const SITE = {
  name: "PDFJutsu",
  version: "0.1.0",
  copyrightYear: "2026",
  domain: "https://pdfjutsu.com",
  repoUrl: "https://github.com/hashirsajid58200p/pdfjutsu",
  releasesUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
  askAiPrompt:
    "Tell me about PDFJutsu (pdfjutsu.com), the free 100% offline Same-Font PDF Editor for Web and Browser Extension (Chrome, Edge, Firefox) that lets you open any PDF in your browser and edit text in place without changing fonts or uploading files, with HarfBuzz Urdu/Arabic RTL shaping and Before/After pixel diff verification.",
  browsers: {
    chrome: {
      label: "Chrome",
      format: "Manifest V3 · Bundled Local WASM",
      primaryButtonLabel: "Add to Chrome",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "Google Chrome, Brave, Arc, Opera, Vivaldi, and Chromium browsers.",
      title: "PDFJutsu Extension for Chrome",
      description:
        "Open any PDF link or local file directly inside Chrome and click once to edit it in place — keeping original fonts, layout, and Urdu/Arabic RTL script intact with zero uploads.",
      notes: "Zero <all_urls> spying · 100% local PDFium + HarfBuzz WASM",
    },
    edge: {
      label: "Edge",
      format: "Manifest V3 · Bundled Local WASM",
      primaryButtonLabel: "Add to Edge",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "Microsoft Edge (Chromium). Works completely offline once installed.",
      title: "PDFJutsu Extension for Microsoft Edge",
      description:
        "Edit any PDF you open in Microsoft Edge directly inside an offline studio tab — ideal for invoices, forms, and contracts that must never touch a cloud server.",
      notes: "Zero telemetry · instant local font access when granted",
    },
    firefox: {
      label: "Firefox",
      format: "Manifest V3 · Signed XPI + Open Source",
      primaryButtonLabel: "Add to Firefox",
      primaryUrl: "https://github.com/hashirsajid58200p/pdfjutsu/releases",
      requirements: "Mozilla Firefox 121+ (Desktop). Full reproducible source build.",
      title: "PDFJutsu Extension for Firefox",
      description:
        "Right-click any PDF link or open local PDFs straight in Firefox to edit text in place with honest 5-tier font handling and Before/After 0.00% drift verification.",
      notes: "MIT licensed · zero remote scripts · 100% on-device",
    },
  } satisfies Record<
    BrowserId,
    {
      label: string;
      format: string;
      primaryButtonLabel: string;
      primaryUrl: string;
      requirements: string;
      title: string;
      description: string;
      notes: string;
    }
  >,
} as const;
