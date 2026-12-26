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
        alt="PDFJutsu built-in Before and After pixel diff showing 0.00% outside edited lines changed"
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
        className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/55 via-transparent to-transparent" />

      <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0D]/92 px-3.5 py-1.5 font-mono text-xs font-semibold text-jade shadow-lg ring-1 ring-jade/35 backdrop-blur-md">
        <Icon icon={checkCircle2Icon} className="size-3.5" aria-hidden="true" />
        0.00% outside ROI drift
      </span>
    </div>
  );
}

/** Visual 3: Real Urdu & Arabic RTL HarfBuzz Capture */
function UrduRtlCaptureDemo({ tick }: { tick: number }) {
  const badges = [
    "HarfBuzz 15.0 WASM · Contextual Joining",
    "Unicode BiDi UAX #9 · Mixed LTR Digits",
    "Offline Noto Naskh & Nastaliq Bundled",
  ] as const;
  const cur = badges[tick % badges.length]!;

  return (
    <div className="relative size-full overflow-hidden bg-[#15161B]">
      <img
        src="/media/studio-rtl.webp"
        alt="PDFJutsu Studio editing Urdu and Arabic right-to-left PDF text cleanly"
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
    title: "5-tier font resolution with zero silent swaps",
    text: "Other editors quietly replace missing subset characters with generic Arial. PDFJutsu inspects the embedded OpenType cmap first and always tells you the exact font used.",
    bullets: [
      "Tier 1 edits in place whenever embedded glyphs cover your text",
      "Tier 2 matches installed fonts locally via the browser Local Font Access API",
      "Tier 4 bundles metric-compatible Liberation & Noto fonts so widths never shift",
    ],
    actionLabel: "Cycle font resolution tiers",
  },
  {
    category: "Pixel-Safe Proof",
    title: "Built-in Before / After visual diff",
    text: "Never guess whether saving broke a footer or nudged a table border. Drag across the rendered page to verify 0.00% unintended pixel drift before sending your file.",
    bullets: [
      "Targets only the specific PDFium text object you clicked",
      "Preserves multi-column memos, vector graphics, and tables untouched",
      "Measures exact outside-ROI pixel drift percentage locally",
    ],
    actionLabel: "Run visual diff scan",
  },
  {
    category: "First-Class RTL",
    title: "Urdu & Arabic that stay connected",
    text: "Powered locally by HarfBuzz 15 WASM and Unicode BiDi UAX #9. Cursive Nastaliq and Naskh letters stay joined while inline English words and digits remain left-to-right.",
    bullets: [
      "Contextual initial, medial, final, and isolated shaping + Lam-Alef ligatures",
      "Full Urdu extended letters (ٹ پ چ ڈ ڑ ک گ ں ہ ھ ی ے) supported offline",
      "Bundled SIL OFL Noto Naskh Arabic & Noto Nastaliq Urdu fonts",
    ],
    actionLabel: "Cycle RTL engine callouts",
  },
  {
    category: "Document Control",
    title: "Inspect fonts, upload .ttf/.otf, organize pages",
    text: "See every embedded or subsetted font inside your document, drop your own custom brand typeface in one click, or rotate, reorder, extract, and merge pages offline.",
    bullets: [
      "Tier 5 custom .ttf and .otf font loading directly in the inspector",
      "Rotate, delete, reorder, extract, and merge PDFs locally",
      "Crash-safe local draft autosave via IndexedDB / OPFS",
    ],
    actionLabel: "Inspect studio sidebar",
  },
  {
    category: "Edge-Case Honesty",
    title: "Signed & scanned PDFs handled safely",
    text: "Real-world contracts and receipts have edge cases. PDFJutsu detects digital signatures and scanned raster pages upfront instead of corrupting your files.",
    bullets: [
      "Detects cryptographic /Sig ByteRange seals and defaults to -edited.pdf copies",
      "Flags image-only scanned pages and offers clean vector overlay text",
      "Non-overwriting local exports keep your original PDF untouched on disk",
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
