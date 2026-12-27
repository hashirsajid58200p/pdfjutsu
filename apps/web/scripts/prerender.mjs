#!/usr/bin/env node
/**
 * Build-time static HTML pre-renderer for pdfjutsu.com.
 * Generates dist/<route>/index.html for every high-intent SEO page, /download,
 * /privacy, and /app with unique <title>, <meta name="description">,
 * <link rel="canonical">, OpenGraph, JSON-LD, and crawlable semantic content
 * inside <div id="root"> so search engines index every route without JS hydration.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../dist");
const BASE_HTML = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const ROUTES = [
  {
    route: "/",
    title: "PDFJutsu — Free Offline On-Device PDF Text Editor",
    description:
      "Edit supported PDF text locally in your browser with zero cloud uploads, transparent font-fallback reporting, and automatic rollback if an edit would damage the file.",
    h1: "Edit PDF text locally — never break your file.",
    bodyHtml:
      "<p>PDFJutsu is a free, 100% offline on-device PDF text editor for the web. It checks glyph coverage before writing, reports any font fallback honestly, and refuses or rolls back edits that would overlap or corrupt the page.</p>",
  },
  {
    route: "/app",
    title: "PDFJutsu Offline Web Studio — Edit PDF Locally (Zero Uploads)",
    description:
      "Open any local PDF directly in your browser. Runs PDFium and HarfBuzz WebAssembly 100% on-device with zero uploads and zero signups.",
    h1: "PDFJutsu Offline Web Studio",
    bodyHtml:
      "<p>Drop a local PDF or try our bundled sample documents completely offline inside your browser.</p>",
  },
  {
    route: "/edit-pdf-without-changing-font",
    title: "Honest PDF Font Handling — Free & 100% Offline | PDFJutsu",
    description:
      "Understand how PDFJutsu inspects embedded glyphs first, reports every font fallback transparently, and refuses edits when glyphs are missing.",
    h1: "Honest PDF font handling — never swap fonts silently.",
    bodyHtml:
      "<p>PDFJutsu inspects embedded glyph coverage before every edit, follows a transparent font order (Embedded, Local OS, Cached Open Font, Bundled Fallback, User Upload), and refuses any edit whose font lacks required glyphs.</p>",
  },
  {
    route: "/edit-pdf-same-font",
    title: "PDF Font Matching & Transparent Fallback Reporting | PDFJutsu",
    description:
      "Edit supported PDF text lines locally with embedded glyph inspection, clear fallback badges when subsets miss characters, and post-edit render verification.",
    h1: "Embedded font checks with honest fallback reporting.",
    bodyHtml:
      "<p>Edit supported Latin PDF text lines directly without converting to Word. Whenever an embedded subset lacks a character you typed, PDFJutsu tells you which fallback font is used and verifies the rendered output before keeping the change.</p>",
  },
  {
    route: "/edit-pdf-without-losing-formatting",
    title: "Edit PDF Safely Without Corrupting Layout — Local Editor | PDFJutsu",
    description:
      "Avoid destructive PDF-to-Word conversions. PDFJutsu edits native PDF text objects via PDFium WASM and automatically rolls back edits that would overlap or overflow.",
    h1: "Edit PDF text safely with automatic rollback protection.",
    bodyHtml:
      "<p>PDFJutsu checks rendered pixels, bounding-box overlaps, and page margins after every edit and rolls back automatically if an edit would damage the layout.</p>",
  },
  {
    route: "/why-does-the-font-change-when-i-edit-a-pdf",
    title: "Why Does the Font Change When I Edit a PDF? (Technical Guide) | PDFJutsu",
    description:
      "Learn the real technical causes behind PDF font substitution — subsetted fonts, missing ToUnicode CMaps, and kerning splits — and how PDFJutsu handles them honestly.",
    h1: "Why does the font change when you edit a PDF?",
    bodyHtml:
      "<p>Three technical realities of ISO 32000 PDFs cause font swaps: embedded font subsetting, incomplete ToUnicode CMaps, and sandboxed web editors lacking local OS font access.</p>",
  },
  {
    route: "/urdu-arabic-pdf-editor",
    title: "Urdu, Arabic & Multilingual PDF Editing Roadmap | PDFJutsu",
    description:
      "Current engineering status for Urdu (Naskh & Nastaliq), Arabic, Hindi, and Chinese PDF editing in PDFJutsu — currently disabled in the editor until verified by automated pixel and extraction tests.",
    h1: "Urdu, Arabic & complex-script PDF editing (in development).",
    bodyHtml:
      "<p>Urdu (Naskh and Nastaliq), Arabic, Hindi, and Chinese editing are currently disabled in PDFJutsu to prevent overlapping text or missing-glyph boxes while multi-object line grouping, HarfBuzz CID glyph positioning, and ToUnicode reconstruction are built and verified.</p>",
  },
  {
    route: "/offline-pdf-editor",
    title: "100% Free Offline PDF Editor — Zero Uploads, Zero Accounts | PDFJutsu",
    description:
      "Edit sensitive contracts, tax returns, and invoices with zero cloud uploads. Open DevTools Network tab to verify zero outbound PDF traffic.",
    h1: "100% offline PDF editor — your files never leave your device.",
    bodyHtml:
      "<p>Zero cloud uploads, zero accounts, zero telemetry. Disconnect Wi-Fi and keep editing locally via PDFium and HarfBuzz WebAssembly in your browser.</p>",
  },
  {
    route: "/download",
    title: "PDFJutsu Web Studio & Browser Extension — 100% Offline",
    description:
      "Run PDFJutsu instantly in your browser or inspect the offline Chrome, Edge, and Firefox MV3 extension source on GitHub.",
    h1: "PDFJutsu — Free & 100% Offline",
    bodyHtml:
      "<p>Available as a zero-install Web Studio, with Chrome, Edge, and Firefox MV3 browser extension builds paused until the web editor finishes core script milestones.</p>",
  },
  {
    route: "/privacy",
    title: "Privacy Policy — PDFJutsu (Zero Uploads, Zero Telemetry)",
    description:
      "PDFJutsu collects zero user data and uploads zero PDF files. Everything runs 100% locally on your device.",
    h1: "Privacy Policy — PDFJutsu",
    bodyHtml:
      "<p>PDFJutsu collects zero user data, zero analytics, and uploads zero PDF files. Every operation executes locally on your device.</p>",
  },
];

for (const r of ROUTES) {
  const canonical = `https://pdfjutsu.com${r.route === "/" ? "/" : r.route}`;
  let html = BASE_HTML
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(r.title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${esc(r.description)}" />`,
    )
    .replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/,
      `<link rel="canonical" href="${canonical}" />`,
    )
    .replace(
      /<meta\s+property="og:title"[\s\S]*?\/>/,
      `<meta property="og:title" content="${esc(r.title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?\/>/,
      `<meta property="og:description" content="${esc(r.description)}" />`,
    )
    .replace(
      /<meta\s+property="og:url"[\s\S]*?\/>/,
      `<meta property="og:url" content="${canonical}" />`,
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root"><main style="max-width:860px;margin:48px auto;padding:0 20px;font-family:system-ui,sans-serif"><h1>${esc(r.h1)}</h1>${r.bodyHtml}</main></div>`,
    );

  const outPath =
    r.route === "/"
      ? path.join(DIST_DIR, "index.html")
      : path.join(DIST_DIR, r.route.slice(1), "index.html");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, "utf8");
}

console.log(`[prerender] Pre-rendered ${ROUTES.length} static HTML routes into apps/web/dist/`);
