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
    title: "PDFJutsu — Free Offline PDF Editor (Keep Same Font & Layout)",
    description:
      "Edit existing PDF text in place while keeping original fonts, kerning, layout, and Urdu/Arabic RTL script intact. Free & 100% offline with zero cloud uploads.",
    h1: "Edit PDF without changing font or format — free & 100% offline.",
    bodyHtml:
      "<p>PDFJutsu is a free, 100% offline Same-Font PDF Editor for Web and Browser Extension (Chrome, Edge, Firefox). Edit text in place with honest 5-tier font handling, HarfBuzz Urdu/Arabic RTL shaping, and Before/After pixel diff proof.</p>",
  },
  {
    route: "/app",
    title: "PDFJutsu Offline Web Studio — Edit PDF In-Place (Zero Uploads)",
    description:
      "Open any local PDF directly in your browser. Runs PDFium and HarfBuzz WebAssembly 100% on-device with zero uploads and zero signups.",
    h1: "PDFJutsu Offline Web Studio",
    bodyHtml:
      "<p>Drop a local PDF or try our bundled Business Invoice, Operations Memo, and Urdu RTL samples completely offline inside your browser.</p>",
  },
  {
    route: "/edit-pdf-without-changing-font",
    title: "Edit PDF Without Changing Font or Format — Free & 100% Offline | PDFJutsu",
    description:
      "Edit existing text inside any PDF without changing the original font, kerning, or layout. 100% offline on-device PDF editor with honest 5-tier font handling.",
    h1: "Edit PDF without changing font or format — free & 100% offline.",
    bodyHtml:
      "<p>PDFJutsu checks embedded glyph coverage before every edit and follows a transparent 5-tier font order: Embedded PDF Font, Local OS Font, Cached Open Font, Metric-Compatible Free Font, and User-Uploaded .ttf/.otf.</p>",
  },
  {
    route: "/edit-pdf-same-font",
    title: "PDF Editor Same Font — Edit Text In-Place Without Swapping Fonts | PDFJutsu",
    description:
      "Need a PDF editor that keeps the exact same font? Edit invoices, resumes, and contracts locally with embedded font matching and before/after pixel proof.",
    h1: "The PDF editor built to keep the exact same font.",
    bodyHtml:
      "<p>Edit existing PDF text lines directly without converting to Word or silently switching to Arial. Verify 0.00% unintended pixel drift with the built-in Before/After diff view.</p>",
  },
  {
    route: "/edit-pdf-without-losing-formatting",
    title: "Edit PDF Without Losing Formatting — Pixel-Safe Local Editor | PDFJutsu",
    description:
      "Stop PDF editors from destroying columns, tables, colors, and vector graphics on save. PDFJutsu edits text runs in-place and verifies zero unintended pixel drift.",
    h1: "Edit PDF without losing formatting, tables, or vector graphics.",
    bodyHtml:
      "<p>Geometry-aware column separation and targeted PDFium object updates keep tables, vector shapes, and surrounding regions pixel-identical on save.</p>",
  },
  {
    route: "/why-does-the-font-change-when-i-edit-a-pdf",
    title: "Why Does the Font Change When I Edit a PDF? (Technical Guide) | PDFJutsu",
    description:
      "Learn the real technical causes behind PDF font substitution — subsetted fonts, missing ToUnicode CMaps, and kerning drift — and how to fix it offline.",
    h1: "Why does the font change when you edit a PDF?",
    bodyHtml:
      "<p>Three technical realities of ISO 32000 PDFs cause font swaps: embedded font subsetting, incomplete ToUnicode CMaps, and sandboxed web editors lacking local OS font access.</p>",
  },
  {
    route: "/urdu-arabic-pdf-editor",
    title: "Free Offline Urdu & Arabic RTL PDF Editor (HarfBuzz Shaping) | PDFJutsu",
    description:
      "Edit Urdu and Arabic PDFs without broken, separated, or reversed letters. Built-in HarfBuzz WASM OpenType shaping, BiDi numbers, and Noto Naskh/Nastaliq support.",
    h1: "Urdu & Arabic PDF editor — letters stay connected, never reversed.",
    bodyHtml:
      "<p>Powered locally by HarfBuzz WASM OpenType shaping and Unicode UAX #9 BiDi with offline Noto Naskh Arabic and Noto Nastaliq Urdu support.</p>",
  },
  {
    route: "/offline-pdf-editor",
    title: "100% Free Offline PDF Editor — Zero Uploads, Zero Accounts | PDFJutsu",
    description:
      "Edit sensitive contracts, tax returns, and invoices with zero cloud uploads. Open DevTools Network tab to verify zero outbound PDF traffic.",
    h1: "100% offline PDF editor — your files never leave your device.",
    bodyHtml:
      "<p>Zero cloud uploads, zero accounts, zero telemetry. Disconnect Wi-Fi and keep editing locally via PDFium and HarfBuzz WebAssembly in your browser or extension.</p>",
  },
  {
    route: "/download",
    title: "PDFJutsu Browser Extension — Chrome, Edge, Firefox & Web Studio",
    description:
      "Run PDFJutsu instantly in your browser or install the Chrome, Edge, and Firefox MV3 extension to edit any PDF directly in your browser offline.",
    h1: "PDFJutsu Browser Extension — Free & 100% Offline",
    bodyHtml:
      "<p>Available as a zero-install Web Studio and a Chrome, Edge, and Firefox MV3 browser extension that lets you edit any PDF you open in your browser completely offline.</p>",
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
