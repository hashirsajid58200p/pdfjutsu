import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import githubIcon from "@iconify-icons/fa6-brands/github";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import downloadIcon from "@iconify-icons/lucide/download";
import globeIcon from "@iconify-icons/lucide/globe";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import Beams from "@/components/reactbits/Beams";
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
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] overflow-hidden"
        >
          <Beams
            color="#E84A3A"
            rotation={28}
            beamWidth={2.6}
            speed={1.0}
            depth={0.85}
            glow={0.4}
            brightness={0.9}
            fillLight={0.12}
            fade={0.4}
            opacity={0.72}
            mouseInteraction={true}
            className="size-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/30 via-ink/40 to-ink" />
        </div>

        <SiteHeader currentPath="/download" onNavigate={onNavigate} />

        <main className={`${wrap} pb-20 pt-14 text-center sm:pt-20`}>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            PDFJutsu Extension
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm text-mist sm:text-base">
            Open any PDF in your browser and edit it right away — 100% offline.
          </p>

          <div className="mt-8 flex justify-center">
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
                          className={`relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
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

          <div role="tabpanel" className="mx-auto mt-8 max-w-xl">
            <div className="inline-flex items-center justify-center gap-2.5">
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {browserInfo ? browserInfo.title : "Instant Web Studio"}
              </h2>
              <span className="rounded-full border border-white/15 bg-[#141418] px-2.5 py-0.5 font-mono text-xs">
                <ShinyText text={`v${SITE.version}`} color="#C9D0D6" shineColor="#FF5A4A" speed={3.2} />
              </span>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Magnet padding={45} magnetStrength={3.5}>
                {selected === "web" ? (
                  <button
                    type="button"
                    onClick={() => onNavigate("/app")}
                    className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-vermilion px-8 text-sm font-semibold text-ink transition-colors hover:bg-paper sm:text-base"
                  >
                    <Icon icon={globeIcon} className="size-4.5" aria-hidden="true" />
                    <span>Open Web Studio</span>
                    <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <a
                    href={browserInfo!.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-vermilion px-8 text-sm font-semibold text-ink transition-colors hover:bg-paper sm:text-base"
                  >
                    <BrowserIcon browser={selected as BrowserId} className="size-4.5" />
                    <span>{browserInfo!.primaryButtonLabel}</span>
                    <Icon icon={downloadIcon} className="size-4" aria-hidden="true" />
                  </a>
                )}
              </Magnet>

              {selected !== "web" && (
                <button
                  type="button"
                  onClick={() => onNavigate("/app")}
                  className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-black/45 px-6 text-sm font-semibold text-paper backdrop-blur-md transition-colors hover:border-vermilion/55 hover:text-vermilion"
                >
                  <span>Try Web Studio</span>
                  <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="mt-4 text-xs text-mist/80">
              {browserInfo ? browserInfo.notes : "Runs in your browser via WebAssembly · zero install."}
            </p>
          </div>

          <div className="mx-auto mt-14 grid max-w-4xl gap-4 text-left md:grid-cols-3">
            {BROWSER_IDS.map((id) => {
              const info = SITE.browsers[id];
              return (
                <div
                  key={id}
                  className="flex flex-col rounded-2xl border border-white/10 bg-[#121317] p-5"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-paper">
                    <BrowserIcon browser={id} className="size-4 text-vermilion" />
                    <span>{info.label}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate">{info.format}</p>
                  <p className="mt-2.5 flex-1 text-xs leading-5 text-mist/80">{info.requirements}</p>
                  <a
                    href={info.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center justify-between rounded-xl border border-vermilion/35 bg-vermilion/10 px-3.5 py-2 text-xs font-semibold text-vermilion transition-colors hover:bg-vermilion hover:text-ink"
                  >
                    <span>{info.primaryButtonLabel}</span>
                    <Icon icon={downloadIcon} className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              );
            })}
          </div>

          <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121317] px-5 py-3.5 text-xs text-mist">
            <span>MIT open source · Zero uploads · $0 forever</span>
            <a
              href={SITE.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-paper hover:text-vermilion"
            >
              <Icon icon={githubIcon} className="size-4" aria-hidden="true" />
              <span>GitHub</span>
            </a>
          </div>
        </main>
      </div>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
