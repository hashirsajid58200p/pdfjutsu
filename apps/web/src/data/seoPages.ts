export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoSection {
  heading: string;
  body: string;
  bullets?: string[];
}

export interface SeoPageConfig {
  path: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  targetKeyword: string;
  sections: SeoSection[];
  faqs: SeoFaqItem[];
}

export const SEO_PAGES: Record<string, SeoPageConfig> = {
  "/edit-pdf-without-changing-font": {
    path: "/edit-pdf-without-changing-font",
    title: "Honest PDF Font Handling — Free & 100% Offline | PDFJutsu",
    description:
      "Inspect embedded PDF glyph coverage first, see exact fallback font notices whenever subset characters are missing, and roll back unsafe edits automatically.",
    h1: "Honest PDF font handling — never swap fonts silently.",
    lead: "Most PDF editors silently replace embedded fonts with generic Arial the moment you type a new character. PDFJutsu inspects embedded glyphs first, tells you whenever a fallback font is required, and refuses edits if glyphs are missing.",
    targetKeyword: "edit pdf without changing font or format",
    sections: [
      {
        heading: "Why your font changes in other editors",
        body: "PDF files frequently embed only a subset of the characters already used on the page. When you type a letter that wasn't in the original subset, legacy editors silently switch the entire line to Helvetica or Arial without warning.",
      },
      {
        heading: "How PDFJutsu handles fonts transparently",
        body: "PDFJutsu executes an explicit font resolution order locally on your device and verifies shaped glyph coverage via HarfBuzz before writing:",
        bullets: [
          "Tier 1 — Embedded PDF font: used directly when embedded glyphs cover every character you typed.",
          "Tier 2 — Local browser font: matches installed fonts locally via the Local Font Access API when granted.",
          "Tier 3 — Offline cached open font: reuses locally cached open-source families with zero cloud uploads.",
          "Tier 4 — Bundled fallback font: Liberation Sans, Serif, and Mono with a visible fallback badge.",
          "Tier 5 — User-uploaded .ttf / .otf: drop a local font file directly into the inspector.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does PDFJutsu silently swap fonts if a subset glyph is missing?",
        a: "Never. Whenever Tier 1 embedded glyphs cannot cover a newly typed character, PDFJutsu displays an exact status badge showing Original Font -> Matched Font, verifies glyph coverage, and refuses the edit if any glyph would render as an empty box.",
      },
      {
        q: "Are my PDFs uploaded to a server to inspect fonts?",
        a: "No. Everything runs locally inside your browser tab (PDFium WASM + HarfBuzz WASM) with zero cloud uploads.",
      },
    ],
  },

  "/edit-pdf-same-font": {
    path: "/edit-pdf-same-font",
    title: "PDF Font Matching & Transparent Fallback Reporting | PDFJutsu",
    description:
      "Edit supported Latin PDF text locally with embedded glyph inspection, honest fallback badges when subsets miss glyphs, and automatic post-edit safety verification.",
    h1: "Embedded font checks with honest fallback reporting.",
    lead: "Click a supported text line in your PDF, type your update, and see immediately whether the embedded font covered your text or which fallback font was matched — with automatic rollback if layout would break.",
    targetKeyword: "pdf editor same font",
    sections: [
      {
        heading: "Honest about subset limits",
        body: "PDFJutsu uses the embedded font directly when all characters exist in the PDF subset. When you type a missing character (such as a new digit in a subsetted invoice), it tells you plainly instead of pretending the original font was kept.",
      },
      {
        heading: "Automatic post-edit verification",
        body: "After applying an edit, PDFJutsu renders the edited area, checks for overlaps or page-margin overflow, and rolls back automatically if the output would damage the file.",
      },
    ],
    faqs: [
      {
        q: "Can I edit a PDF offline for free?",
        a: "Yes. Supported Latin text editing, honest font-fallback reporting, safety rollback, page organization, and Before/After visual comparison are 100% free with zero watermarks or signups.",
      },
    ],
  },

  "/edit-pdf-without-losing-formatting": {
    path: "/edit-pdf-without-losing-formatting",
    title: "Edit PDF Safely Without Corrupting Layout — Local Editor | PDFJutsu",
    description:
      "Avoid destructive PDF-to-Word round-trips. PDFJutsu edits supported native PDF text objects via PDFium WASM and automatically rolls back edits that overlap or overflow.",
    h1: "Edit PDF text safely with automatic rollback protection.",
    lead: "Instead of converting your PDF to Word and back, PDFJutsu edits supported native PDF text objects via PDFium WASM and refuses or rolls back edits that would collide with surrounding content.",
    targetKeyword: "edit pdf without losing formatting",
    sections: [
      {
        heading: "Refuse unsafe edits rather than corrupt the file",
        body: "If a line is split across multiple PDF text objects (such as kerning runs or complex scripts) or if a longer replacement would overflow the page margin without paragraph reflow, PDFJutsu refuses or rolls back the edit cleanly.",
      },
      {
        heading: "Column, table & vector protection",
        body: "Before keeping any edit, PDFJutsu verifies that neighboring columns, table cells, and vector graphics were not overlapped.",
      },
    ],
    faqs: [
      {
        q: "What happens if my PDF is digitally signed or read-only?",
        a: "PDFJutsu detects cryptographic /Sig signatures and modify=none permissions automatically. Read-only PDFs stay locked; signed PDFs lock editing until you explicitly confirm editing a separate copy.",
      },
    ],
  },

  "/why-does-the-font-change-when-i-edit-a-pdf": {
    path: "/why-does-the-font-change-when-i-edit-a-pdf",
    title: "Why Does the Font Change When I Edit a PDF? (Technical Guide) | PDFJutsu",
    description:
      "Learn the real technical causes behind PDF font substitution — subsetted fonts, missing ToUnicode CMaps, and kerning drift — and how to fix it offline.",
    h1: "Why does the font change when you edit a PDF?",
    lead: "It is not a random glitch. Three structural facts of the ISO 32000 PDF specification cause almost every editor to substitute fonts silently.",
    targetKeyword: "why does the font change when I edit a pdf",
    sections: [
      {
        heading: "1. Embedded Font Subsetting",
        body: "To keep file sizes small, Word, Chrome, and Canva usually embed only the exact letters already appearing in the document. If an invoice contains '$2,400.00' and you change it to '$2,850.00', the digit '5' may not exist inside the embedded font subset at all.",
      },
      {
        heading: "2. Missing or Custom ToUnicode CMaps",
        body: "PDFs store glyph IDs rather than plain paragraphs. When a generator writes an incomplete ToUnicode CMap, naive editors misread characters and corrupt surrounding runs on save.",
      },
      {
        heading: "3. Missing Local System Fonts in Web Sandboxes",
        body: "Browser-based cloud editors cannot read fonts installed on your computer. PDFJutsu solves this by inspecting embedded glyphs first, matching local fonts via the browser Local Font Access API when granted, and offering metric-compatible fallbacks plus 1-click .ttf/.otf loading.",
      },
    ],
    faqs: [
      {
        q: "How can I tell if my PDF uses a subsetted font?",
        a: "Open your file in PDFJutsu Studio and open the Document Inspector — every font clearly displays whether it is Embedded Full, Embedded Subset, or Unembedded, along with exact tier status when you edit.",
      },
    ],
  },

  "/urdu-arabic-pdf-editor": {
    path: "/urdu-arabic-pdf-editor",
    title: "Urdu, Arabic & Multilingual PDF Editing Roadmap | PDFJutsu",
    description:
      "Honest engineering status for Urdu (Naskh & Nastaliq), Arabic, Hindi, and Chinese PDF editing in PDFJutsu — currently disabled in the editor until verified by automated pixel and text tests.",
    h1: "Urdu, Arabic & complex-script PDF editing (in development).",
    lead: "Urdu, Arabic, Hindi, and Chinese text editing is currently disabled in PDFJutsu while we build multi-object line replacement, HarfBuzz CID glyph positioning, and proper ToUnicode maps. We refuse unsafe edits rather than damage your file.",
    targetKeyword: "urdu arabic pdf editor",
    sections: [
      {
        heading: "Why Urdu & Arabic editing is currently disabled",
        body: "Real PDFs printed from Chrome or LibreOffice split Urdu and Arabic sentences into dozens of per-glyph objects, and Nastaliq requires HarfBuzz GPOS glyph positioning rather than Presentation Forms. Until those passes are proven against our 50-PDF test corpus, editing those scripts is safely disabled.",
      },
      {
        heading: "Planned rollout order",
        body: "Each script will be enabled only after rendered pixel parity and re-extracted Unicode text tests pass: Latin (Phase 1–2) → Urdu Naskh/Nastaliq & Arabic (Phases 2–4) → Hindi Devanagari → Chinese CJK.",
      },
    ],
    faqs: [
      {
        q: "Can I open and view Urdu or Arabic PDFs right now?",
        a: "Yes — opening, rendering, and inspecting Urdu, Arabic, Hindi, and Chinese PDFs works offline, and clicking unsupported lines explains clearly why editing is disabled so your file is never damaged.",
      },
    ],
  },

  "/offline-pdf-editor": {
    path: "/offline-pdf-editor",
    title: "100% Free Offline PDF Editor — Zero Uploads, Zero Accounts | PDFJutsu",
    description:
      "Edit sensitive contracts, tax returns, and invoices with zero cloud uploads. Open DevTools Network tab to verify zero outbound PDF traffic.",
    h1: "100% offline PDF editor — your files never leave your device.",
    lead: "PDFJutsu compiles PDFium and HarfBuzz to local WebAssembly for both the Web Studio and Browser Extension. Disconnect your Wi-Fi and keep editing.",
    targetKeyword: "free offline pdf editor",
    sections: [
      {
        heading: "Verify privacy yourself in 5 seconds",
        body: "Open PDFJutsu Studio, open your browser's DevTools Network tab, and edit a PDF. You will observe zero POST requests, zero analytics beacons, and zero PDF bytes leaving your machine.",
      },
      {
        heading: "Crash-safe local drafts",
        body: "Work-in-progress edits autosave strictly to local IndexedDB/OPFS storage on your device so an accidental tab close never loses your work.",
      },
    ],
    faqs: [
      {
        q: "Why do I not need an account?",
        a: "Because there is no cloud backend storing your documents. Your computer already has everything required to edit PDFs cleanly.",
      },
    ],
  },
};

export const ALL_SEO_ROUTES = Object.keys(SEO_PAGES);
