import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@iconify/react/offline";
import alertTriangleIcon from "@iconify-icons/lucide/alert-triangle";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import checkIcon from "@iconify-icons/lucide/check";
import checkCircle2Icon from "@iconify-icons/lucide/check-circle-2";
import columns2Icon from "@iconify-icons/lucide/columns-2";
import fileSignatureIcon from "@iconify-icons/lucide/file-signature";
import fileTextIcon from "@iconify-icons/lucide/file-text";
import languagesIcon from "@iconify-icons/lucide/languages";
import lockIcon from "@iconify-icons/lucide/lock";
import pauseIcon from "@iconify-icons/lucide/pause";
import playIcon from "@iconify-icons/lucide/play";
import rotateCcwIcon from "@iconify-icons/lucide/rotate-ccw";
import shieldCheckIcon from "@iconify-icons/lucide/shield-check";
import slidersHorizontalIcon from "@iconify-icons/lucide/sliders-horizontal";
import typeIcon from "@iconify-icons/lucide/type";
import uploadIcon from "@iconify-icons/lucide/upload";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";

type DocTabId = "invoice" | "memo" | "rtl" | "signed";
type StageMode = "edit" | "diff" | "legacy";

interface InvoiceFields {
  client: string;
  number: string;
  total: string;
}

interface MemoFields {
  banner: string;
  heading: string;
  westCount: string;
}

interface RtlFields {
  heading: string;
  amount: string;
}

// Characters embedded in the original invoice subset font (deliberately missing '5', '7', '9')
const INVOICE_EMBEDDED_SUBSET = new Set(Array.from("0123468$,.INVOEABCTRHDGWLnpodfiyusagm- "));

function analyzeInvoiceFontTier(text: string): {
  tier: 1 | 4;
  missing: string[];
  badgeText: string;
  detail: string;
} {
  const missing: string[] = [];
  for (const ch of Array.from(text)) {
    if (!INVOICE_EMBEDDED_SUBSET.has(ch) && !missing.includes(ch)) {
      missing.push(ch);
    }
  }
  if (missing.length === 0) {
    return {
      tier: 1,
      missing: [],
      badgeText: "Tier 1 · Embedded Original",
      detail: "LiberationSans-Bold (12pt) — all glyphs exist inside this PDF subset.",
    };
  }
  return {
    tier: 4,
    missing,
    badgeText: "Tier 4 · Metric-Matched Free Font",
    detail: `Embedded subset missed "${missing.join(", ")}". Matched with same-width Liberation Sans Bold — zero shift.`,
  };
}

const DOC_META: Record<
  DocTabId,
  { label: string; shortLabel: string; fileName: string; icon: typeof fileTextIcon }
> = {
  invoice: {
    label: "Invoice · Subset Font",
    shortLabel: "Invoice",
    fileName: "invoice-subset.pdf",
    icon: fileTextIcon,
  },
  memo: {
    label: "2-Column Memo",
    shortLabel: "Memo",
    fileName: "word-business.pdf",
    icon: columns2Icon,
  },
  rtl: {
    label: "Urdu & Arabic RTL",
    shortLabel: "Urdu RTL",
    fileName: "urdu-rtl.pdf",
    icon: languagesIcon,
  },
  signed: {
    label: "Signed Contract",
    shortLabel: "Signed",
    fileName: "signed-agreement.pdf",
    icon: fileSignatureIcon,
  },
};

const INITIAL_INVOICE: InvoiceFields = {
  client: "Northwind Trading Co.",
  number: "INV-2026-0418",
  total: "$2,400.00",
};

const INITIAL_MEMO: MemoFields = {
  banner: "ACME PRECISION SYSTEMS",
  heading: "Quarterly Infrastructure & Licensing Review",
  westCount: "Workstations migrated: 412",
};

const INITIAL_RTL: RtlFields = {
  heading: "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی",
  amount: "$1,250.00 | 25 Dec 2026",
};

// Choreographed interactive auto-tour timeline (runs gently, pauses on any user interaction)
const TOUR_STEPS = [
  {
    doc: "invoice" as DocTabId,
    mode: "edit" as StageMode,
    activeField: "total",
    invoiceTotal: "$2,400.00",
    caption: "1. Click any text directly on the PDF — PDFJutsu inspects the embedded font subset.",
  },
  {
    doc: "invoice" as DocTabId,
    mode: "edit" as StageMode,
    activeField: "total",
    invoiceTotal: "$2,850.00",
    caption: "2. Typing '5' misses the embedded subset — PDFJutsu shows an honest Tier 4 match, never a silent swap.",
  },
  {
    doc: "invoice" as DocTabId,
    mode: "diff" as StageMode,
    activeField: null,
    invoiceTotal: "$2,850.00",
    caption: "3. Before / After diff verifies 0.00% pixel drift everywhere outside your edited line.",
  },
  {
    doc: "rtl" as DocTabId,
    mode: "edit" as StageMode,
    activeField: "heading",
    invoiceTotal: "$2,850.00",
    caption: "4. HarfBuzz WASM keeps Urdu & Arabic letters connected while inline digits stay left-to-right.",
  },
  {
    doc: "signed" as DocTabId,
    mode: "edit" as StageMode,
    activeField: null,
    invoiceTotal: "$2,850.00",
    caption: "5. Cryptographic /Sig signatures are detected upfront and protected with safe copy saving.",
  },
] as const;

export default function InteractivePdfShowcase({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [doc, setDoc] = useState<DocTabId>("invoice");
  const [mode, setMode] = useState<StageMode>("edit");
  const [invoice, setInvoice] = useState<InvoiceFields>(INITIAL_INVOICE);
  const [memo, setMemo] = useState<MemoFields>(INITIAL_MEMO);
  const [rtl, setRtl] = useState<RtlFields>(INITIAL_RTL);
  const [activeField, setActiveField] = useState<string | null>("total");
  const [splitPct, setSplitPct] = useState(52);
  const [saveAsCopy, setSaveAsCopy] = useState(true);
  const [tourRunning, setTourRunning] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const userInteractedRef = useRef(false);

  // Start subtle tour on desktop unless reduced-motion is preferred
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      setTourRunning(true);
    }
  }, []);

  useEffect(() => {
    if (!tourRunning) return;
    const apply = (idx: number) => {
      const step = TOUR_STEPS[idx]!;
      setDoc(step.doc);
      setMode(step.mode);
      setActiveField(step.activeField);
      setInvoice((prev) => ({ ...prev, total: step.invoiceTotal }));
    };

    apply(tourStep);
    const id = window.setInterval(() => {
      setTourStep((prev) => {
        const next = (prev + 1) % TOUR_STEPS.length;
        apply(next);
        return next;
      });
    }, 3600);
    return () => window.clearInterval(id);
  }, [tourRunning]);

  const stopTourOnInteract = () => {
    userInteractedRef.current = true;
    if (tourRunning) setTourRunning(false);
  };

  const resetDemo = () => {
    setTourRunning(false);
    setDoc("invoice");
    setMode("edit");
    setInvoice(INITIAL_INVOICE);
    setMemo(INITIAL_MEMO);
    setRtl(INITIAL_RTL);
    setActiveField("total");
    setSplitPct(52);
  };

  const fontAnalysis = useMemo(() => analyzeInvoiceFontTier(invoice.total), [invoice.total]);

  const activeCaption = tourRunning
    ? TOUR_STEPS[tourStep]?.caption
    : mode === "legacy"
      ? "Compare mode: Legacy editors silently substitute Arial/Times and push columns out of alignment."
      : mode === "diff"
        ? "Drag the vermilion divider — 0.00% of pixels outside your edited line changed."
        : doc === "invoice"
          ? "Click any highlighted text on the invoice and type — try typing a '5' or '9' to test subset detection."
          : doc === "memo"
            ? "Edit the header or left column live — the right column and rules stay pixel-locked."
            : doc === "rtl"
              ? "Type Urdu or Arabic mixed with numbers — letters stay contextually joined via HarfBuzz."
              : "PDFJutsu reads /Sig ByteRange dictionaries automatically so signed originals are never corrupted.";

  return (
    <div id="studio" data-testid="hero-real-showcase" className="mx-auto w-full max-w-6xl text-left">
      {/* Top Studio Bar: Animate UI Spring Tabs + Tour Controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={doc}
          onValueChange={(v) => {
            stopTourOnInteract();
            setDoc(v as DocTabId);
            setMode("edit");
            setActiveField(v === "invoice" ? "total" : v === "memo" ? "banner" : v === "rtl" ? "heading" : null);
          }}
          className="w-full sm:w-auto"
        >
          <TabsHighlight mode="parent" className="rounded-xl bg-white/[0.11] ring-1 ring-white/15 sm:rounded-full">
            <TabsList
              aria-label="Interactive sample documents"
              className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#121317] p-1 sm:inline-flex sm:w-auto sm:items-center sm:gap-0.5 sm:rounded-full"
            >
              {(Object.keys(DOC_META) as DocTabId[]).map((id) => {
                const m = DOC_META[id];
                const isActive = doc === id;
                return (
                  <TabsHighlightItem key={id} value={id}>
                    <TabsTrigger
                      value={id}
                      className={`relative z-10 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors sm:w-auto sm:rounded-full sm:text-[13px] ${
                        isActive
                          ? "bg-white/[0.1] text-paper ring-1 ring-white/15 sm:bg-transparent sm:ring-0"
                          : "text-mist/75 hover:text-paper"
                      }`}
                    >
                      <Icon
                        icon={m.icon}
                        className={`size-3.5 shrink-0 ${isActive ? "text-vermilion" : "text-slate"}`}
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline">{m.label}</span>
                      <span className="sm:hidden">{m.shortLabel}</span>
                    </TabsTrigger>
                  </TabsHighlightItem>
                );
              })}
            </TabsList>
          </TabsHighlight>
        </Tabs>

        {/* Playback / Reset Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!tourRunning) {
                setTourStep(0);
                setTourRunning(true);
              } else {
                setTourRunning(false);
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-[#121317] px-3.5 py-1.5 text-xs font-semibold text-paper transition-colors hover:border-vermilion/45 hover:text-vermilion"
          >
            <Icon
              icon={tourRunning ? pauseIcon : playIcon}
              className="size-3.5 text-vermilion"
              aria-hidden="true"
            />
            <span>{tourRunning ? "Pause tour" : "Auto-tour"}</span>
          </button>

          <button
            type="button"
            onClick={resetDemo}
            aria-label="Reset interactive demo"
            className="grid size-8 cursor-pointer place-items-center rounded-full border border-white/12 bg-[#121317] text-mist transition-colors hover:border-white/25 hover:text-paper"
          >
            <Icon icon={rotateCcwIcon} className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Desktop Studio Frame */}
      <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0D0E12] shadow-[0_36px_110px_-28px_rgba(0,0,0,0.92)]">
        {/* Native-Style Studio Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#13141A] px-3.5 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-white/18" />
              <span className="size-2.5 rounded-full bg-white/18" />
              <span className="size-2.5 rounded-full bg-white/18" />
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-paper">
              <Icon icon={lockIcon} className="size-3 text-jade" aria-hidden="true" />
              <span>{DOC_META[doc].fileName}</span>
              <span className="hidden text-slate md:inline">· local</span>
            </div>
          </div>

          {/* Center View Switcher (Edit / Before-After / Legacy Compare) */}
          <div className="inline-flex items-center rounded-lg border border-white/10 bg-black/45 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                stopTourOnInteract();
                setMode("edit");
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                mode === "edit" ? "bg-white/12 text-paper" : "text-slate hover:text-mist"
              }`}
            >
              In-Place Edit
            </button>
            <button
              type="button"
              onClick={() => {
                stopTourOnInteract();
                setMode("diff");
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                mode === "diff" ? "bg-vermilion text-ink font-semibold" : "text-slate hover:text-mist"
              }`}
            >
              <Icon icon={slidersHorizontalIcon} className="size-3" aria-hidden="true" />
              <span>Before / After</span>
            </button>
            {doc !== "signed" && (
              <button
                type="button"
                onClick={() => {
                  stopTourOnInteract();
                  setMode("legacy");
                }}
                className={`hidden cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors sm:inline-flex ${
                  mode === "legacy" ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40" : "text-slate hover:text-mist"
                }`}
              >
                Other Editors
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate("/app")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-vermilion px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-paper"
          >
            <span>Edit your PDF</span>
            <Icon icon={arrowUpRightIcon} className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Workspace 2-Column Body: Document Sheet + Live Font & Verification Inspector */}
        <div className="grid lg:grid-cols-[1fr_19rem]">
          {/* Left: Matte Drafting Desk + Interactive Document Sheet */}
          <div
            className="relative flex min-h-[25rem] items-center justify-center overflow-hidden bg-[#15161B] p-4 sm:min-h-[28rem] sm:p-7"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${doc}-${mode}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="relative w-full max-w-[610px] overflow-hidden rounded-xl border border-black/15 bg-[#FCFBF7] text-[#141416] shadow-[0_24px_70px_-18px_rgba(0,0,0,0.75)]"
              >
                {/* ─── DOCUMENT 1: INVOICE ─── */}
                {doc === "invoice" && (
                  <div className="relative p-5 sm:p-7">
                    {/* Optional Before / After Split Overlay */}
                    {mode === "diff" && (
                      <>
                        <div className="mb-3 flex items-center justify-between rounded-lg border border-emerald-700/20 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon icon={checkCircle2Icon} className="size-3.5" aria-hidden="true" />
                            0.00% outside edited lines changed
                          </span>
                          <span className="font-mono text-[11px]">Drag divider</span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={88}
                          value={splitPct}
                          onChange={(e) => {
                            stopTourOnInteract();
                            setSplitPct(Number(e.target.value));
                          }}
                          aria-label="Compare before and after invoice edit"
                          className="absolute inset-0 z-30 size-full cursor-ew-resize opacity-0"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-vermilion-deep shadow-[0_0_12px_rgba(217,56,41,0.55)]"
                          style={{ left: `${splitPct}%` }}
                        >
                          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-vermilion-deep px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-md">
                            Before | After
                          </span>
                        </div>
                      </>
                    )}

                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-xl font-bold tracking-tight text-[#141416] sm:text-2xl">
                          INVOICE
                        </div>
                        <div className="mt-3 text-[11px] font-medium text-neutral-500">Bill To:</div>
                        <button
                          type="button"
                          onClick={() => {
                            stopTourOnInteract();
                            setMode("edit");
                            setActiveField("client");
                          }}
                          className={`mt-0.5 -ml-1.5 cursor-text rounded px-1.5 py-0.5 text-left text-sm font-semibold transition-all ${
                            activeField === "client" && mode === "edit"
                              ? "bg-vermilion/12 ring-2 ring-vermilion-deep"
                              : "hover:bg-black/[0.04] hover:ring-1 hover:ring-vermilion-deep/50"
                          }`}
                        >
                          {invoice.client}
                        </button>
                        <div className="text-xs text-neutral-500">410 Market Street, Suite 8</div>
                      </div>

                      <div className="text-right text-xs">
                        <div className="font-semibold text-neutral-700">
                          Number:{" "}
                          <button
                            type="button"
                            onClick={() => {
                              stopTourOnInteract();
                              setMode("edit");
                              setActiveField("number");
                            }}
                            className={`cursor-text rounded px-1 py-0.5 font-mono text-xs transition-all ${
                              activeField === "number" && mode === "edit"
                                ? "bg-vermilion/12 ring-2 ring-vermilion-deep"
                                : "hover:bg-black/[0.04] hover:ring-1 hover:ring-vermilion-deep/50"
                            }`}
                          >
                            {invoice.number}
                          </button>
                        </div>
                        <div className="mt-1 text-neutral-500">Date: Dec 25, 2026</div>
                      </div>
                    </div>

                    {/* Line Items Table */}
                    <div className="mt-5 overflow-hidden rounded-md border border-neutral-200">
                      <div className="grid grid-cols-[1fr_5.5rem] bg-[#1D1E22] px-3 py-2 text-[11px] font-semibold text-white sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
                        <span>Description</span>
                        <span className="hidden text-right sm:block">Hrs</span>
                        <span className="hidden text-right sm:block">Rate</span>
                        <span className="text-right">Amount</span>
                      </div>
                      <div className="divide-y divide-neutral-200 bg-white text-xs">
                        <div className="grid grid-cols-[1fr_5.5rem] px-3 py-2.5 text-neutral-700 sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
                          <span className="truncate">UI Design Audit &amp; Layout Review</span>
                          <span className="hidden text-right tabular-nums sm:block">12</span>
                          <span className="hidden text-right tabular-nums sm:block">$120.00</span>
                          <span className="text-right font-medium tabular-nums">$1,440.00</span>
                        </div>
                        <div className="grid grid-cols-[1fr_5.5rem] px-3 py-2.5 text-neutral-700 sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
                          <span className="truncate">Desktop Packaging Setup</span>
                          <span className="hidden text-right tabular-nums sm:block">8</span>
                          <span className="hidden text-right tabular-nums sm:block">$120.00</span>
                          <span className="text-right font-medium tabular-nums">$960.00</span>
                        </div>
                      </div>
                    </div>

                    {/* Total Due Row — Live Interactive Focus */}
                    <div className="mt-5 flex items-center justify-end gap-5 border-t-2 border-[#1D1E22] pt-3">
                      <span className="text-sm font-bold text-[#141416]">Total Due:</span>
                      <button
                        type="button"
                        onClick={() => {
                          stopTourOnInteract();
                          setMode("edit");
                          setActiveField("total");
                        }}
                        className={`relative cursor-text rounded px-2 py-0.5 text-base font-bold tabular-nums transition-all ${
                          mode === "legacy"
                            ? "translate-x-2 rotate-[0.4deg] bg-rose-100 font-serif font-normal tracking-wider text-rose-700 ring-1 ring-rose-400"
                            : activeField === "total" && mode === "edit"
                              ? "bg-vermilion/12 text-[#C83223] ring-2 ring-[#C83223]"
                              : "text-[#C83223] hover:bg-vermilion/10 hover:ring-1 hover:ring-[#C83223]"
                        }`}
                      >
                        {mode === "diff" && splitPct > 76 ? "$2,400.00" : invoice.total}
                      </button>
                    </div>

                    {mode === "legacy" && (
                      <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        <strong>Legacy editor failure:</strong> Silently substituted{" "}
                        <span className="font-serif">Times New Roman</span> when{" "}
                        <code className="font-mono">5</code> wasn&apos;t in the subset, shifting the total out of the column.
                      </div>
                    )}

                    {/* Contextual Inline Editor Popover (Authentic Studio UX) */}
                    {mode === "edit" && activeField && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.18 }}
                        className="mt-4 rounded-xl border border-[#C83223]/35 bg-white p-3.5 shadow-[0_14px_38px_-10px_rgba(17,17,19,0.22)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                              activeField === "total" && fontAnalysis.tier === 4
                                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-300"
                                : "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300"
                            }`}
                          >
                            <Icon
                              icon={
                                activeField === "total" && fontAnalysis.tier === 4
                                  ? alertTriangleIcon
                                  : checkCircle2Icon
                              }
                              className="size-3"
                              aria-hidden="true"
                            />
                            {activeField === "total" ? fontAnalysis.badgeText : "Tier 1 · Embedded Original"}
                          </span>
                          <span className="font-mono text-[11px] text-neutral-500">
                            LiberationSans · 12.0pt
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Edit ${activeField}`}
                            value={
                              activeField === "total"
                                ? invoice.total
                                : activeField === "client"
                                  ? invoice.client
                                  : invoice.number
                            }
                            onFocus={stopTourOnInteract}
                            onChange={(e) => {
                              stopTourOnInteract();
                              const val = e.target.value;
                              setInvoice((prev) => ({ ...prev, [activeField]: val }));
                            }}
                            className="w-full rounded-lg border border-neutral-300 bg-[#FAF9F5] px-3 py-1.5 font-mono text-sm font-semibold text-[#141416] focus:border-[#C83223] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              stopTourOnInteract();
                              setActiveField(null);
                            }}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#C83223] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#AE281B]"
                          >
                            <Icon icon={checkIcon} className="size-3.5" aria-hidden="true" />
                            <span>Done</span>
                          </button>
                        </div>
                      </motion.div>
                    )}

                    <div className="mt-4 text-[11px] text-neutral-400">
                      Payment terms: Net 14 days via bank transfer.
                    </div>
                  </div>
                )}

                {/* ─── DOCUMENT 2: TWO-COLUMN MEMO ─── */}
                {doc === "memo" && (
                  <div className="overflow-hidden">
                    <div className="flex items-center justify-between gap-3 bg-[#15161B] px-5 py-4 text-white">
                      <button
                        type="button"
                        onClick={() => {
                          stopTourOnInteract();
                          setActiveField("banner");
                        }}
                        className={`cursor-text rounded px-1.5 py-0.5 text-left text-sm font-bold tracking-wide sm:text-base ${
                          activeField === "banner" ? "ring-2 ring-vermilion bg-vermilion/20" : "hover:ring-1 hover:ring-white/40"
                        }`}
                      >
                        {memo.banner}
                      </button>
                      <span className="hidden font-mono text-[10px] tracking-wider text-neutral-400 sm:inline">
                        INTERNAL OPERATIONS MEMO
                      </span>
                    </div>

                    <div className="p-5 sm:p-6">
                      <div className="text-lg font-bold tracking-tight text-[#141416]">
                        {memo.heading}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                        All regional workstation fleets completed migration to offline-first document tools ahead of Q4 compliance.
                      </p>

                      <div
                        className={`mt-4 grid gap-3 sm:grid-cols-2 ${
                          mode === "legacy" ? "grid-cols-1" : ""
                        }`}
                      >
                        <div className="rounded-lg border border-neutral-200 bg-[#F4F3EE] p-3.5">
                          <div className="text-xs font-bold text-[#141416]">West Region Status</div>
                          <button
                            type="button"
                            onClick={() => {
                              stopTourOnInteract();
                              setActiveField("westCount");
                            }}
                            className={`mt-1.5 -ml-1 cursor-text rounded px-1 py-0.5 text-left text-xs text-neutral-700 ${
                              activeField === "westCount"
                                ? "bg-vermilion/12 ring-2 ring-[#C83223]"
                                : "hover:ring-1 hover:ring-[#C83223]/50"
                            }`}
                          >
                            {memo.westCount}
                          </button>
                          <div className="mt-1 text-xs text-neutral-500">Font mismatches logged: 0</div>
                        </div>

                        <div className="rounded-lg border border-neutral-200 bg-[#F4F3EE] p-3.5">
                          <div className="flex items-center justify-between text-xs font-bold text-[#141416]">
                            <span>East Region Status</span>
                            {mode === "diff" && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                                0.00% drift
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 text-xs text-neutral-700">Workstations migrated: 389</div>
                          <div className="mt-1 text-xs text-neutral-500">Font mismatches logged: 0</div>
                        </div>
                      </div>

                      {mode === "edit" && activeField && (
                        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#C83223]/30 bg-white p-2.5 shadow-sm">
                          <input
                            type="text"
                            aria-label="Edit memo text"
                            value={activeField === "banner" ? memo.banner : memo.westCount}
                            onFocus={stopTourOnInteract}
                            onChange={(e) => {
                              stopTourOnInteract();
                              const val = e.target.value;
                              setMemo((prev) => ({ ...prev, [activeField]: val }));
                            }}
                            className="w-full rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-[#141416] focus:border-[#C83223] focus:outline-none"
                          />
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                            Tier 1 ✓
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ─── DOCUMENT 3: URDU & ARABIC RTL ─── */}
                {doc === "rtl" && (
                  <div className="overflow-hidden">
                    <div className="flex items-center justify-between bg-[#15161B] px-5 py-3.5 text-white">
                      <span className="text-xs font-semibold">PDFJutsu — Urdu &amp; Arabic RTL Engine</span>
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        HarfBuzz WASM + BiDi UAX #9
                      </span>
                    </div>
                    <div className="p-5 sm:p-7">
                      <div
                        dir={mode === "legacy" ? "ltr" : "rtl"}
                        className="border-b border-neutral-200 pb-4 text-right"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            stopTourOnInteract();
                            setActiveField("heading");
                          }}
                          className={`font-rtl-preview cursor-text rounded px-2 py-1 text-xl leading-relaxed font-semibold transition-all sm:text-2xl ${
                            mode === "legacy"
                              ? "bg-rose-50 tracking-[0.28em] text-rose-800 ring-1 ring-rose-300"
                              : activeField === "heading"
                                ? "bg-vermilion/10 text-[#141416] ring-2 ring-[#C83223]"
                                : "text-[#141416] hover:bg-black/[0.04]"
                          }`}
                        >
                          {mode === "legacy"
                            ? "ی گ ی ئ ا د ا  ل م ک م ، 054,1  م ق ر  ل ک"
                            : rtl.heading}
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-sm font-bold text-[#C83223]" dir="ltr">
                          {rtl.amount}
                        </span>
                        <span className="font-rtl-preview text-sm font-semibold text-[#C83223]" dir="rtl">
                          کل قابل ادا رقم اور ادائیگی کی تاریخ:
                        </span>
                      </div>

                      <div className="mt-4 rounded-lg border border-neutral-200 bg-[#F4F3EE] p-3.5 text-right">
                        <div className="font-rtl-preview text-sm text-neutral-700" dir="rtl">
                          اصلی فونٹ اور دائیں سے بائیں ترتیب محفوظ رہتی ہے۔
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                          <span className="font-mono font-semibold text-neutral-700">INV-UR-2026-09</span>
                          <span className="font-rtl-preview" dir="rtl">
                            گاہک کا نام: نارتھ ونڈ ٹریڈنگ کمپنی
                          </span>
                        </div>
                      </div>

                      {mode === "edit" && (
                        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#C83223]/30 bg-white p-2.5 shadow-sm">
                          <input
                            type="text"
                            dir="rtl"
                            aria-label="Edit Urdu RTL heading"
                            value={rtl.heading}
                            onFocus={stopTourOnInteract}
                            onChange={(e) => {
                              stopTourOnInteract();
                              setRtl((prev) => ({ ...prev, heading: e.target.value }));
                            }}
                            className="font-rtl-preview w-full rounded border border-neutral-300 px-3 py-1.5 text-sm text-[#141416] focus:border-[#C83223] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ─── DOCUMENT 4: SIGNED CONTRACT GUARD ─── */}
                {doc === "signed" && (
                  <div className="p-5 sm:p-7">
                    <div className="flex items-start gap-3 rounded-xl border border-amber-400/50 bg-amber-50 p-3.5 text-amber-950">
                      <Icon
                        icon={shieldCheckIcon}
                        className="mt-0.5 size-5 shrink-0 text-amber-700"
                        aria-hidden="true"
                      />
                      <div className="text-xs leading-relaxed">
                        <div className="font-bold">Digital Signature Detected (/Sig ByteRange)</div>
                        <p className="mt-0.5 text-amber-900/85">
                          Overwriting a signed PDF invalidates its cryptographic seal. PDFJutsu defaults to saving a separate edited copy automatically.
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-2.5 border-b border-neutral-200 pb-5">
                      <div className="text-base font-bold text-[#141416]">
                        MASTER SERVICES AGREEMENT
                      </div>
                      <p className="text-xs leading-relaxed text-neutral-600">
                        Signed cryptographically by Authorized Representative · SubFilter:{" "}
                        <code className="rounded bg-neutral-100 px-1 py-0.5 font-mono text-[11px]">
                          adbe.pkcs7.detached
                        </code>
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-700">
                        <input
                          type="checkbox"
                          checked={saveAsCopy}
                          onChange={(e) => {
                            stopTourOnInteract();
                            setSaveAsCopy(e.target.checked);
                          }}
                          className="accent-[#C83223]"
                        />
                        <span>Protect original &amp; save copy</span>
                      </label>
                      <span className="rounded-lg bg-[#141416] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F7F7F1]">
                        {saveAsCopy ? "signed-agreement-edited.pdf" : "signed-agreement.pdf (seal invalidated)"}
                      </span>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right: Live 5-Tier Font & Integrity Inspector Sidebar */}
          <aside className="flex flex-col justify-between border-t border-white/10 bg-[#101116] p-4 sm:p-5 lg:border-l lg:border-t-0">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate">
                  Honest Font Inspector
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-jade/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-jade">
                  <span className="size-1.5 rounded-full bg-jade" />
                  0 uploads
                </span>
              </div>

              {/* Active Resolution Card */}
              <div className="mt-3.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-paper">
                  <Icon icon={typeIcon} className="size-3.5 text-vermilion" aria-hidden="true" />
                  <span>
                    {doc === "invoice"
                      ? fontAnalysis.badgeText
                      : doc === "rtl"
                        ? "HarfBuzz RTL · Noto Naskh"
                        : doc === "signed"
                          ? "/Sig ByteRange Protected"
                          : "Tier 1 · Embedded Original"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-mist/80">
                  {doc === "invoice"
                    ? fontAnalysis.detail
                    : doc === "rtl"
                      ? "Contextual initial/medial/final shaping + mandatory Lam-Alef ligatures."
                      : doc === "signed"
                        ? "Detects PKCS#7 signatures and proposes non-overwriting -edited.pdf copies."
                        : "All glyphs verified directly in the embedded OpenType cmap table."}
                </p>
              </div>

              {/* 5-Tier Resolution Order Ladder */}
              <div className="mt-4">
                <div className="text-[11px] font-medium text-slate">5-Tier Resolution Order</div>
                <ol className="mt-2 space-y-1.5 text-xs">
                  {[
                    {
                      n: 1,
                      label: "Embedded PDF Font",
                      active:
                        (doc === "invoice" && fontAnalysis.tier === 1) ||
                        doc === "memo" ||
                        doc === "signed",
                    },
                    { n: 2, label: "Local OS System Font", active: false },
                    { n: 3, label: "Offline Cached Open Font", active: false },
                    {
                      n: 4,
                      label: "Metric-Matched Free Font",
                      active: (doc === "invoice" && fontAnalysis.tier === 4) || doc === "rtl",
                    },
                    { n: 5, label: "Your .ttf / .otf Upload", active: false },
                  ].map((item) => (
                    <li
                      key={item.n}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 transition-colors ${
                        item.active
                          ? item.n === 1
                            ? "border border-jade/30 bg-jade/10 font-semibold text-paper"
                            : "border border-amber/35 bg-amber/10 font-semibold text-paper"
                          : "border border-transparent text-slate"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] opacity-75">T{item.n}</span>
                        <span>{item.label}</span>
                      </span>
                      {item.active && (
                        <Icon
                          icon={checkIcon}
                          className={`size-3.5 ${item.n === 1 ? "text-jade" : "text-amber"}`}
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Bottom Drop Font Shortcut */}
            <button
              type="button"
              onClick={() => onNavigate("/app")}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/18 bg-white/[0.02] px-3 py-2.5 text-xs font-medium text-mist transition-colors hover:border-vermilion/55 hover:bg-vermilion/[0.06] hover:text-paper"
            >
              <Icon icon={uploadIcon} className="size-3.5 text-vermilion" aria-hidden="true" />
              <span>Open your own PDF or .ttf</span>
            </button>
          </aside>
        </div>

        {/* Bottom Caption Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0B0C0F] px-4 py-2.5 text-xs text-mist/85 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full bg-vermilion" aria-hidden="true" />
            <span>{activeCaption}</span>
          </div>
          <span className="hidden font-mono text-[11px] text-slate md:inline">
            PDFium WASM · HarfBuzz · 100% Local
          </span>
        </div>
      </div>
    </div>
  );
}
