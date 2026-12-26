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

/** Optional local OS font matching via browser Local Font Access API (zero network calls). */
function createBrowserLocalFontAdapter(): FontAdapter {
  return {
    async findLocalFont(query) {
      const w = window as unknown as {
        queryLocalFonts?: () => Promise<Array<{ family: string; fullName: string; style: string; blob: () => Promise<Blob> }>>;
      };
      if (typeof w.queryLocalFonts !== "function") return null;
      try {
        const fonts = await w.queryLocalFonts();
        const target = query.family.toLowerCase();
        const match = fonts.find((f) => f.family.toLowerCase() === target);
        if (!match) return null;
        const blob = await match.blob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return {
          name: match.fullName,
          family: match.family,
          weight: /bold/i.test(match.style) ? 700 : 400,
          italic: /italic|oblique/i.test(match.style),
          tier: 2,
          bytes,
        };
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
        title: "Client Invoice",
        subtitle: "Change totals or line items without shifting columns or fonts",
        badge: "Invoice",
        fileName: "invoice-subset.pdf",
        loadBytes: () => fetchSample("/samples/invoice-subset.pdf"),
      },
      {
        id: "word-business",
        title: "Business Memo",
        subtitle: "Two-column document with headings and body paragraphs",
        badge: "Document",
        fileName: "word-business.pdf",
        loadBytes: () => fetchSample("/samples/word-business.pdf"),
      },
      {
        id: "urdu-rtl",
        title: "Urdu & Arabic Letter",
        subtitle: "Connected right-to-left script with inline numbers",
        badge: "Urdu / Arabic",
        fileName: "urdu-rtl.pdf",
        loadBytes: () => fetchSample("/samples/urdu-rtl.pdf"),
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
