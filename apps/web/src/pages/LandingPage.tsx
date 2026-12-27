import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import playIcon from "@iconify-icons/lucide/play";
import ClosingSection from "@/components/ClosingSection";
import DemoVideoModal from "@/components/DemoVideoModal";
import FeaturesShowcase from "@/components/FeaturesShowcase";
import GuidesPreview from "@/components/GuidesPreview";
import HowItWorks from "@/components/HowItWorks";
import InteractivePdfShowcase from "@/components/InteractivePdfShowcase";
import PlatformStrip from "@/components/PlatformStrip";
import ProofAndPrivacy from "@/components/ProofAndPrivacy";
import Aurora from "@/components/reactbits/Aurora";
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
        {/* ReactBits Aurora — Smooth Vermilion Atmospheric Cinema Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-screen min-h-[42rem] overflow-hidden"
        >
          <Aurora
            colorStops={["#7F1D1D", "#FF5A4A", "#F97316"]}
            amplitude={1.05}
            blend={0.55}
            speed={0.55}
            height={0.55}
            glow={0.55}
            brightness={0.95}
            layers={3}
            direction="top"
            mouseInteraction={true}
            opacity={0.78}
            className="size-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-ink/20 to-ink" />
        </div>

        <SiteHeader currentPath="/" onNavigate={onNavigate} />

        <main className={`${wrap} relative text-center`}>
          <div className="relative flex flex-col items-center justify-center pb-10 pt-14 sm:pb-12 sm:pt-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 mx-auto h-[26rem] max-w-4xl -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(10,10,10,0.82)_35%,transparent)]"
            />

            <h1 className="mx-auto max-w-5xl text-4xl font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.75rem]">
              <BlurText
                as="span"
                text="Edit PDF text locally."
                delay={65}
                animateBy="words"
                trigger="load"
                className="block justify-center"
              />
              <BlurText
                as="span"
                text="Never break your file."
                delay={85}
                animateBy="words"
                trigger="load"
                className="mt-1 block justify-center text-vermilion"
              />
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-paper/85 sm:text-xl">
              Edit supported Latin text offline in your browser. Checks font glyphs before applying, reports any fallback honestly, and rolls back if an edit would overlap or overflow.
            </p>

            <div className="mt-9 flex w-full flex-col items-center justify-center gap-3.5 sm:w-auto sm:flex-row sm:gap-5">
              <Magnet
                padding={55}
                magnetStrength={3.5}
                wrapperClassName="w-full sm:w-auto"
                innerClassName="w-full sm:w-auto"
              >
                <button
                  type="button"
                  onClick={() => onNavigate("/app")}
                  className="inline-flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-vermilion px-9 text-base font-semibold text-ink shadow-[0_12px_36px_-10px_rgba(255,90,74,0.5)] transition-colors hover:bg-paper sm:w-auto sm:text-lg"
                >
                  <span>Open Web Studio</span>
                  <Icon icon={arrowUpRightIcon} className="size-4.5" aria-hidden="true" />
                </button>
              </Magnet>

              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="group inline-flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/15 bg-black/45 px-7 text-base font-semibold text-paper backdrop-blur-md transition-all hover:border-vermilion/55 hover:bg-black/65 hover:text-vermilion sm:w-auto sm:text-lg"
              >
                <Icon
                  icon={playIcon}
                  className="size-4 text-vermilion transition-transform group-hover:scale-110 [&_*]:fill-current"
                  aria-hidden="true"
                />
                <span>Watch demo</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-mist/85 sm:text-sm">
              <a
                href={`/download?browser=${browser}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/download?browser=${browser}`);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 font-medium text-paper transition-colors hover:text-vermilion"
              >
                <BrowserIcon browser={browser} className="size-3.5 text-vermilion" />
                <span>Add to {browserName} — edit any browser PDF</span>
              </a>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>Chrome, Edge &amp; Firefox</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>$0 · Zero uploads</span>
            </div>
          </div>

          <DemoVideoModal
            open={demoOpen}
            onClose={() => setDemoOpen(false)}
            onNavigate={onNavigate}
          />

          <div className="relative pb-20 pt-2 sm:pb-32 sm:pt-4">
            <InteractivePdfShowcase onNavigate={onNavigate} />
          </div>
        </main>
      </div>

      <HowItWorks />
      <ProofAndPrivacy />
      <PlatformStrip onNavigate={onNavigate} />
      <FeaturesShowcase />
      <GuidesPreview onNavigate={onNavigate} />
      <ClosingSection browser={browser} onNavigate={onNavigate} />
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
