import { useState } from "react";
import { Icon } from "@iconify/react/offline";
import checkIcon from "@iconify-icons/lucide/check";
import moveHorizontalIcon from "@iconify-icons/lucide/move-horizontal";
import xIcon from "@iconify-icons/lucide/x";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import { wrap } from "@/components/SiteChrome";

type CompareSceneId = "invoice" | "memo" | "rtl";

const SCENES: Record<CompareSceneId, { label: string; leftTag: string; rightTag: string }> = {
  invoice: { label: "Invoice", leftTag: "Other editors", rightTag: "PDFJutsu · 0.00% drift" },
  memo: { label: "2-Col Memo", leftTag: "PDF-to-Word", rightTag: "PDFJutsu · In-place" },
  rtl: { label: "Urdu RTL", leftTag: "Broken RTL", rightTag: "PDFJutsu · HarfBuzz" },
};

function ComparisonSheet({
  scene,
  variant,
}: {
  scene: CompareSceneId;
  variant: "broken" | "pdfjutsu";
}) {
  const isBroken = variant === "broken";

  if (scene === "invoice") {
    return (
      <div className="flex size-full flex-col justify-between bg-[#FCFBF7] px-5 pb-5 pt-12 text-[#141416] sm:px-8 sm:pb-7 sm:pt-14">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold tracking-tight sm:text-2xl">INVOICE</div>
            <div className="mt-2 text-xs text-neutral-500">Bill To:</div>
            <div
              className={
                isBroken
                  ? "mt-0.5 inline-block rounded bg-rose-100 px-1.5 font-serif text-sm font-normal tracking-wider text-rose-800 ring-1 ring-rose-300"
                  : "mt-0.5 text-sm font-bold"
              }
            >
              Northwind Trading Co.
            </div>
            <div className="text-xs text-neutral-500">410 Market Street, Suite 8</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-semibold">INV-2026-0418</div>
            <div className="mt-1 text-neutral-500">Dec 25, 2026</div>
          </div>
        </div>

        <div className="my-4 overflow-hidden rounded-lg border border-neutral-200">
          <div className="grid grid-cols-[1fr_5.5rem] bg-[#1C1D21] px-3.5 py-2 text-xs font-semibold text-white sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
            <span>Description</span>
            <span className="hidden text-right sm:block">Hrs</span>
            <span className="hidden text-right sm:block">Rate</span>
            <span className="text-right">Amount</span>
          </div>
          <div className="divide-y divide-neutral-200 bg-white text-xs">
            <div className="grid grid-cols-[1fr_5.5rem] px-3.5 py-2.5 sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
              <span className={isBroken ? "truncate font-serif italic text-rose-800" : "truncate"}>
                UI Design Audit &amp; Layout Review
              </span>
              <span className="hidden text-right tabular-nums sm:block">12</span>
              <span className="hidden text-right tabular-nums sm:block">$120.00</span>
              <span className="text-right font-medium tabular-nums">$1,440.00</span>
            </div>
            <div className="grid grid-cols-[1fr_5.5rem] px-3.5 py-2.5 sm:grid-cols-[1fr_3.5rem_4.5rem_5.5rem]">
              <span className="truncate">Typography &amp; Packaging Setup</span>
              <span className="hidden text-right tabular-nums sm:block">8</span>
              <span className="hidden text-right tabular-nums sm:block">$120.00</span>
              <span className="text-right font-medium tabular-nums">$960.00</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#1C1D21] pt-3">
          <span
            className={
              isBroken
                ? "rounded bg-rose-100 px-2 py-0.5 font-mono text-[11px] text-rose-800"
                : "text-xs text-neutral-500"
            }
          >
            {isBroken ? "Silent Times / Arial swap" : "Original font · 0.00% drift"}
          </span>
          <div className="flex items-baseline gap-3">
            <span className="text-sm font-bold">Total Due:</span>
            {isBroken ? (
              <span className="translate-x-1 rounded bg-rose-100 px-2 py-0.5 font-serif text-base text-rose-700 ring-1 ring-rose-300">
                $2,850.00
              </span>
            ) : (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-base font-bold tabular-nums text-[#C83223] ring-1 ring-emerald-300">
                $2,850.00
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (scene === "memo") {
    return (
      <div className="flex size-full flex-col bg-[#FCFBF7] text-[#141416]">
        <div className="flex items-center justify-between bg-[#15161B] px-5 pb-3.5 pt-12 text-white sm:pt-13">
          <span className={isBroken ? "font-serif text-sm italic text-rose-300" : "text-sm font-bold tracking-wide"}>
            Q4 OPERATIONS REVIEW
          </span>
          <span className="font-mono text-[10px] text-neutral-400">MEMO</span>
        </div>
        <div className="flex flex-1 flex-col justify-between p-5 sm:p-7">
          <div className="text-base font-bold sm:text-lg">
            Quarterly Infrastructure Review
          </div>
          <div className={`mt-4 grid gap-3 ${isBroken ? "grid-cols-1" : "grid-cols-2"}`}>
            <div className="rounded-xl border border-neutral-200 bg-[#F2F0E8] p-3.5">
              <div className="text-xs font-bold">West Region</div>
              <div className="mt-1 text-xs text-neutral-700">Migrated: 418</div>
              <div className="text-xs text-neutral-500">Font swaps: 0</div>
            </div>
            <div
              className={`rounded-xl border p-3.5 ${
                isBroken
                  ? "border-rose-300 bg-rose-50 text-rose-900"
                  : "border-neutral-200 bg-[#F2F0E8]"
              }`}
            >
              <div className="text-xs font-bold">East Region</div>
              <div className="mt-1 text-xs">
                {isBroken ? "Column collapsed" : "Migrated: 389"}
              </div>
              <div className="text-xs opacity-70">
                {isBroken ? "Layout shifted" : "Font swaps: 0"}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex size-full flex-col bg-[#FCFBF7] text-[#141416]">
      <div className="flex items-center justify-between bg-[#15161B] px-5 pb-3.5 pt-12 text-white sm:pt-13">
        <span className="text-xs font-semibold">Urdu &amp; Arabic RTL</span>
        <span className="font-mono text-[10px] text-neutral-400">
          {isBroken ? "No shaping" : "HarfBuzz + BiDi"}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-center p-5 sm:p-8">
        <div
          dir={isBroken ? "ltr" : "rtl"}
          className={`font-rtl-preview border-b border-neutral-200 pb-4 text-right text-xl font-semibold leading-relaxed sm:text-2xl ${
            isBroken ? "tracking-[0.22em] text-rose-700" : "text-[#141416]"
          }`}
        >
          {isBroken
            ? "ی گ ی ئ ا د ا  ل م ک م ، 054,1  م ق ر  ل ک"
            : "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی"}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span
            dir="ltr"
            className={`font-mono text-xs font-bold sm:text-sm ${
              isBroken ? "text-rose-700 line-through" : "text-[#C83223]"
            }`}
          >
            {isBroken ? "6202 ceD 52 | 00.052,1$" : "$1,250.00 | 25 Dec 2026"}
          </span>
          <span
            dir={isBroken ? "ltr" : "rtl"}
            className={`font-rtl-preview text-xs font-semibold sm:text-sm ${
              isBroken ? "tracking-widest text-rose-700" : "text-[#C83223]"
            }`}
          >
            {isBroken ? "خ ی ر ا ت  ی ک  ی گ ی ئ ا د ا" : "کل قابل ادا رقم:"}
          </span>
        </div>
      </div>
    </div>
  );
}

const DIFF_POINTS = [
  { bad: "Silent Arial swap", good: "Original font + honest badge" },
  { bad: "Cloud PDF upload", good: "100% on-device WASM" },
  { bad: "Broken Urdu letters", good: "HarfBuzz connected RTL" },
  { bad: "Login & watermarks", good: "Free, MIT, no signup" },
] as const;

export default function ProofAndPrivacy() {
  const [scene, setScene] = useState<CompareSceneId>("invoice");
  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const meta = SCENES[scene];
  const showLeftBadge = !isDragging && position >= 22;
  const showRightBadge = !isDragging && position <= 78;

  return (
    <section id="proof" className={`${wrap} border-t border-white/8 py-20 sm:py-28`}>
      <div className="grid items-center gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
        {/* Left: Compact Editorial Control Column */}
        <div className="text-left">
          <h2 className="text-3xl font-semibold leading-[1.08] tracking-tight sm:text-4xl">
            Zero drift outside your edit.
          </h2>
          <p className="mt-3 text-sm leading-6 text-mist/85 sm:text-base">
            Drag to compare typical editors against PDFJutsu.
          </p>

          <div className="mt-5">
            <Tabs
              value={scene}
              onValueChange={(v) => {
                setScene(v as CompareSceneId);
                setPosition(50);
              }}
            >
              <TabsHighlight mode="parent" className="rounded-lg bg-white/[0.11] ring-1 ring-vermilion/60">
                <TabsList
                  aria-label="Comparison scenario"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#121317] p-1"
                >
                  {(Object.keys(SCENES) as CompareSceneId[]).map((id) => (
                    <TabsHighlightItem key={id} value={id}>
                      <TabsTrigger
                        value={id}
                        className={`relative z-10 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          scene === id ? "text-paper" : "text-mist/75 hover:text-paper"
                        }`}
                      >
                        {SCENES[id].label}
                      </TabsTrigger>
                    </TabsHighlightItem>
                  ))}
                </TabsList>
              </TabsHighlight>
            </Tabs>
          </div>

          {/* Terse Side-by-Side Micro Comparison */}
          <ul className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-xs">
            {DIFF_POINTS.map((row) => (
              <li key={row.good} className="grid grid-cols-2 gap-3">
                <span className="inline-flex items-center gap-1.5 text-slate line-through decoration-rose-400/50">
                  <Icon icon={xIcon} className="size-3.5 shrink-0 text-rose-400/80" aria-hidden="true" />
                  {row.bad}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-paper">
                  <Icon icon={checkIcon} className="size-3.5 shrink-0 text-jade" aria-hidden="true" />
                  {row.good}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: Crisp Before / After Drag Stage */}
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#FCFBF7] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)] select-none">
          <div className="relative size-full">
            <ComparisonSheet scene={scene} variant="pdfjutsu" />
          </div>

          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <ComparisonSheet scene={scene} variant="broken" />
          </div>

          <span
            aria-hidden={!showLeftBadge}
            className={`pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-rose-400/35 bg-[#0A0A0D]/88 px-2.5 py-1 text-[11px] font-semibold text-rose-300 backdrop-blur-md transition-opacity ${
              showLeftBadge ? "opacity-100" : "opacity-0"
            }`}
          >
            {meta.leftTag}
          </span>
          <span
            aria-hidden={!showRightBadge}
            className={`pointer-events-none absolute right-3 top-3 z-10 rounded-full border border-jade/40 bg-[#0A0A0D]/88 px-2.5 py-1 text-[11px] font-semibold text-jade backdrop-blur-md transition-opacity ${
              showRightBadge ? "opacity-100" : "opacity-0"
            }`}
          >
            {meta.rightTag}
          </span>

          <input
            type="range"
            min={5}
            max={95}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            onPointerDown={() => setIsDragging(true)}
            onPointerUp={() => setIsDragging(false)}
            onPointerCancel={() => setIsDragging(false)}
            onBlur={() => setIsDragging(false)}
            aria-label="Compare legacy PDF editors against PDFJutsu"
            className="peer absolute inset-0 z-20 size-full cursor-ew-resize opacity-0"
          />

          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-vermilion shadow-[0_0_16px_rgba(255,90,74,0.75)]"
            style={{ left: `${position}%` }}
          >
            <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#0A0A0A]/25 bg-vermilion text-ink shadow-xl">
              <Icon icon={moveHorizontalIcon} className="size-4" />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
