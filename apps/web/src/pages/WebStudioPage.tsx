import React, { useMemo } from "react";
import { StudioWorkspace, type SampleDocumentDef } from "@pdfjutsu/ui";
import type { FontAdapter } from "@pdfjutsu/shared";

export interface WebStudioPageProps {
  onBackHome: () => void;
}

const FALLBACK_FONT_URLS = {
  sans: "/fonts/LiberationSans-Regular.ttf",
  "sans-bold": "/fonts/LiberationSans-Bold.ttf",
  serif: "/fonts/LiberationSerif-Regular.ttf",
  "serif-bold": "/fonts/LiberationSerif-Bold.ttf",
  mono: "/fonts/LiberationMono-Regular.ttf",
  arabic: "/fonts/NotoNaskhArabic-Regular.ttf",
  urdu: "/fonts/NotoNastaliqUrdu-Regular.ttf",
} as const;

async function fetchSample(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load sample PDF (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Optional Tier 2 browser Local Font Access API adapter with session-local caching (zero network calls). */
function createBrowserLocalFontAdapter(): FontAdapter {
  type LocalFontMeta = { family: string; fullName: string; style: string; blob: () => Promise<Blob> };
  let cachedCatalog: LocalFontMeta[] | null = null;
  const loadedBinaries = new Map<string, {
    name: string;
    family: string;
    weight: number;
    italic: boolean;
    tier: 2;
    bytes: Uint8Array;
  }>();
  const MAX_FONT_CACHE = 24;

  return {
    async findLocalFont(query) {
      const w = window as unknown as {
        queryLocalFonts?: () => Promise<LocalFontMeta[]>;
      };
      if (typeof w.queryLocalFonts !== "function") return null;
      const target = query.family.toLowerCase();
      const wantBold = query.weight >= 600 || /bold|black|heavy|semibold/i.test(query.baseName);
      const wantItalic = Boolean(query.italic);
      const cacheKey = `${target}|${wantBold ? 1 : 0}|${wantItalic ? 1 : 0}`;
      const cached = loadedBinaries.get(cacheKey);
      if (cached) {
        // LRU refresh
        loadedBinaries.delete(cacheKey);
        loadedBinaries.set(cacheKey, cached);
        return cached;
      }

      try {
        if (!cachedCatalog) {
          cachedCatalog = await w.queryLocalFonts();
        }
        const candidates = cachedCatalog.filter((f) => f.family.toLowerCase() === target);
        if (candidates.length === 0) return null;
        const scored = candidates
          .map((f) => {
            const isBold = /bold|black|heavy|semibold/i.test(f.style);
            const isItalic = /italic|oblique/i.test(f.style);
            let score = 0;
            if (isBold === wantBold) score += 20;
            if (isItalic === wantItalic) score += 10;
            if (!wantBold && /regular|normal|book/i.test(f.style)) score += 5;
            return { f, isBold, isItalic, score };
          })
          .sort((a, b) => b.score - a.score);
        const best = scored[0]!;
        const blob = await best.f.blob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const record = {
          name: best.f.fullName,
          family: best.f.family,
          weight: best.isBold ? 700 : 400,
          italic: best.isItalic,
          tier: 2 as const,
          bytes,
        };
        if (loadedBinaries.size >= MAX_FONT_CACHE) {
          const oldest = loadedBinaries.keys().next().value;
          if (oldest !== undefined) loadedBinaries.delete(oldest);
        }
        loadedBinaries.set(cacheKey, record);
        return record;
      } catch {
        return null;
      }
    },
  };
}

export const WebStudioPage: React.FC<WebStudioPageProps> = ({ onBackHome }) => {
  const fontAdapter = useMemo(() => createBrowserLocalFontAdapter(), []);

  const samples: SampleDocumentDef[] = useMemo(
    () => [
      {
        id: "invoice-subset",
        title: "Business Invoice",
        subtitle: "Update bold totals with subsetted embedded glyphs",
        badge: "Subset font",
        fileName: "invoice-subset.pdf",
        loadBytes: () => fetchSample("/samples/invoice-subset.pdf"),
      },
      {
        id: "word-business",
        title: "Operations Memo",
        subtitle: "Two-column layout with embedded sans and serif fonts",
        badge: "Multi-column",
        fileName: "word-business.pdf",
        loadBytes: () => fetchSample("/samples/word-business.pdf"),
      },
      {
        id: "urdu-rtl",
        title: "Urdu Sample (Read-Only)",
        subtitle: "Demonstrates honest refusal while Urdu editing is in development (Phases 2–3)",
        badge: "In progress",
        fileName: "urdu-rtl.pdf",
        loadBytes: () => fetchSample("/samples/urdu-rtl.pdf"),
      },
      {
        id: "scanned-receipt",
        title: "Scanned Receipt",
        subtitle: "Image-only scan with clean text overlay mode",
        badge: "Scanned",
        fileName: "scanned-receipt.pdf",
        loadBytes: () => fetchSample("/samples/scanned-receipt.pdf"),
      },
      {
        id: "signed-agreement",
        title: "Signed Agreement",
        subtitle: "Digitally signed PDF with safe-copy protection",
        badge: "Signed",
        fileName: "signed-agreement.pdf",
        loadBytes: () => fetchSample("/samples/signed-agreement.pdf"),
      },
    ],
    [],
  );

  return (
    <StudioWorkspace
      fontAdapter={fontAdapter}
      fallbackFontUrls={FALLBACK_FONT_URLS}
      samples={samples}
      onBackHome={onBackHome}
      platformLabel="Web Studio"
    />
  );
};
