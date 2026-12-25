import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { StudioWorkspace, type SampleDocumentDef } from "@pdfjutsu/ui";
import "@pdfjutsu/ui/styles.css";
import {
  createTauriFileAdapter,
  createTauriFontAdapter,
  loadInitialDesktopPdf,
} from "./adapters/tauriAdapters.js";

const FALLBACK_FONT_URLS = {
  sans: "/fonts/LiberationSans-Regular.ttf",
  "sans-bold": "/fonts/LiberationSans-Bold.ttf",
  serif: "/fonts/LiberationSerif-Regular.ttf",
  "serif-bold": "/fonts/LiberationSerif-Bold.ttf",
  mono: "/fonts/LiberationMono-Regular.ttf",
  arabic: "/fonts/NotoNaskhArabic-Regular.ttf",
  urdu: "/fonts/NotoNastaliqUrdu-Regular.ttf",
} as const;

async function fetchLocalSample(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sample load failed (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

function DesktopApp() {
  const fileAdapter = useMemo(() => createTauriFileAdapter(), []);
  const fontAdapter = useMemo(() => createTauriFontAdapter(), []);
  const [initialDoc, setInitialDoc] = useState<{
    fileName: string;
    filePath: string;
    bytes: Uint8Array;
  } | null>(null);

  useEffect(() => {
    void loadInitialDesktopPdf()
      .then((doc) => {
        if (doc) setInitialDoc(doc);
      })
      .catch(() => {});
  }, []);

  const samples: SampleDocumentDef[] = useMemo(
    () => [
      {
        id: "invoice-subset",
        title: "Business Invoice",
        subtitle: "Tests Tier 2 Local OS Font discovery via Rust fontdb",
        badge: "OS FONT MATCH",
        fileName: "invoice-subset.pdf",
        loadBytes: () => fetchLocalSample("/samples/invoice-subset.pdf"),
      },
      {
        id: "word-business",
        title: "Operations Memo",
        subtitle: "Multi-column business doc with embedded sans/serif",
        badge: "MULTI-COLUMN",
        fileName: "word-business.pdf",
        loadBytes: () => fetchLocalSample("/samples/word-business.pdf"),
      },
      {
        id: "urdu-rtl",
        title: "Urdu RTL Receipt",
        subtitle: "HarfBuzz cursive shaping + BiDi numbers offline",
        badge: "URDU RTL",
        fileName: "urdu-rtl.pdf",
        loadBytes: () => fetchLocalSample("/samples/urdu-rtl.pdf"),
      },
    ],
    [],
  );

  return (
    <StudioWorkspace
      fileAdapter={fileAdapter}
      fontAdapter={fontAdapter}
      fallbackFontUrls={FALLBACK_FONT_URLS}
      samples={samples}
      initialDocument={initialDoc}
      platformLabel="Desktop App (Native OS Fonts)"
    />
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <DesktopApp />
    </React.StrictMode>,
  );
}
