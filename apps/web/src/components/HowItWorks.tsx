import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@iconify/react/offline";
import checkIcon from "@iconify-icons/lucide/check";
import checkCircle2Icon from "@iconify-icons/lucide/check-circle-2";
import fileTextIcon from "@iconify-icons/lucide/file-text";
import folderOpenIcon from "@iconify-icons/lucide/folder-open";
import lockIcon from "@iconify-icons/lucide/lock";
import shieldCheckIcon from "@iconify-icons/lucide/shield-check";
import slidersHorizontalIcon from "@iconify-icons/lucide/sliders-horizontal";
import typeIcon from "@iconify-icons/lucide/type";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { wrap } from "@/components/SiteChrome";

interface StepDef {
  id: "open" | "edit" | "verify";
  label: string;
  title: string;
  text: string;
}

const STEPS: readonly StepDef[] = [
  {
    id: "open",
    label: "1. Open locally",
    title: "Drop any PDF straight on your device.",
    text: "Runs PDFium and HarfBuzz WebAssembly inside your browser tab, extension, or native desktop app. Zero uploads, zero signups.",
  },
  {
    id: "edit",
    label: "2. Edit in the same font",
    title: "Click any line and type with honest font matching.",
    text: "Checks the embedded PDF cmap first, then your local OS fonts, metric-compatible free fonts, or your own .ttf/.otf — never silently swapping.",
  },
  {
    id: "verify",
    label: "3. Verify & save",
    title: "Prove 0.00% outside drift before saving.",
    text: "Swipe the built-in Before / After pixel diff, protect cryptographic signatures automatically, and export a clean PDF without watermarks.",
  },
];

/** Step 1 Visual: Tactile Keynote Open-Locally Animation */
function OpenLocallyScene() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setPhase((p) => (p + 1) % 3), 2100);
    return () => window.clearInterval(id);
  }, []);

  const isLoaded = phase === 2;

  return (
    <div
      className="relative flex size-full flex-col items-center justify-center overflow-hidden bg-[#0A0B0E] p-6 select-none"
      style={{
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), radial-gradient(65% 60% at 50% 45%, rgba(255,90,74,0.08), transparent 72%)",
        backgroundSize: "22px 22px, 100% 100%",
      }}
    >
      <AnimatePresence mode="wait">
        {!isLoaded ? (
          <motion.div
            key="open-launcher"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.28 }}
            className="flex flex-col items-center"
          >
            <div className="relative">
              {phase === 1 && (
                <motion.span
                  initial={{ scale: 0.85, opacity: 0.7 }}
                  animate={{ scale: 1.4, opacity: 0 }}
                  transition={{ duration: 0.75, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-vermilion"
                />
              )}
              <motion.div
                animate={{ scale: phase === 1 ? 0.97 : 1 }}
                className="inline-flex items-center gap-4 rounded-2xl border border-white/80 bg-[#FAFAF7] px-6 py-4 text-[#0A0A0D] shadow-[0_22px_60px_-14px_rgba(0,0,0,0.85)] sm:px-7"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-[#0A0A0D] text-vermilion">
                  <Icon icon={folderOpenIcon} className="size-5" aria-hidden="true" />
                </span>
                <div className="text-left">
                  <div className="text-base font-bold tracking-tight sm:text-lg">Open local PDF</div>
                  <div className="text-xs text-black/55">Stays on your computer · 0 network calls</div>
                </div>
                <kbd className="ml-1 hidden rounded-lg border border-black/12 bg-black/[0.05] px-2.5 py-1 font-mono text-xs font-semibold text-black/65 sm:inline-block">
                  ⌘ O
                </kbd>
              </motion.div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#131419]/90 p-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion px-3.5 py-1.5 font-semibold text-ink">
                <Icon icon={lockIcon} className="size-3.5" aria-hidden="true" />
                Zero Cloud Uploads
              </span>
              <span className="rounded-xl px-3 py-1.5 font-mono text-mist/80">
                PDFium + HarfBuzz WASM
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="open-loaded"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ duration: 0.28 }}
            className="w-full max-w-md rounded-2xl border border-white/12 bg-[#131419] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Icon icon={fileTextIcon} className="size-4 text-vermilion" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold text-paper">invoice-subset.pdf</span>
              </div>
              <span className="rounded-full bg-jade/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-jade">
                Parsed in 18ms
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-left font-mono text-[11px]">
              <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
                <div className="text-slate">Embedded Fonts</div>
                <div className="mt-1 text-paper">2 subsets indexed</div>
              </div>
              <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
                <div className="text-slate">Outbound Traffic</div>
                <div className="mt-1 text-jade">0 bytes sent</div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Step 2 Visual: Honest 5-Tier Font Resolution Waterfall */
function EditSameFontScene() {
  const [tierIdx, setTierIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTierIdx((i) => (i + 1) % 4), 2000);
    return () => window.clearInterval(id);
  }, []);

  const tiers = [
    {
      badge: "Tier 1 · Embedded Original",
      font: "LiberationSans-Bold · 12.0pt",
      sample: "$2,480.00",
      tone: "jade",
      note: "All glyphs exist inside the embedded PDF cmap.",
    },
    {
      badge: "Tier 2 · Local OS System Font",
      font: "Helvetica Neue Bold (fontdb)",
      sample: "Q4 Operations Review",
      tone: "jade",
      note: "Matched exact font already installed on your OS.",
    },
    {
      badge: "Tier 4 · Metric-Matched Free Font",
      font: "Liberation Sans Bold (0% width shift)",
      sample: "$2,850.00",
      tone: "amber",
      note: "Subset missed '5' — transparent metric-safe match.",
    },
    {
      badge: "Tier 5 · User .ttf / .otf Font",
      font: "BrandDisplay-SemiBold.otf",
      sample: "ACME PRECISION",
      tone: "vermilion",
      note: "Dropped directly into the Font Inspector offline.",
    },
  ] as const;

  const active = tiers[tierIdx]!;

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#0B0C10] p-5 sm:p-7 select-none">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono text-mist">
          <Icon icon={typeIcon} className="size-3.5 text-vermilion" aria-hidden="true" />
          Honest Font Resolver
        </span>
        <span className="font-mono text-[11px] text-slate">Zero silent swaps</span>
      </div>

      <motion.div
        key={active.badge}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="my-auto rounded-2xl border border-white/12 bg-[#14151B] p-5 text-left shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold ${
              active.tone === "jade"
                ? "bg-jade/14 text-jade ring-1 ring-jade/30"
                : active.tone === "amber"
                  ? "bg-amber/14 text-amber ring-1 ring-amber/30"
                  : "bg-vermilion/14 text-vermilion ring-1 ring-vermilion/35"
            }`}
          >
            <Icon icon={checkCircle2Icon} className="size-3.5" aria-hidden="true" />
            {active.badge}
          </span>
          <span className="font-mono text-xs text-slate">{active.font}</span>
        </div>

        <div className="mt-4 rounded-xl border border-vermilion/40 bg-[#FCFBF7] px-4 py-3 text-xl font-bold tracking-tight text-[#141416] sm:text-2xl">
          <span>{active.sample}</span>
          <span className="ml-0.5 inline-block h-6 w-[2px] animate-pulse bg-[#C83223] align-middle" />
        </div>

        <p className="mt-3 text-xs text-mist/85">{active.note}</p>
      </motion.div>

      <div className="grid grid-cols-4 gap-1.5">
        {["T1", "T2", "T4", "T5"].map((lbl, idx) => (
          <div
            key={lbl}
            className={`rounded-lg py-1.5 text-center font-mono text-[11px] font-semibold transition-colors ${
              idx === tierIdx
                ? "bg-vermilion text-ink"
                : "border border-white/10 bg-white/[0.03] text-slate"
            }`}
          >
            {lbl}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Step 3 Visual: Real Before/After Pixel Diff + Safe Save Sweep */
function VerifyAndSaveScene() {
  const [scanX, setScanX] = useState(25);

  useEffect(() => {
    const positions = [28, 66, 48];
    let idx = 0;
    const id = window.setInterval(() => {
      idx = (idx + 1) % positions.length;
      setScanX(positions[idx]!);
    }, 2000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#0B0C10] p-4 sm:p-5 select-none">
      <div className="relative flex-1 overflow-hidden rounded-xl border border-white/12 bg-white">
        <img
          src="/media/studio-diff.webp"
          alt="PDFJutsu Before and After split diff verifying 0.00% outside pixel drift"
          width={1280}
          height={800}
          loading="lazy"
          decoding="async"
          className="size-full object-cover object-center"
        />

        <motion.div
          animate={{ left: `${scanX}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-[2px] bg-vermilion shadow-[0_0_16px_rgba(255,90,74,0.85)]"
        >
          <span className="absolute left-1/2 top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-vermilion text-ink shadow-lg">
            <Icon icon={slidersHorizontalIcon} className="size-4" />
          </span>
        </motion.div>

        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0D]/90 px-3 py-1 font-mono text-[11px] font-semibold text-jade ring-1 ring-jade/35 backdrop-blur-md">
          <Icon icon={checkIcon} className="size-3.5" aria-hidden="true" />
          0.00% outside drift
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-paper">
          <Icon icon={shieldCheckIcon} className="size-4 text-vermilion" aria-hidden="true" />
          Atomic crash-safe write · Signed copy guard
        </span>
        <span className="font-mono text-[11px] text-jade">Verified locally</span>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const [stepProgress, setStepProgress] = useState(0.2);

  useEffect(() => {
    let rafId = 0;

    const updateFromScroll = () => {
      rafId = 0;
      const el = trackRef.current;
      if (!el || window.innerWidth < 1024) return;

      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 40) return;

      const raw = -rect.top / scrollable;
      const clamped = Math.max(0, Math.min(0.9999, raw));
      const scaled = clamped * STEPS.length;
      const idx = Math.min(STEPS.length - 1, Math.floor(scaled));
      const localProg = scaled - idx;

      setActive((prev) => (prev === idx ? prev : idx));
      setStepProgress(localProg);
    };

    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateFromScroll);
      }
    };

    updateFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const handleSelectStep = useCallback((index: number) => {
    setActive(index);
    setStepProgress(0.35);
    const el = trackRef.current;
    if (!el || window.innerWidth < 1024) return;
    const scrollable = el.offsetHeight - window.innerHeight;
    if (scrollable <= 40) return;
    const sectionTop = window.scrollY + el.getBoundingClientRect().top;
    const targetScroll = sectionTop + ((index + 0.18) / STEPS.length) * scrollable;
    window.scrollTo({ top: targetScroll, behavior: "smooth" });
  }, []);

  const current = STEPS[active]!;

  return (
    <section id="how" ref={trackRef} className="relative py-24 sm:py-32 lg:my-12 lg:h-[185vh] lg:py-0">
      <div
        className={`${wrap} lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:pb-4 lg:pt-16`}
      >
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-medium text-vermilion sm:text-sm">How it works</p>
          <h2 className="mt-1.5 text-3xl font-semibold leading-[1.08] tracking-tight sm:text-4xl lg:text-[2.6rem]">
            Fix the typo in seconds.{" "}
            <span className="text-mist/55">Not the entire document.</span>
          </h2>
        </div>

        <Tabs
          value={current.id}
          onValueChange={(val) => {
            const idx = STEPS.findIndex((s) => s.id === val);
            if (idx >= 0) handleSelectStep(idx);
          }}
          className="mx-auto mt-6 flex w-full max-w-5xl flex-col gap-5"
        >
          {/* Full-Width SpotlightCard Visual Stage */}
          <SpotlightCard
            spotlightColor="#FF5A4A"
            intensity={0.22}
            borderGlow={0.42}
            spotlightSize={360}
            className="relative aspect-[16/10] w-full !rounded-2xl !p-0 bg-[#0B0C10] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.88)] sm:!rounded-3xl md:aspect-auto md:h-[clamp(18.5rem,46vh,24.5rem)]"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="size-full"
              >
                {current.id === "open" && <OpenLocallyScene />}
                {current.id === "edit" && <EditSameFontScene />}
                {current.id === "verify" && <VerifyAndSaveScene />}
              </motion.div>
            </AnimatePresence>
          </SpotlightCard>

          {/* Editorial 3-Column Horizontal Step Strip with Animate UI TabsHighlight */}
          <TabsHighlight
            mode="parent"
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="rounded-xl bg-white/[0.04]"
          >
            <TabsList
              aria-label="How PDFJutsu works"
              className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-7"
            >
              {STEPS.map((step, i) => {
                const isActive = i === active;
                const isPast = i < active;
                const fillPct = isPast
                  ? 100
                  : isActive
                    ? Math.max(12, Math.min(100, Math.round(stepProgress * 100)))
                    : 0;

                return (
                  <TabsHighlightItem key={step.id} value={step.id} className="min-w-0">
                    <TabsTrigger
                      value={step.id}
                      className="group relative flex h-full w-full cursor-pointer flex-col items-start rounded-xl px-3 pb-2 pt-3.5 text-left outline-none transition-colors"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] overflow-hidden rounded-full bg-white/12"
                      >
                        <span
                          className={`block h-full rounded-full transition-[width,background-color] duration-150 ease-out ${
                            isActive ? "bg-vermilion" : isPast ? "bg-vermilion/45" : "bg-transparent"
                          }`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </span>

                      <div className="flex items-baseline gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums transition-colors ${
                            isActive
                              ? "text-vermilion"
                              : isPast
                                ? "text-vermilion/60"
                                : "text-slate group-hover:text-mist"
                          }`}
                        >
                          0{i + 1}
                        </span>
                        <h3
                          className={`text-base font-semibold tracking-tight transition-colors ${
                            isActive ? "text-paper" : "text-paper/55 group-hover:text-paper/85"
                          }`}
                        >
                          {step.title}
                        </h3>
                      </div>

                      <p
                        className={`mt-1.5 text-[13px] leading-[1.48] transition-colors ${
                          isActive ? "text-mist/90" : "text-slate/85 group-hover:text-mist/75"
                        }`}
                      >
                        {step.text}
                      </p>
                    </TabsTrigger>
                  </TabsHighlightItem>
                );
              })}
            </TabsList>
          </TabsHighlight>
        </Tabs>
      </div>
    </section>
  );
}
