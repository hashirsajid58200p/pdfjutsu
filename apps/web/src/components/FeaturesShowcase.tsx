import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Icon } from "@iconify/react/offline";
import checkIcon from "@iconify-icons/lucide/check";
import checkCircle2Icon from "@iconify-icons/lucide/check-circle-2";
import fileSignatureIcon from "@iconify-icons/lucide/file-signature";
import scanTextIcon from "@iconify-icons/lucide/scan-text";
import shieldCheckIcon from "@iconify-icons/lucide/shield-check";
import { wrap } from "@/components/SiteChrome";

function FeatureRow({
  category,
  title,
  text,
  bullets,
  actionLabel,
  visual,
  onInteract,
}: {
  category: string;
  title: string;
  text: string;
  bullets: readonly string[];
  actionLabel: string;
  visual: ReactNode;
  onInteract: () => void;
}) {
  return (
    <article className="grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,25rem)_1fr] lg:gap-14">
      <div className="flex flex-col items-start text-left">
        <span className="text-xs font-semibold tracking-wide text-vermilion">{category}</span>
        <h3 className="mt-2.5 text-2xl font-semibold tracking-tight text-paper sm:text-3xl">
          {title}
        </h3>
        <p className="mt-3 text-base leading-7 text-mist/85">{text}</p>

        <ul className="mt-5 space-y-2.5">
          {bullets.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-mist/80">
              <Icon icon={checkIcon} className="mt-1 size-4 shrink-0 text-vermilion" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={onInteract}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onInteract();
          }
        }}
        aria-label={`${title} — ${actionLabel}`}
        className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-2xl border border-white/12 bg-[#0B0C0F] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)] transition-colors hover:border-white/22 select-none"
      >
        {visual}
      </div>
    </article>
  );
}

/** Visual 1: Real Studio In-Place Editing + Live Tier Cycling Callout */
function HonestFontCaptureDemo({ tick }: { tick: number }) {
  const pills = [
    { label: "Tier 1 · Embedded Original ✓", cls: "bg-[#0A0A0D]/92 text-jade ring-jade/35" },
    { label: "Tier 2 · Local Browser Font Match ✓", cls: "bg-[#0A0A0D]/92 text-jade ring-jade/35" },
    { label: "Tier 4 · Metric-Safe Liberation Sans Bold", cls: "bg-[#0A0A0D]/92 text-amber ring-amber/40" },
  ] as const;
  const cur = pills[tick % pills.length]!;

  return (
    <div className="relative size-full overflow-hidden bg-[#15161B]">
      <img
        src="/media/studio-edit.webp"
        alt="PDFJutsu Studio editing an invoice total in place with honest font badge"
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
        className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/70 via-transparent to-transparent" />

      <motion.div
        key={cur.label}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 font-mono text-xs font-semibold shadow-xl ring-1 backdrop-blur-md ${cur.cls}`}
      >
        {cur.label}
      </motion.div>
    </div>
  );
}

/** Visual 2: Real Before / After Pixel-Diff Capture */
function PixelDiffCaptureDemo() {
  return (
    <div className="relative size-full overflow-hidden bg-[#15161B]">
      <img
        src="/media/studio-diff.webp"
        alt="PDFJutsu built-in Before and After visual diff comparing rendered pages before saving"
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
        className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/55 via-transparent to-transparent" />

      <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0D]/92 px-3.5 py-1.5 font-mono text-xs font-semibold text-jade shadow-lg ring-1 ring-jade/35 backdrop-blur-md">
        <Icon icon={checkCircle2Icon} className="size-3.5" aria-hidden="true" />
        Post-edit render check + rollback
      </span>
    </div>
  );
}

/** Visual 3: Multilingual Roadmap & Safe Refusal Guard */
function UrduRtlCaptureDemo({ tick }: { tick: number }) {
  const badges = [
    "Pre-Edit HarfBuzz Glyph Check · Zero Tofu Boxes",
    "Urdu & Arabic · In Progress (Phases 2–3)",
    "Unsupported Scripts Refused Safely · File Intact",
  ] as const;
  const cur = badges[tick % badges.length]!;

  return (
    <div className="relative size-full overflow-hidden bg-[#15161B]">
      <img
        src="/media/studio-rtl.webp"
        alt="PDFJutsu Studio inspecting a multilingual PDF with safe refusal guards active"
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
        className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/65 via-transparent to-transparent" />
      <motion.div
        key={cur}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="absolute bottom-4 left-4 rounded-full bg-[#0A0A0D]/90 px-4 py-1.5 font-mono text-xs font-semibold text-paper ring-1 ring-white/15 backdrop-blur-md"
      >
        {cur}
      </motion.div>
    </div>
  );
}

/** Visual 4: Real Font Inspector & Page Organizer Studio Capture */
function InspectorCaptureDemo() {
  return (
    <div className="relative size-full overflow-hidden bg-[#15161B]">
      <img
        src="/media/studio-inspector.webp"
        alt="PDFJutsu Document Font Inspector and Page Organizer sidebar"
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
        className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/60 via-transparent to-transparent" />
      <span className="absolute bottom-4 right-4 rounded-full bg-[#0A0A0D]/90 px-3.5 py-1.5 font-mono text-xs font-semibold text-vermilion ring-1 ring-vermilion/35 backdrop-blur-md">
        Drop local .ttf / .otf · Reorder · Merge
      </span>
    </div>
  );
}

/** Visual 5: Interactive Edge-Case Honesty Stage (Signed /Sig + Scanned Overlay) */
function EdgeCaseGuardDemo({ tick }: { tick: number }) {
  const showSigned = tick % 2 === 0;

  return (
    <div className="relative flex size-full flex-col justify-between bg-[#0E1015] p-5 sm:p-6">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-slate">Real-world edge cases</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-paper">
          <Icon icon={shieldCheckIcon} className="size-3.5 text-vermilion" aria-hidden="true" />
          {showSigned ? "Cryptographic /Sig Guard" : "Scanned Image-Only Guard"}
        </span>
      </div>

      <motion.div
        key={showSigned ? "signed" : "scanned"}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="my-auto rounded-2xl border border-white/12 bg-[#14161D] p-5 text-left shadow-2xl"
      >
        {showSigned ? (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber/15 text-amber">
                <Icon icon={fileSignatureIcon} className="size-5" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-paper">
                  Digitally signed PDF detected
                </div>
                <div className="font-mono text-[11px] text-slate">
                  /Sig ByteRange [0 18412 24600 942] · PKCS#7
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-mist/85">
              Editing the original file directly would break its digital seal. PDFJutsu proposes a non-overwriting copy automatically:
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-slate line-through">
                agreement.pdf
              </span>
              <span className="text-vermilion">→</span>
              <span className="rounded-lg border border-jade/35 bg-jade/12 px-3 py-1.5 font-semibold text-jade">
                agreement-edited.pdf
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-vermilion/15 text-vermilion">
                <Icon icon={scanTextIcon} className="size-5" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-paper">
                  Scanned image-only page detected
                </div>
                <div className="font-mono text-[11px] text-slate">
                  0 text objects · 1 full-bleed raster scan (300 DPI)
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-mist/85">
              Instead of faking broken OCR or mangling the scan, PDFJutsu flags the page honestly and unlocks clean vector overlay text placement.
            </p>
            <div className="mt-3.5 inline-flex items-center gap-2 rounded-lg border border-vermilion/35 bg-vermilion/12 px-3 py-1.5 font-mono text-xs font-semibold text-vermilion">
              + Place crisp overlay text on scan
            </div>
          </>
        )}
      </motion.div>

      <div className="flex items-center justify-between text-[11px] text-slate">
        <span>Click card to toggle Signed / Scanned preview</span>
        <span className="font-mono text-mist">Automatic detection</span>
      </div>
    </div>
  );
}

const FEATURE_ITEMS = [
  {
    category: "Honest Typography",
    title: "5-tier font resolution, never silent",
    text: "Checks embedded glyphs first and shows the exact font status next to every edit.",
    bullets: [
      "Tier 1 uses the embedded font directly when all glyphs exist",
      "Tier 2 checks installed fonts via the browser Local Font Access API",
      "Tier 4 discloses bundled Liberation fallbacks and blocks missing glyphs",
    ],
    actionLabel: "Cycle font resolution tiers",
  },
  {
    category: "Safety Rollback",
    title: "Built-in Before / After visual verification",
    text: "Renders the edited area after applying and automatically rolls back if text overlaps or overflows.",
    bullets: [
      "Checks that old text is gone and no missing-glyph boxes appear",
      "Rolls back automatically on column collision or margin overflow",
      "Lets you inspect Before / After visually before exporting",
    ],
    actionLabel: "Run visual diff scan",
  },
  {
    category: "Multilingual Roadmap",
    title: "Honest script limits — never corrupt a file",
    text: "Latin editing comes first; Urdu, Arabic, Hindi, and Chinese are disabled until tests prove them.",
    bullets: [
      "Pre-edit HarfBuzz shaping rejects missing glyphs before writing",
      "Fragmented multi-object lines are refused until Phase 2 line grouping lands",
      "Urdu (Naskh/Nastaliq), Arabic, Hindi & Chinese ship only after pixel tests pass",
    ],
    actionLabel: "Cycle safety guard callouts",
  },
  {
    category: "Document Control",
    title: "Inspect fonts, drop .ttf/.otf, organize pages",
    text: "See every embedded subset, drop custom brand fonts, or rotate and merge pages.",
    bullets: [
      "One-click local .ttf and .otf font uploads",
      "Rotate, reorder, delete, extract, and merge pages",
      "Crash-safe local autosave in IndexedDB / OPFS",
    ],
    actionLabel: "Inspect studio sidebar",
  },
  {
    category: "Edge-Case Honesty",
    title: "Signed & scanned PDFs handled safely",
    text: "Flags cryptographic signatures and raster scans upfront instead of breaking files.",
    bullets: [
      "Detects /Sig ByteRange seals and saves to -edited.pdf copies",
      "Unlocks clean vector overlay text on scanned pages",
      "Non-overwriting local exports protect your original PDF",
    ],
    actionLabel: "Toggle signed and scanned guard previews",
  },
] as const;

export default function FeaturesShowcase() {
  const [autoTick, setAutoTick] = useState(0);
  const [cardOffsets, setCardOffsets] = useState([0, 0, 0, 0, 0]);

  useEffect(() => {
    const id = window.setInterval(() => setAutoTick((t) => t + 1), 2800);
    return () => window.clearInterval(id);
  }, []);

  const bump = (idx: number) => {
    setCardOffsets((prev) => prev.map((v, i) => (i === idx ? v + 1 : v)));
  };

  const visuals: readonly ReactNode[] = [
    <HonestFontCaptureDemo key="v0" tick={autoTick + cardOffsets[0]} />,
    <PixelDiffCaptureDemo key="v1" />,
    <UrduRtlCaptureDemo key="v2" tick={autoTick + cardOffsets[2]} />,
    <InspectorCaptureDemo key="v3" />,
    <EdgeCaseGuardDemo key="v4" tick={autoTick + cardOffsets[4]} />,
  ];

  return (
    <section id="features" className={`${wrap} py-28 sm:py-40`}>
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-vermilion">Built for real PDFs</p>
        <h2 className="mt-3 text-4xl font-semibold leading-[1.06] tracking-tight sm:text-6xl">
          Every detail engineered to keep{" "}
          <span className="text-mist/55">your layout intact.</span>
        </h2>
      </div>

      <div className="mt-12 divide-y divide-white/10">
        {FEATURE_ITEMS.map((item, idx) => (
          <FeatureRow
            key={item.category}
            category={item.category}
            title={item.title}
            text={item.text}
            bullets={item.bullets}
            actionLabel={item.actionLabel}
            onInteract={() => bump(idx)}
            visual={visuals[idx]}
          />
        ))}
      </div>
    </section>
  );
}
