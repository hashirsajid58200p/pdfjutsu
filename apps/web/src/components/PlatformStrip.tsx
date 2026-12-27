import { Icon } from "@iconify/react/offline";
import globeIcon from "@iconify-icons/lucide/globe";
import languagesIcon from "@iconify-icons/lucide/languages";
import puzzleIcon from "@iconify-icons/lucide/puzzle";
import typeIcon from "@iconify-icons/lucide/type";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { wrap } from "@/components/SiteChrome";

const SURFACES = [
  {
    id: "web",
    title: "Web Studio",
    badge: ".wasm",
    caption: "Zero install. Open any PDF straight inside your browser tab.",
    icon: globeIcon,
    action: "/app",
  },
  {
    id: "extension",
    title: "Browser Extension",
    badge: "Chrome / Edge / FF",
    caption: "Open any PDF in your browser and edit it right away — 100% offline.",
    icon: puzzleIcon,
    action: "/download",
  },
  {
    id: "fonts",
    title: "Honest Font Check",
    badge: ".ttf / .otf",
    caption: "Checks embedded glyphs first, verifies via HarfBuzz, and discloses any fallback.",
    icon: typeIcon,
    action: "/edit-pdf-without-changing-font",
  },
  {
    id: "rtl",
    title: "Multilingual Roadmap",
    badge: "Phases 2–4",
    caption: "Latin active now; Urdu, Arabic, Hindi & Chinese disabled until pixel tests pass.",
    icon: languagesIcon,
    action: "/urdu-arabic-pdf-editor",
  },
] as const;

export default function PlatformStrip({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <section id="platforms" className={`${wrap} py-24 sm:py-32`}>
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-medium text-vermilion">Built for your browser</p>
        <h2 className="mt-3 text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl">
          One offline engine.{" "}
          <span className="text-mist/55">Web Studio &amp; Extension.</span>
        </h2>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SURFACES.map((item) => (
          <SpotlightCard
            key={item.id}
            spotlightColor="#FF5A4A"
            intensity={0.14}
            borderGlow={0.4}
            onClick={() => {
              onNavigate(item.action);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate(item.action);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="group flex cursor-pointer flex-col items-center rounded-2xl border border-white/10 !bg-[#131317] !px-5 !py-7 text-center transition-colors duration-200 hover:border-white/20"
          >
            <div className="grid size-14 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-vermilion transition-transform duration-300 group-hover:-translate-y-1">
              <Icon icon={item.icon} className="size-7" aria-hidden="true" />
            </div>

            <div className="mt-4 flex flex-wrap items-baseline justify-center gap-1.5">
              <h3 className="text-base font-semibold tracking-tight text-paper">{item.title}</h3>
              <span className="font-mono text-[11px] text-slate">{item.badge}</span>
            </div>

            <p className="mt-2 text-xs leading-5 text-mist/80">{item.caption}</p>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}
