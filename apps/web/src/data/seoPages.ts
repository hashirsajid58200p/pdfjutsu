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
    title: "Edit PDF Without Changing Font or Format — Free & 100% Offline | PDFJutsu",
    description:
      "Edit existing text inside any PDF without changing the original font, kerning, or layout. 100% offline on-device PDF editor with honest 5-tier font handling.",
    h1: "Edit PDF without changing font or format — free & 100% offline.",
    lead: "Most PDF editors silently replace embedded fonts with generic Arial the moment you type a new character. PDFJutsu inspects embedded glyphs first and keeps untouched regions pixel-identical.",
    targetKeyword: "edit pdf without changing font or format",
    sections: [
      {
        heading: "Why your font changes in other editors",
        body: "PDF files frequently embed only a subset of the characters already used on the page. When you type a letter that wasn't in the original subset, legacy editors silently switch the entire line to Helvetica or Arial, shifting kerning and breaking column widths.",
      },
      {
        heading: "How PDFJutsu preserves original typography",
        body: "PDFJutsu executes a strict 5-Tier Honest Font Order locally on your device:",
        bullets: [
          "Tier 1 — Embedded PDF font: used directly whenever your typed characters exist inside the PDF.",
          "Tier 2 — Local browser font: exact match from your installed fonts via the Local Font Access API in supported browsers.",
          "Tier 3 — Offline cached open font: reuses locally cached open-source families with zero cloud uploads.",
          "Tier 4 — Metric-compatible free font: same-width Liberation & Noto matches so lines never wrap or collide.",
          "Tier 5 — User-uploaded .ttf / .otf: drop your brand font locally for instant exact matching.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does PDFJutsu silently swap fonts if a subset glyph is missing?",
        a: "Never. Whenever Tier 1 embedded glyphs cannot cover a newly typed character, PDFJutsu displays an exact status badge showing Original Font -> Matched Font and lets you drop a local .ttf/.otf file.",
      },
      {
        q: "Are my PDFs uploaded to a server to inspect fonts?",
        a: "No. Everything runs locally inside your browser tab or MV3 browser extension (PDFium WASM + HarfBuzz WASM) with zero cloud uploads.",
      },
    ],
  },

  "/edit-pdf-same-font": {
    path: "/edit-pdf-same-font",
    title: "PDF Editor Same Font — Edit Text In-Place Without Swapping Fonts | PDFJutsu",
    description:
      "Need a PDF editor that keeps the exact same font? Edit invoices, resumes, and contracts locally with embedded font matching and before/after pixel proof.",
    h1: "The PDF editor built to keep the exact same font.",
    lead: "Click any text line in your PDF, type your update, and verify with a real Before/After split slider that fonts, spacing, and surrounding elements never shifted.",
    targetKeyword: "pdf editor same font",
    sections: [
      {
        heading: "Built for invoices, resumes, flyers, and legal forms",
        body: "Whether you are updating a single invoice total, fixing a typo on a press-ready Canva flyer, or editing a multi-column Word export, PDFJutsu modifies only the target PDF text object instead of rewriting the whole page.",
      },
      {
        heading: "Verify zero layout drift before you share",
        body: "Every save offers a built-in Before/After visual diff proving 0.00% unintended pixel changes outside the lines you edited.",
      },
    ],
    faqs: [
      {
        q: "Can I edit a PDF with the same font for free?",
        a: "Yes. Core in-place editing, same-font resolution, Urdu/Arabic RTL shaping, page organization, and Before/After diff are 100% free with zero watermarks or signups.",
      },
    ],
  },

  "/edit-pdf-without-losing-formatting": {
    path: "/edit-pdf-without-losing-formatting",
    title: "Edit PDF Without Losing Formatting — Pixel-Safe Local Editor | PDFJutsu",
    description:
      "Stop PDF editors from destroying columns, tables, colors, and vector graphics on save. PDFJutsu edits text runs in-place and verifies zero unintended pixel drift.",
    h1: "Edit PDF without losing formatting, tables, or vector graphics.",
    lead: "Instead of converting your PDF to Word and back (which breaks columns and tables), PDFJutsu edits native PDF content streams directly via PDFium WASM.",
    targetKeyword: "edit pdf without losing formatting",
    sections: [
      {
        heading: "No destructive PDF-to-Word round-trips",
        body: "Multi-column business memos, browser print tables, and vector-heavy design flyers keep their exact coordinates, strokes, colors, and transparency layers untouched.",
      },
      {
        heading: "Geometry-aware column & table separation",
        body: "PDFJutsu groups positioned glyph runs strictly by baseline and horizontal column gap so editing the left column never merges into the right column.",
      },
    ],
    faqs: [
      {
        q: "What happens if my PDF is digitally signed?",
        a: "PDFJutsu detects cryptographic /Sig ByteRange signatures automatically, warns you before editing, and defaults to saving a separate edited copy so the signed original is never overwritten.",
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
    title: "Free Offline Urdu & Arabic RTL PDF Editor (HarfBuzz Shaping) | PDFJutsu",
    description:
      "Edit Urdu and Arabic PDFs without broken, separated, or reversed letters. Built-in HarfBuzz WASM OpenType shaping, BiDi numbers, and Noto Naskh/Nastaliq support.",
    h1: "Urdu & Arabic PDF editor — letters stay connected, never reversed.",
    lead: "Even expensive desktop PDF editors split Arabic and Urdu letters apart or reverse word order on save. PDFJutsu runs genuine HarfBuzz WASM shaping and Unicode BiDi locally.",
    targetKeyword: "urdu arabic pdf editor",
    sections: [
      {
        heading: "True OpenType contextual joining & Lam-Alef ligatures",
        body: "Every Urdu (پ چ ژ ڈ ڑ ں ہ ھ ے ی گ ک) and Arabic character shapes accurately into initial, medial, final, and isolated forms with intact diacritics (harakat).",
      },
      {
        heading: "Bidirectional text with English & numbers",
        body: "Mix Urdu or Arabic sentences with English product names, dates, and currency amounts (e.g., PKR 45,000 or ISO-32000-2) without digits flipping backward.",
      },
    ],
    faqs: [
      {
        q: "Does Urdu & Arabic editing work completely offline?",
        a: "Yes. Both HarfBuzz WASM and compact SIL OFL Noto Naskh Arabic & Noto Nastaliq Urdu fallback fonts are bundled directly inside PDFJutsu.",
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
