import { useState } from "react";
import { Icon } from "@iconify/react/offline";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import fileSignatureIcon from "@iconify-icons/lucide/file-signature";
import scanTextIcon from "@iconify-icons/lucide/scan-text";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { BrowserIcon, wrap } from "@/components/SiteChrome";

const SCREENS = [
  { id: "edit", label: "Edit", src: "/media/studio-edit.webp", caption: "Click any line directly on the sheet." },
  { id: "diff", label: "Diff", src: "/media/studio-diff.webp", caption: "Verify 0.00% drift before saving." },
  { id: "rtl", label: "Urdu RTL", src: "/media/studio-rtl.webp", caption: "Connected Urdu/Arabic + LTR numbers." },
  { id: "fonts", label: "Fonts", src: "/media/studio-inspector.webp", caption: "Inspect subsets, drop .ttf/.otf, reorder pages." },
] as const;

const FONT_TIERS = [
  { id: "T1", name: "Embedded Original", rule: "Used directly when embedded glyphs cover your text." },
  { id: "T2", name: "Local Browser Font", rule: "Matches installed fonts via Local Font Access API." },
  { id: "T3", name: "Offline Cache", rule: "Reuses locally cached open-source fonts." },
  { id: "T4", name: "Metric-Safe Free", rule: "Bundled Liberation & Noto — zero line shift." },
  { id: "T5", name: "Your .ttf / .otf", rule: "Drop any custom font file directly in the studio." },
] as const;

export default function FeaturesShowcase({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [screenId, setScreenId] = useState<(typeof SCREENS)[number]["id"]>("edit");
  const [activeTier, setActiveTier] = useState(0);
  const [guardMode, setGuardMode] = useState<"signed" | "scanned">("signed");

  const activeScreen = SCREENS.find((s) => s.id === screenId) ?? SCREENS[0];

  return (
    <section id="features" className={`${wrap} border-t border-white/8 py-20 sm:py-28`}>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Inside the studio.
        </h2>
        <span className="font-mono text-xs text-slate">
          PDFium + HarfBuzz WASM · 100% local
        </span>
      </div>

      {/* Asymmetric 2-Row Bento — Zero Walls of Text */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Tile 1 (7 cols): Real Studio Capture Switcher */}
        <SpotlightCard
          spotlightColor="#FF5A4A"
          intensity={0.1}
          borderGlow={0.35}
          className="flex flex-col justify-between rounded-3xl border border-white/10 !bg-[#111216] !p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-paper">Real studio views</h3>
            <Tabs value={screenId} onValueChange={(v) => setScreenId(v as typeof screenId)}>
              <TabsHighlight mode="parent" className="rounded-lg bg-white/[0.11] ring-1 ring-white/15">
                <TabsList className="inline-flex items-center gap-0.5 rounded-xl border border-white/10 bg-black/40 p-1">
                  {SCREENS.map((s) => (
                    <TabsHighlightItem key={s.id} value={s.id}>
                      <TabsTrigger
                        value={s.id}
                        className={`relative z-10 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          screenId === s.id ? "text-paper" : "text-slate hover:text-mist"
                        }`}
                      >
                        {s.label}
                      </TabsTrigger>
                    </TabsHighlightItem>
                  ))}
                </TabsList>
              </TabsHighlight>
            </Tabs>
          </div>

          <div className="mt-4 aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0A0A0D]">
            <img
              src={activeScreen.src}
              alt={activeScreen.caption}
              width={1280}
              height={800}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          </div>

          <p className="mt-3 text-xs text-mist/80">{activeScreen.caption}</p>
        </SpotlightCard>

        {/* Tile 2 (5 cols): Interactive 5-Tier Honest Font Ladder */}
        <SpotlightCard
          spotlightColor="#FF5A4A"
          intensity={0.12}
          borderGlow={0.35}
          className="flex flex-col justify-between rounded-3xl border border-white/10 !bg-[#111216] !p-5 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-paper">5-tier font order</h3>
              <span className="font-mono text-[11px] text-vermilion">Never silent</span>
            </div>

            <div className="mt-4 space-y-1.5">
              {FONT_TIERS.map((tier, idx) => {
                const isSelected = idx === activeTier;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setActiveTier(idx)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "border-vermilion/45 bg-vermilion/[0.08]"
                        : "border-white/8 bg-white/[0.02] hover:border-white/15"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-paper">
                        <span className={`font-mono ${isSelected ? "text-vermilion" : "text-slate"}`}>
                          {tier.id}
                        </span>
                        <span>{tier.name}</span>
                      </div>
                      {isSelected && (
                        <p className="mt-1 text-xs leading-5 text-mist/85">{tier.rule}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <a
            href="/why-does-the-font-change-when-i-edit-a-pdf"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/why-does-the-font-change-when-i-edit-a-pdf");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-mist transition-colors hover:text-vermilion"
          >
            <span>Why PDF fonts change</span>
            <Icon icon={arrowUpRightIcon} className="size-3.5" aria-hidden="true" />
          </a>
        </SpotlightCard>

        {/* Tile 3 (5 cols): Browser Extension Direct PDF Edit */}
        <SpotlightCard
          spotlightColor="#FF5A4A"
          intensity={0.12}
          borderGlow={0.35}
          className="flex flex-col justify-between rounded-3xl border border-white/10 !bg-[#111216] !p-5 lg:col-span-5"
        >
          <div>
            <h3 className="text-base font-semibold text-paper">Edit any PDF in your browser</h3>
            <p className="mt-1.5 text-xs leading-5 text-mist/80">
              Open a PDF tab in Chrome, Edge, or Firefox and edit it directly with the MV3 extension.
            </p>

            {/* Compact Browser Tab Strip Mockup */}
            <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#0A0B0E]">
              <div className="flex items-center justify-between border-b border-white/8 px-3 py-2 font-mono text-[11px] text-mist">
                <span className="truncate">statement-2026.pdf</span>
                <span className="rounded-full bg-vermilion px-2.5 py-0.5 text-[10px] font-bold text-ink">
                  Edit in PDFJutsu
                </span>
              </div>
              <div className="flex items-center justify-around py-4">
                {(["chrome", "edge", "firefox"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      onNavigate(`/download?browser=${b}`);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-paper transition-colors hover:border-vermilion/45 hover:text-vermilion"
                  >
                    <BrowserIcon browser={b} className="size-3.5 text-vermilion" />
                    <span className="capitalize">{b}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/download");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-vermilion hover:underline"
          >
            <span>Get browser extension</span>
            <Icon icon={arrowUpRightIcon} className="size-3.5" aria-hidden="true" />
          </a>
        </SpotlightCard>

        {/* Tile 4 (7 cols): Signed & Scanned Edge-Case Guard */}
        <SpotlightCard
          spotlightColor="#FF5A4A"
          intensity={0.1}
          borderGlow={0.35}
          className="flex flex-col justify-between rounded-3xl border border-white/10 !bg-[#111216] !p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-paper">Signed &amp; scanned safety</h3>
            <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1 text-xs">
              <button
                type="button"
                onClick={() => setGuardMode("signed")}
                className={`cursor-pointer rounded-lg px-3 py-1 font-medium transition-colors ${
                  guardMode === "signed" ? "bg-white/12 text-paper" : "text-slate hover:text-mist"
                }`}
              >
                Signed PDF
              </button>
              <button
                type="button"
                onClick={() => setGuardMode("scanned")}
                className={`cursor-pointer rounded-lg px-3 py-1 font-medium transition-colors ${
                  guardMode === "scanned" ? "bg-white/12 text-paper" : "text-slate hover:text-mist"
                }`}
              >
                Scanned Page
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-1 items-center rounded-xl border border-white/10 bg-[#0A0B0E] p-5">
            {guardMode === "signed" ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between w-full">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber/15 text-amber">
                    <Icon icon={fileSignatureIcon} className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-paper">/Sig seal detected</div>
                    <div className="mt-0.5 text-xs text-mist/80">
                      Saves to a copy so the signed original stays valid.
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg border border-jade/35 bg-jade/10 px-3 py-1.5 font-mono text-xs font-semibold text-jade">
                  contract-edited.pdf
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between w-full">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-vermilion/15 text-vermilion">
                    <Icon icon={scanTextIcon} className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-paper">Image-only scan flagged</div>
                    <div className="mt-0.5 text-xs text-mist/80">
                      Place crisp vector text on top without breaking the scan.
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg border border-vermilion/35 bg-vermilion/10 px-3 py-1.5 font-mono text-xs font-semibold text-vermilion">
                  + Overlay text
                </span>
              </div>
            )}
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
