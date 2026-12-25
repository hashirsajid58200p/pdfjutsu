import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { LocalDraftStorageAdapter } from "@pdfjutsu/engine";
import { StudioWorkspace, type SampleDocumentDef } from "@pdfjutsu/ui";
import "@pdfjutsu/ui/styles.css";

const FALLBACK_FONT_URLS = {
  sans: "/fonts/LiberationSans-Regular.ttf",
  "sans-bold": "/fonts/LiberationSans-Bold.ttf",
  serif: "/fonts/LiberationSerif-Regular.ttf",
  "serif-bold": "/fonts/LiberationSerif-Bold.ttf",
  mono: "/fonts/LiberationMono-Regular.ttf",
  arabic: "/fonts/NotoNaskhArabic-Regular.ttf",
  urdu: "/fonts/NotoNastaliqUrdu-Regular.ttf",
} as const;

async function fetchLocalAsset(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load local asset (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

function StudioApp() {
  const storage = useMemo(() => new LocalDraftStorageAdapter(), []);
  const [initialDoc, setInitialDoc] = useState<{ fileName: string; bytes: Uint8Array } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const draftId = params.get("draft");
    if (draftId) {
      void storage.loadDraft(draftId).then((loaded) => {
        if (loaded) {
          setInitialDoc({
            fileName: String(loaded.meta.fileName || "recovered-draft.pdf"),
            bytes: loaded.bytes,
          });
        }
      });
    }
  }, [storage]);

  const samples: SampleDocumentDef[] = useMemo(
    () => [
      {
        id: "invoice-subset",
        title: "Business Invoice",
        subtitle: "Tests subsetted font honesty badge offline inside extension",
        badge: "SUBSET FONT",
        fileName: "invoice-subset.pdf",
        loadBytes: () => fetchLocalAsset("/samples/invoice-subset.pdf"),
      },
      {
        id: "urdu-rtl",
        title: "Urdu RTL Receipt",
        subtitle: "HarfBuzz cursive shaping + BiDi numbers 100% locally",
        badge: "URDU RTL",
        fileName: "urdu-rtl.pdf",
        loadBytes: () => fetchLocalAsset("/samples/urdu-rtl.pdf"),
      },
    ],
    [],
  );

  return (
    <StudioWorkspace
      storageAdapter={storage}
      fallbackFontUrls={FALLBACK_FONT_URLS}
      samples={samples}
      initialDocument={initialDoc}
      platformLabel="Browser Extension (MV3)"
    />
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<StudioApp />);
}
