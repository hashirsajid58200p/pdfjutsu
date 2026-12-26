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
import BlurText from "@/components/reactbits/BlurText";
import Magnet from "@/components/reactbits/Magnet";
import Threads from "@/components/reactbits/Threads";
import { OSIcon, SiteFooter, SiteHeader, wrap } from "@/components/SiteChrome";
import { detectPlatform, getPlatformDisplayName, type PlatformId } from "@/lib/os";

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [platform, setPlatform] = useState<PlatformId>("windows");
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  const osName = getPlatformDisplayName(platform);

  return (
    <div className="pj-site min-h-screen bg-ink text-paper">
      <div id="top" className="relative isolate overflow-hidden bg-ink text-paper">
        {/* Atmospheric ReactBits Threads in Hanko Vermilion & Washi Paper */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-screen min-h-[44rem]"
        >
          <Threads
            color="#FF5A4A"
            accentColor="#F7F7F1"
            amplitude={1.15}
            distance={0.28}
            lineCount={64}
            thickness={1.1}
            angle={10}
            speed={0.65}
            parting={0.65}
            fade={0.35}
            brightness={1.25}
            opacity={0.72}
            enableMouseInteraction={true}
          />
        </div>

        <SiteHeader currentPath="/" onNavigate={onNavigate} />

        <main className={`${wrap} relative text-center`}>
          <div className="relative flex flex-col items-center justify-center pb-10 pt-14 sm:pb-12 sm:pt-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 mx-auto h-[26rem] max-w-4xl -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(10,10,10,0.72)_30%,transparent)]"
            />

            <h1 className="mx-auto max-w-5xl text-4xl font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.75rem]">
              <BlurText
                as="span"
                text="Edit any PDF in place."
                delay={65}
                animateBy="words"
                trigger="load"
                className="block justify-center"
              />
              <BlurText
                as="span"
                text="Keep the exact same font."
                delay={85}
                animateBy="words"
                trigger="load"
                className="mt-1 block justify-center text-vermilion"
              />
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-lg leading-7 text-paper/85 sm:text-xl">
              Click any line directly on the page and type. Keep embedded fonts, layout, and Urdu or Arabic RTL script intact — free and 100% offline on your device.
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
                className="group inline-flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] px-7 text-base font-semibold text-paper backdrop-blur-md transition-all hover:border-vermilion/55 hover:bg-white/[0.08] hover:text-vermilion sm:w-auto sm:text-lg"
              >
                <Icon
                  icon={playIcon}
                  className="size-4 text-vermilion transition-transform group-hover:scale-110 [&_*]:fill-current"
                  aria-hidden="true"
                />
                <span>Watch demo</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-mist/75 sm:text-sm">
              <a
                href={`/download?os=${platform}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/download?os=${platform}`);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 font-medium text-paper/90 transition-colors hover:text-vermilion"
              >
                <OSIcon platform={platform} className="size-3.5 text-vermilion" />
                <span>Download for {osName}</span>
              </a>
              <span aria-hidden="true" className="text-white/20">·</span>
              <a
                href="/download?os=extension"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/download?os=extension");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="transition-colors hover:text-paper"
              >
                Chrome, Edge &amp; Firefox Extension
              </a>
              <span aria-hidden="true" className="text-white/20">·</span>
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
      <ClosingSection platform={platform} onNavigate={onNavigate} />
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
