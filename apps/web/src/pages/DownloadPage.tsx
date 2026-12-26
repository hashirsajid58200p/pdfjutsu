import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import edgeIcon from "@iconify-icons/fa6-brands/edge";
import firefoxIcon from "@iconify-icons/fa6-brands/firefox-browser";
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
import Magnet from "@/components/reactbits/Magnet";
import ShinyText from "@/components/reactbits/ShinyText";
import Threads from "@/components/reactbits/Threads";
import { OSIcon, SiteFooter, SiteHeader, wrap } from "@/components/SiteChrome";
import {
  detectBrowserName,
  readInitialDownloadTabFromUrl,
  type DownloadTabId,
  type PlatformId,
} from "@/lib/os";
import { SITE } from "@/site";

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

const DESKTOP_PLATFORMS: PlatformId[] = ["macos", "windows", "linux"];

const TAB_ITEMS: Array<{ id: DownloadTabId; label: string }> = [
  { id: "macos", label: "macOS" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
  { id: "extension", label: "Extension" },
  { id: "web", label: "Web Studio" },
];

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate }) => {
  const [selected, setSelected] = useState<DownloadTabId>("windows");
  const [browserName, setBrowserName] = useState<"Chrome" | "Edge" | "Firefox">("Chrome");

  useEffect(() => {
    setSelected(readInitialDownloadTabFromUrl());
    setBrowserName(detectBrowserName());
  }, []);

  const handleSelect = (id: DownloadTabId) => {
    setSelected(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/download?os=${id}`);
    }
  };

  const isDesktop = selected === "macos" || selected === "windows" || selected === "linux";
  const desktopInfo = isDesktop ? SITE.platforms[selected] : null;

  return (
    <div className="pj-site min-h-screen bg-ink text-paper">
      <div className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]"
        >
          <Threads
            color="#FF5A4A"
            accentColor="#F7F7F1"
            amplitude={1.0}
            distance={0.25}
            lineCount={56}
            thickness={1.0}
            angle={8}
            speed={0.55}
            parting={0.55}
            fade={0.4}
            brightness={1.15}
            opacity={0.65}
            enableMouseInteraction={true}
          />
        </div>

        <SiteHeader currentPath="/download" onNavigate={onNavigate} />

        <main className={`${wrap} pb-24 pt-14 text-center sm:pt-20`}>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            Download PDFJutsu
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-mist sm:text-lg">
            Start instantly in your browser, install the MV3 extension, or run the native Desktop app with full local OS font discovery.
          </p>

          {/* Animate UI Spring-Highlighted Platform Tabs */}
          <div className="mt-10 flex justify-center">
            <Tabs value={selected} onValueChange={(v) => handleSelect(v as DownloadTabId)}>
              <TabsHighlight mode="parent" className="rounded-full bg-white/[0.1] ring-1 ring-vermilion/60">
                <TabsList
                  aria-label="Choose platform"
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
                          {tab.id === "macos" || tab.id === "windows" || tab.id === "linux" ? (
                            <OSIcon platform={tab.id} className={`size-4 ${active ? "text-vermilion" : ""}`} />
                          ) : tab.id === "extension" ? (
                            <Icon icon={chromeIcon} className={`size-4 ${active ? "text-vermilion" : ""}`} aria-hidden="true" />
                          ) : (
                            <Icon icon={globeIcon} className={`size-4 ${active ? "text-vermilion" : ""}`} aria-hidden="true" />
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
                {desktopInfo
                  ? desktopInfo.installerTitle
                  : selected === "extension"
                    ? `PDFJutsu for ${browserName}, Chrome, Edge & Firefox`
                    : "Instant Offline Web Studio"}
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
                ) : selected === "extension" ? (
                  <a
                    href={SITE.releasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-vermilion px-9 text-base font-semibold text-ink shadow-[0_12px_32px_-8px_rgba(255,90,74,0.45)] transition-colors hover:bg-paper sm:text-lg"
                  >
                    <Icon
                      icon={
                        browserName === "Firefox"
                          ? firefoxIcon
                          : browserName === "Edge"
                            ? edgeIcon
                            : chromeIcon
                      }
                      className="size-5"
                      aria-hidden="true"
                    />
                    <span>Get {browserName} Extension</span>
                    <Icon icon={downloadIcon} className="size-4.5" aria-hidden="true" />
                  </a>
                ) : (
                  <a
                    href={desktopInfo!.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-vermilion px-9 text-base font-semibold text-ink shadow-[0_12px_32px_-8px_rgba(255,90,74,0.45)] transition-colors hover:bg-paper sm:text-lg"
                  >
                    <OSIcon platform={selected as PlatformId} className="size-5" />
                    <span>{desktopInfo!.primaryButtonLabel}</span>
                    <Icon icon={downloadIcon} className="size-4.5" aria-hidden="true" />
                  </a>
                )}
              </Magnet>

              {selected !== "web" && (
                <button
                  type="button"
                  onClick={() => onNavigate("/app")}
                  className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-7 text-base font-semibold text-paper transition-colors hover:border-vermilion/55 hover:text-vermilion"
                >
                  <span>Try Web Studio now</span>
                  <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-mist">
              {desktopInfo
                ? desktopInfo.requirements
                : selected === "extension"
                  ? "Manifest V3 with bundled local PDFium + HarfBuzz WASM. Zero <all_urls> host permissions."
                  : "Runs completely inside your browser tab via WebAssembly. Works offline once loaded."}
            </p>
          </div>

          {/* Detail Cards + All-Platforms Direct Grid */}
          <div className="mx-auto mt-14 max-w-4xl space-y-5 text-left">
            {desktopInfo && (
              <section className="overflow-hidden rounded-3xl border border-white/12 bg-[#131418]">
                <div className="grid gap-6 p-7 sm:grid-cols-[15rem_1fr] sm:p-9">
                  <div>
                    <div className="inline-flex items-center gap-2 text-lg font-semibold text-paper">
                      <OSIcon platform={selected as PlatformId} className="size-5 text-vermilion" />
                      <span>{desktopInfo.label}</span>
                    </div>
                    <p className="mt-2 font-mono text-xs text-slate">{desktopInfo.installerFormat}</p>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-paper">
                      {desktopInfo.installerTitle}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-mist">
                      {desktopInfo.installerDescription}
                    </p>
                    <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-jade">
                      <Icon icon={checkIcon} className="size-3.5" aria-hidden="true" />
                      <span>{desktopInfo.notes}</span>
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="grid gap-6 rounded-3xl border border-vermilion/25 bg-[#171213] p-7 sm:grid-cols-[15rem_1fr] sm:p-9">
              <div>
                <h3 className="text-lg font-semibold text-vermilion">$0 forever · MIT Core</h3>
                <p className="mt-1.5 text-xs text-mist/80">No trials. No watermarks.</p>
              </div>
              <div className="max-w-lg text-sm leading-6 text-paper/90">
                Every core capability — 5-tier same-font editing, HarfBuzz Urdu &amp; Arabic RTL shaping, Before/After pixel diff, page organization, and signed-PDF copy protection — runs locally for free across all platforms.
              </div>
            </section>

            {/* Crawler-visible direct links for every desktop platform + extension */}
            <section
              aria-labelledby="all-platforms-heading"
              className="rounded-3xl border border-white/12 bg-[#131418] p-7 sm:p-9"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="all-platforms-heading" className="text-lg font-semibold text-paper">
                  All desktop &amp; browser packages
                </h2>
                <span className="font-mono text-xs text-vermilion">v{SITE.version} · $0</span>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {DESKTOP_PLATFORMS.map((id) => {
                  const info = SITE.platforms[id];
                  return (
                    <div
                      key={id}
                      className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-5"
                    >
                      <div className="flex items-center gap-2 text-base font-semibold text-paper">
                        <OSIcon platform={id} className="size-4 text-vermilion" />
                        <span>{info.label}</span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-slate">
                        {info.installerFormat}
                      </p>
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
                <span>Want to inspect or build from source locally?</span>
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
