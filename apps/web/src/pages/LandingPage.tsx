import React, { useEffect, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/animate-ui/components/radix/accordion";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import BeforeAfterProof from "@/components/BeforeAfterProof";
import { BrowserIcon, SiteChrome, wrap } from "@/components/SiteChrome";
import { detectBrowserId, getBrowserDisplayName, type BrowserId } from "@/lib/os";

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type StageTab = "demo" | "edit" | "diff" | "rtl" | "fonts";

const STAGE_TABS: ReadonlyArray<{
  id: StageTab;
  label: string;
  caption: string;
  img?: string;
}> = [
  {
    id: "demo",
    label: "Live demo",
    caption: "Real studio recording — click any line, edit in place, verify 0.00% outside drift.",
  },
  {
    id: "edit",
    label: "In-place edit",
    img: "/media/studio-edit.webp",
    caption: "Direct text editing with live embedded font status next to your cursor.",
  },
  {
    id: "diff",
    label: "Before / After",
    img: "/media/studio-diff.webp",
    caption: "Built-in pixel diff proving untouched tables and margins never shifted.",
  },
  {
    id: "rtl",
    label: "Urdu & Arabic",
    img: "/media/studio-rtl.webp",
    caption: "HarfBuzz shaping keeps right-to-left letters connected with LTR numbers intact.",
  },
  {
    id: "fonts",
    label: "Fonts & pages",
    img: "/media/studio-inspector.webp",
    caption: "Inspect embedded subsets, drop your own .ttf/.otf font, or reorder pages.",
  },
];

const FAQS = [
  {
    id: "offline",
    q: "Does PDFJutsu upload my files?",
    a: "No. Everything runs locally inside your browser tab or MV3 extension using PDFium and HarfBuzz WebAssembly. Zero files leave your device.",
  },
  {
    id: "fonts",
    q: "Why do other PDF editors change the font?",
    a: "Most PDFs only store the specific letters already present in the file. When you type a missing character, typical editors silently switch to Arial. PDFJutsu checks the embedded font first, then your local fonts, metric-matched Liberation/Noto, or a custom .ttf/.otf you drop in.",
  },
  {
    id: "extension",
    q: "How does the browser extension work?",
    a: "Install it in Chrome, Edge, or Firefox. Whenever you open a PDF in your browser, you can open it directly in PDFJutsu and edit in place offline.",
  },
  {
    id: "signed",
    q: "What about scanned or signed PDFs?",
    a: "Scanned image-only pages let you place crisp vector text on top. Digitally signed PDFs warn you upfront and save edits to a separate copy so the original signature stays valid.",
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [browser, setBrowser] = useState<BrowserId>("chrome");
  const [stageTab, setStageTab] = useState<StageTab>("demo");
  const [videoClip, setVideoClip] = useState<"invoice" | "rtl">("invoice");

  useEffect(() => {
    setBrowser(detectBrowserId());
  }, []);

  const browserName = getBrowserDisplayName(browser);
  const currentStage = STAGE_TABS.find((t) => t.id === stageTab) ?? STAGE_TABS[0]!;

  return (
    <SiteChrome currentPath="/" onNavigate={onNavigate}>
      {/* 1. Clean Swiss Editorial Hero + Real Product Stage */}
      <section className={`${wrap} pb-16 pt-14 sm:pb-24 sm:pt-20`}>
        <div className="max-w-3xl">
          <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.038em] text-ink sm:text-6xl">
            Edit PDF text without changing the font.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-graphite sm:text-lg">
            Click any line on your PDF and type. Runs offline in your browser or extension — no uploads, no accounts, no watermarks.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/app")}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-md bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-hanko"
            >
              Open Web Studio
            </button>

            <a
              href={`/download?browser=${browser}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/download?browser=${browser}`);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-rule-strong bg-paper px-4 text-sm font-medium text-ink transition-colors hover:border-ink"
            >
              <BrowserIcon browser={browser} className="size-4 text-graphite" />
              <span>Add {browserName} Extension</span>
            </a>
          </div>
        </div>

        {/* Real Product Stage — Zero Mockups, Real Studio Video & Screenshots */}
        <div className="mt-12 sm:mt-14" data-testid="hero-real-showcase">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
            <Tabs value={stageTab} onValueChange={(v) => setStageTab(v as StageTab)}>
              <TabsHighlight mode="parent" className="rounded-md bg-desk">
                <TabsList
                  aria-label="PDFJutsu Studio previews"
                  className="inline-flex flex-wrap items-center gap-1"
                >
                  {STAGE_TABS.map((t) => (
                    <TabsHighlightItem key={t.id} value={t.id}>
                      <TabsTrigger
                        value={t.id}
                        className={`relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                          stageTab === t.id ? "text-ink" : "text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </TabsTrigger>
                    </TabsHighlightItem>
                  ))}
                </TabsList>
              </TabsHighlight>
            </Tabs>

            {stageTab === "demo" && (
              <div className="inline-flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setVideoClip("invoice")}
                  className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                    videoClip === "invoice" ? "bg-ink text-paper" : "text-graphite hover:text-ink"
                  }`}
                >
                  Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setVideoClip("rtl")}
                  className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                    videoClip === "rtl" ? "bg-ink text-paper" : "text-graphite hover:text-ink"
                  }`}
                >
                  Urdu RTL
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-rule-strong bg-desk p-2 sm:p-3">
            <div className="overflow-hidden rounded-lg border border-rule bg-white">
              {stageTab === "demo" ? (
                <video
                  key={videoClip}
                  src={videoClip === "invoice" ? "/media/demo-invoice.mp4" : "/media/demo-rtl.mp4"}
                  poster={
                    videoClip === "invoice"
                      ? "/media/demo-invoice-poster.webp"
                      : "/media/demo-rtl-poster.webp"
                  }
                  autoPlay
                  loop
                  muted
                  playsInline
                  width={1200}
                  height={750}
                  className="block h-auto w-full"
                />
              ) : (
                <img
                  src={currentStage.img}
                  alt={currentStage.caption}
                  width={1280}
                  height={800}
                  className="block h-auto w-full"
                />
              )}
            </div>
          </div>

          <p className="mt-3 text-xs text-muted">{currentStage.caption}</p>
        </div>
      </section>

      {/* 2. Architectural 3-Column Hairline Spec Grid (No Rounded Cards) */}
      <section className="border-y border-rule bg-desk/50">
        <div className={`${wrap} grid divide-y divide-rule md:grid-cols-3 md:divide-x md:divide-y-0`}>
          <div className="py-8 md:py-10 md:pr-8">
            <div className="font-mono text-xs text-hanko">01</div>
            <h2 className="mt-2 text-base font-semibold text-ink">Honest font resolution</h2>
            <p className="mt-2 text-sm leading-6 text-graphite">
              Checks embedded glyphs first, then local browser fonts, metric-matched Liberation or Noto, or a custom .ttf/.otf file. Never swaps silently.
            </p>
          </div>

          <div className="py-8 md:px-8 md:py-10">
            <div className="font-mono text-xs text-hanko">02</div>
            <h2 className="mt-2 text-base font-semibold text-ink">Urdu &amp; Arabic RTL</h2>
            <p className="mt-2 text-sm leading-6 text-graphite">
              HarfBuzz WebAssembly and Unicode BiDi keep connected right-to-left script joined while inline English and numbers stay in order.
            </p>
          </div>

          <div className="py-8 md:py-10 md:pl-8">
            <div className="font-mono text-xs text-hanko">03</div>
            <h2 className="mt-2 text-base font-semibold text-ink">Offline in your browser</h2>
            <p className="mt-2 text-sm leading-6 text-graphite">
              Runs completely on-device in Chrome, Edge, or Firefox. Detects signed PDFs upfront and saves edits to a safe separate copy.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Interactive Before / After Proof */}
      <BeforeAfterProof />

      {/* 4. Minimal FAQ */}
      <section className="border-t border-rule py-16 sm:py-24">
        <div className={`${wrap} grid gap-8 lg:grid-cols-[0.65fr_1.35fr] lg:gap-14`}>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-ink">Questions</h2>
          </div>

          <Accordion type="single" collapsible defaultValue="offline" className="w-full">
            {FAQS.map((item) => (
              <AccordionItem key={item.id} value={item.id} className="border-b border-rule">
                <AccordionTrigger className="cursor-pointer py-4 text-left text-sm font-medium text-ink hover:text-hanko hover:no-underline sm:text-base [&>svg]:size-4 [&>svg]:text-muted">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-sm leading-6 text-graphite">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Quiet Hairline Closing Band */}
      <section className="border-t border-rule bg-desk py-12 sm:py-14">
        <div className={`${wrap} flex flex-col justify-between gap-5 sm:flex-row sm:items-center`}>
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              Fix the typo. Keep the layout.
            </h2>
            <p className="mt-1 text-sm text-graphite">
              Free, open source, and offline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/app")}
              className="inline-flex h-10 cursor-pointer items-center rounded-md bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-hanko"
            >
              Open Web Studio
            </button>
            <a
              href={`/download?browser=${browser}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/download?browser=${browser}`);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-rule-strong bg-paper px-4 text-sm font-medium text-ink transition-colors hover:border-ink"
            >
              <BrowserIcon browser={browser} className="size-4 text-graphite" />
              <span>{browserName} Extension</span>
            </a>
          </div>
        </div>
      </section>
    </SiteChrome>
  );
};
