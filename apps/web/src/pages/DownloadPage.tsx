import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import githubIcon from "@iconify-icons/fa6-brands/github";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import checkIcon from "@iconify-icons/lucide/check";
import downloadIcon from "@iconify-icons/lucide/download";
import globeIcon from "@iconify-icons/lucide/globe";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import Aurora from "@/components/reactbits/Aurora";
import Magnet from "@/components/reactbits/Magnet";
import ShinyText from "@/components/reactbits/ShinyText";
import { BrowserIcon, SiteFooter, SiteHeader, wrap } from "@/components/SiteChrome";
import {
  readInitialDownloadTabFromUrl,
  type BrowserId,
  type DownloadTabId,
} from "@/lib/os";
import { SITE } from "@/site";

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

const BROWSER_IDS: BrowserId[] = ["chrome", "edge", "firefox"];

const TAB_ITEMS: Array<{ id: DownloadTabId; label: string }> = [
  { id: "chrome", label: "Chrome" },
  { id: "edge", label: "Edge" },
  { id: "firefox", label: "Firefox" },
  { id: "web", label: "Web Studio" },
];

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate }) => {
  const [selected, setSelected] = useState<DownloadTabId>("chrome");

  useEffect(() => {
    setSelected(readInitialDownloadTabFromUrl());
  }, []);

  const handleSelect = (id: DownloadTabId) => {
    setSelected(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/download?browser=${id}`);
    }
  };

  const isBrowser = selected === "chrome" || selected === "edge" || selected === "firefox";
  const browserInfo = isBrowser ? SITE.browsers[selected] : null;

  return (
    <div className="pj-site min-h-screen bg-ink text-paper">
      <div className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem] overflow-hidden"
        >
          <Aurora
            colorStops={["#7F1D1D", "#FF5A4A", "#F97316"]}
            amplitude={0.95}
            blend={0.55}
            speed={0.5}
            height={0.5}
            glow={0.5}
            brightness={0.9}
            layers={3}
            direction="top"
            mouseInteraction={true}
            opacity={0.72}
            className="size-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-ink/30 to-ink" />
        </div>

        <SiteHeader currentPath="/download" onNavigate={onNavigate} />

        <main className={`${wrap} pb-24 pt-14 text-center sm:pt-20`}>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            PDFJutsu Browser Extension
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-mist sm:text-lg">
            Open any PDF in Chrome, Edge, or Firefox and edit it directly offline.
          </p>

          {/* Animate UI Spring-Highlighted Browser Tabs */}
          <div className="mt-10 flex justify-center">
            <Tabs value={selected} onValueChange={(v) => handleSelect(v as DownloadTabId)}>
              <TabsHighlight mode="parent" className="rounded-full bg-white/[0.1] ring-1 ring-vermilion/60">
                <TabsList
                  aria-label="Choose browser"
                  className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/12 bg-[#121317] p-1.5 sm:rounded-full"
                >
                  {TAB_ITEMS.map((tab) => {
                    const active = tab.id === selected;
                    return (
                      <TabsHighlightItem key={tab.id} value={tab.id}>
                        <TabsTrigger
                          value={tab.id}
                          className={`relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                            active ? "text-paper" : "text-mist/75 hover:text-paper"
                          }`}
                        >
                          {tab.id === "web" ? (
                            <Icon icon={globeIcon} className={`size-4 ${active ? "text-vermilion" : ""}`} aria-hidden="true" />
                          ) : (
                            <BrowserIcon browser={tab.id} className={`size-4 ${active ? "text-vermilion" : ""}`} />
                          )}
                          <span>{tab.label}</span>
                        </TabsTrigger>
                      </TabsHighlightItem>
                    );
                  })}
                </TabsList>
              </TabsHighlight>
            </Tabs>
          </div>

          {/* Active Selection Spotlight Panel */}
          <div role="tabpanel" className="mx-auto mt-10 max-w-2xl">
            <div className="inline-flex items-center justify-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {browserInfo ? browserInfo.title : "Instant Offline Web Studio"}
              </h2>
              <span className="rounded-full border border-white/15 bg-[#141418] px-3 py-1 font-mono text-xs">
                <ShinyText
                  text={`v${SITE.version}`}
                  color="#C9D0D6"
                  shineColor="#FF5A4A"
                  speed={3.2}
                />
              </span>
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Magnet padding={55} magnetStrength={3.5}>
                {selected === "web" ? (
                  <button
                    type="button"
                    onClick={() => onNavigate("/app")}
                    className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-vermilion px-9 text-base font-semibold text-ink shadow-[0_12px_32px_-8px_rgba(255,90,74,0.45)] transition-colors hover:bg-paper sm:text-lg"
                  >
                    <Icon icon={globeIcon} className="size-5" aria-hidden="true" />
                    <span>Open Web Studio Now</span>
                    <Icon icon={arrowUpRightIcon} className="size-4.5" aria-hidden="true" />
                  </button>
                ) : (
                  <a
                    href={browserInfo!.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-vermilion px-9 text-base font-semibold text-ink shadow-[0_12px_32px_-8px_rgba(255,90,74,0.45)] transition-colors hover:bg-paper sm:text-lg"
                  >
                    <BrowserIcon browser={selected as BrowserId} className="size-5" />
                    <span>{browserInfo!.primaryButtonLabel}</span>
                    <Icon icon={downloadIcon} className="size-4.5" aria-hidden="true" />
                  </a>
                )}
              </Magnet>

              {selected !== "web" && (
                <button
                  type="button"
                  onClick={() => onNavigate("/app")}
                  className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-black/45 px-7 text-base font-semibold text-paper backdrop-blur-md transition-colors hover:border-vermilion/55 hover:text-vermilion"
                >
                  <span>Try Web Studio now</span>
                  <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-mist">
              {browserInfo
                ? browserInfo.requirements
                : "Runs completely inside your browser tab via WebAssembly. Works offline once loaded."}
            </p>
          </div>

          {/* Detail Cards + All-Browsers Direct Grid */}
          <div className="mx-auto mt-14 max-w-4xl space-y-5 text-left">
            {browserInfo && (
              <section className="overflow-hidden rounded-3xl border border-white/12 bg-[#131418]">
                <div className="grid gap-6 p-7 sm:grid-cols-[15rem_1fr] sm:p-9">
                  <div>
                    <div className="inline-flex items-center gap-2 text-lg font-semibold text-paper">
                      <BrowserIcon browser={selected as BrowserId} className="size-5 text-vermilion" />
                      <span>{browserInfo.label}</span>
                    </div>
                    <p className="mt-2 font-mono text-xs text-slate">{browserInfo.format}</p>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-paper">{browserInfo.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-mist">{browserInfo.description}</p>
                    <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-jade">
                      <Icon icon={checkIcon} className="size-3.5" aria-hidden="true" />
                      <span>{browserInfo.notes}</span>
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="grid gap-6 rounded-3xl border border-vermilion/25 bg-[#171213] p-7 sm:grid-cols-[15rem_1fr] sm:p-9">
              <div>
                <h3 className="text-lg font-semibold text-vermilion">$0 forever · MIT Core</h3>
                <p className="mt-1.5 text-xs text-mist/80">No accounts. No watermarks.</p>
              </div>
              <div className="max-w-lg text-sm leading-6 text-paper/90">
                Every core feature — embedded glyph checks, transparent fallback font reporting, post-edit render verification with automatic rollback, page organization, and signed-PDF copy protection — runs 100% locally in your browser. Web Studio is the primary target while Urdu, Arabic, Hindi, and Chinese editing are being built and verified.
              </div>
            </section>

            {/* Direct Links for Every Browser */}
            <section
              aria-labelledby="all-browsers-heading"
              className="rounded-3xl border border-white/12 bg-[#131418] p-7 sm:p-9"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="all-browsers-heading" className="text-lg font-semibold text-paper">
                  All supported browsers
                </h2>
                <span className="font-mono text-xs text-vermilion">MV3 · v{SITE.version} · $0</span>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {BROWSER_IDS.map((id) => {
                  const info = SITE.browsers[id];
                  return (
                    <div
                      key={id}
                      className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-5"
                    >
                      <div className="flex items-center gap-2 text-base font-semibold text-paper">
                        <BrowserIcon browser={id} className="size-4 text-vermilion" />
                        <span>{info.label}</span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-slate">{info.format}</p>
                      <p className="mt-2.5 flex-1 text-xs leading-5 text-mist/85">
                        {info.requirements}
                      </p>
                      <a
                        href={info.primaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center justify-between gap-2 rounded-xl border border-vermilion/35 bg-vermilion/10 px-3.5 py-2 text-xs font-semibold text-vermilion transition-colors hover:bg-vermilion hover:text-ink"
                      >
                        <span className="truncate">{info.primaryButtonLabel}</span>
                        <Icon icon={downloadIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4 text-xs text-mist">
                <span>Want to inspect or build the extension from source?</span>
                <a
                  href={SITE.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-paper transition-colors hover:text-vermilion"
                >
                  <Icon icon={githubIcon} className="size-4" aria-hidden="true" />
                  <span>View MIT Repository on GitHub</span>
                </a>
              </div>
            </section>
          </div>
        </main>
      </div>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
