import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import globeIcon from "@iconify-icons/lucide/globe";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import { BrowserIcon, SiteChrome, wrap } from "@/components/SiteChrome";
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
    <SiteChrome currentPath="/download" onNavigate={onNavigate}>
      <section className={`${wrap} py-14 sm:py-20`}>
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl">
            Browser Extension
          </h1>
          <p className="mt-4 text-base leading-7 text-graphite">
            Open any PDF in Chrome, Edge, or Firefox and edit it directly in place — completely offline.
          </p>
        </div>

        <div className="mt-8 border-b border-rule pb-3">
          <Tabs value={selected} onValueChange={(v) => handleSelect(v as DownloadTabId)}>
            <TabsHighlight mode="parent" className="rounded-md bg-desk">
              <TabsList aria-label="Choose browser" className="inline-flex flex-wrap items-center gap-1">
                {TAB_ITEMS.map((tab) => {
                  const active = tab.id === selected;
                  return (
                    <TabsHighlightItem key={tab.id} value={tab.id}>
                      <TabsTrigger
                        value={tab.id}
                        className={`relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                          active ? "text-ink" : "text-muted hover:text-ink"
                        }`}
                      >
                        {tab.id === "web" ? (
                          <Icon icon={globeIcon} className="size-4 text-graphite" aria-hidden="true" />
                        ) : (
                          <BrowserIcon browser={tab.id} className="size-4 text-graphite" />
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

        {/* Active Browser Panel */}
        <div role="tabpanel" className="mt-8 border-b border-rule pb-12">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-xl font-semibold text-ink sm:text-2xl">
              {browserInfo ? browserInfo.title : "Instant Web Studio"}
            </h2>
            <span className="font-mono text-xs text-muted">v{SITE.version}</span>
          </div>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-graphite">
            {browserInfo
              ? browserInfo.description
              : "Zero install. Open any local PDF straight inside your browser tab using PDFium and HarfBuzz WebAssembly."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {selected === "web" ? (
              <button
                type="button"
                onClick={() => onNavigate("/app")}
                className="inline-flex h-10 cursor-pointer items-center rounded-md bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-hanko"
              >
                Open Web Studio
              </button>
            ) : (
              <a
                href={browserInfo!.primaryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-hanko"
              >
                <BrowserIcon browser={selected as BrowserId} className="size-4" />
                <span>{browserInfo!.primaryButtonLabel}</span>
              </a>
            )}

            {selected !== "web" && (
              <button
                type="button"
                onClick={() => onNavigate("/app")}
                className="inline-flex h-10 cursor-pointer items-center rounded-md border border-rule-strong bg-paper px-4 text-sm font-medium text-ink transition-colors hover:border-ink"
              >
                Try Web Studio now
              </button>
            )}
          </div>

          <p className="mt-4 font-mono text-xs text-muted">
            {browserInfo ? browserInfo.notes : "100% offline · zero uploads"}
          </p>
        </div>

        {/* All Browsers Hairline Grid */}
        <div className="mt-10 grid divide-y divide-rule border-y border-rule md:grid-cols-3 md:divide-x md:divide-y-0">
          {BROWSER_IDS.map((id, idx) => {
            const info = SITE.browsers[id];
            return (
              <div
                key={id}
                className={`flex flex-col justify-between py-7 ${
                  idx === 0 ? "md:pr-7" : idx === 1 ? "md:px-7" : "md:pl-7"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <BrowserIcon browser={id} className="size-4 text-graphite" />
                    <span>{info.label}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted">{info.format}</p>
                  <p className="mt-3 text-sm leading-6 text-graphite">{info.requirements}</p>
                </div>
                <a
                  href={info.primaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex text-sm font-medium text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-hanko hover:decoration-hanko"
                >
                  {info.primaryButtonLabel}
                </a>
              </div>
            );
          })}
        </div>
      </section>
    </SiteChrome>
  );
};
