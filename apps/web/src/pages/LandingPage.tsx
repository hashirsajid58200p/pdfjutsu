import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import languagesIcon from "@iconify-icons/lucide/languages";
import lockIcon from "@iconify-icons/lucide/lock";
import playIcon from "@iconify-icons/lucide/play";
import typeIcon from "@iconify-icons/lucide/type";
import ClosingSection from "@/components/ClosingSection";
import DemoVideoModal from "@/components/DemoVideoModal";
import FeaturesShowcase from "@/components/FeaturesShowcase";
import InteractivePdfShowcase from "@/components/InteractivePdfShowcase";
import ProofAndPrivacy from "@/components/ProofAndPrivacy";
import Beams from "@/components/reactbits/Beams";
import BlurText from "@/components/reactbits/BlurText";
import Magnet from "@/components/reactbits/Magnet";
import { BrowserIcon, SiteFooter, SiteHeader, wrap } from "@/components/SiteChrome";
import { detectBrowserId, getBrowserDisplayName, type BrowserId } from "@/lib/os";

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [browser, setBrowser] = useState<BrowserId>("chrome");
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    setBrowser(detectBrowserId());
  }, []);

  const browserName = getBrowserDisplayName(browser);

  return (
    <div className="pj-site min-h-screen bg-ink text-paper">
      <div id="top" className="relative isolate overflow-hidden bg-ink text-paper">
        {/* ReactBits Beams — Glossy Diagonal Obsidian Ribbons with Vermilion Sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[52rem] overflow-hidden"
        >
          <Beams
            color="#E84A3A"
            rotation={28}
            beamWidth={2.6}
            speed={1.2}
            depth={0.9}
            sharpness={1.15}
            glow={0.45}
            brightness={0.95}
            fillLight={0.14}
            fade={0.38}
            opacity={0.78}
            mouseInteraction={true}
            mouseStrength={0.35}
            className="size-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/25 via-ink/35 to-ink" />
        </div>

        <SiteHeader currentPath="/" onNavigate={onNavigate} />

        <main className={`${wrap} relative`}>
          {/* Asymmetric Editorial Split Hero */}
          <div className="grid items-end gap-8 pb-10 pt-12 sm:pt-16 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12 lg:pb-12 lg:pt-20">
            <div className="text-left">
              <h1 className="text-4xl font-semibold leading-[1.03] tracking-tight sm:text-6xl lg:text-[4.35rem]">
                <BlurText
                  as="span"
                  text="Edit PDFs in place."
                  delay={55}
                  animateBy="words"
                  trigger="load"
                  className="block justify-start"
                />
                <span className="mt-2.5 inline-flex flex-wrap items-baseline gap-x-3 gap-y-3">
                  <span>Keep the</span>
                  <span className="relative inline-block rounded-lg border border-vermilion/60 bg-vermilion/12 px-2.5 py-0.5 leading-none text-vermilion">
                    same font
                    <span
                      aria-hidden="true"
                      className="absolute -left-1 -top-1 size-2 rounded-[2px] bg-vermilion"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 size-2 rounded-[2px] bg-vermilion"
                    />
                  </span>
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-paper/80 sm:text-lg">
                Click any line on the page and type. Runs 100% offline inside your browser or extension.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Magnet
                  padding={45}
                  magnetStrength={3.5}
                  wrapperClassName="w-full sm:w-auto"
                  innerClassName="w-full sm:w-auto"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate("/app")}
                    className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-vermilion px-7 text-sm font-semibold text-ink shadow-[0_12px_32px_-10px_rgba(255,90,74,0.5)] transition-colors hover:bg-paper sm:w-auto sm:text-base"
                  >
                    <span>Open Web Studio</span>
                    <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
                  </button>
                </Magnet>

                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-black/45 px-6 text-sm font-semibold text-paper backdrop-blur-md transition-colors hover:border-vermilion/55 hover:text-vermilion sm:w-auto sm:text-base"
                >
                  <Icon icon={playIcon} className="size-3.5 text-vermilion [&_*]:fill-current" aria-hidden="true" />
                  <span>Watch demo</span>
                </button>
              </div>
            </div>

            {/* Right Asymmetric Spec Column (Terse, Factual, Zero Fluff) */}
            <div className="rounded-2xl border border-white/12 bg-[#0E0F13]/85 p-5 backdrop-blur-xl">
              <ul className="divide-y divide-white/8 text-sm">
                <li className="flex items-center justify-between gap-3 pb-3">
                  <span className="inline-flex items-center gap-2.5 text-paper">
                    <Icon icon={typeIcon} className="size-4 text-vermilion" aria-hidden="true" />
                    5-tier font check
                  </span>
                  <span className="font-mono text-xs text-jade">Zero silent swaps</span>
                </li>
                <li className="flex items-center justify-between gap-3 py-3">
                  <span className="inline-flex items-center gap-2.5 text-paper">
                    <Icon icon={languagesIcon} className="size-4 text-vermilion" aria-hidden="true" />
                    Urdu &amp; Arabic RTL
                  </span>
                  <span className="font-mono text-xs text-mist">HarfBuzz WASM</span>
                </li>
                <li className="flex items-center justify-between gap-3 pt-3">
                  <span className="inline-flex items-center gap-2.5 text-paper">
                    <Icon icon={lockIcon} className="size-4 text-vermilion" aria-hidden="true" />
                    Cloud uploads
                  </span>
                  <span className="font-mono text-xs text-jade">0 bytes</span>
                </li>
              </ul>

              <a
                href={`/download?browser=${browser}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/download?browser=${browser}`);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-paper transition-colors hover:border-vermilion/45 hover:text-vermilion"
              >
                <span className="inline-flex items-center gap-2">
                  <BrowserIcon browser={browser} className="size-4 text-vermilion" />
                  Add to {browserName} · Edit any browser PDF
                </span>
                <Icon icon={arrowUpRightIcon} className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          <DemoVideoModal
            open={demoOpen}
            onClose={() => setDemoOpen(false)}
            onNavigate={onNavigate}
          />

          <div className="relative pb-20 sm:pb-28">
            <InteractivePdfShowcase onNavigate={onNavigate} />
          </div>
        </main>
      </div>

      <ProofAndPrivacy />
      <FeaturesShowcase onNavigate={onNavigate} />
      <ClosingSection browser={browser} onNavigate={onNavigate} />
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
