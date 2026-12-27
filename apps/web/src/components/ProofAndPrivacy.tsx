import { useState } from "react";
import { Icon } from "@iconify/react/offline";
import circleCheckIcon from "@iconify-icons/lucide/circle-check";
import circleXIcon from "@iconify-icons/lucide/circle-x";
import cloudIcon from "@iconify-icons/lucide/cloud";
import fileSignatureIcon from "@iconify-icons/lucide/file-signature";
import hardDriveIcon from "@iconify-icons/lucide/hard-drive";
import languagesIcon from "@iconify-icons/lucide/languages";
import moveHorizontalIcon from "@iconify-icons/lucide/move-horizontal";
import typeIcon from "@iconify-icons/lucide/type";
import userXIcon from "@iconify-icons/lucide/user-x";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import { wrap } from "@/components/SiteChrome";

type CompareSceneId = "invoice" | "memo" | "rtl";

const SCENES: Record<
  CompareSceneId,
  {
    label: string;
    leftTag: string;
    rightTag: string;
    summary: string;
  }
> = {
  invoice: {
    label: "Invoice · Subset Font",
    leftTag: "Silent Font Swaps",
    rightTag: "PDFJutsu (Honest Fallback)",
    summary: "Editing $2,400.00 → $2,850.00 checks embedded glyphs first and reports any fallback font transparently.",
  },
  memo: {
    label: "2-Column Memo",
    leftTag: "PDF-to-Word Roundtrip",
    rightTag: "PDFJutsu (Overlap Guard)",
    summary: "Verifies edited lines against neighboring columns and rolls back automatically if text would collide.",
  },
  rtl: {
    label: "Multilingual (Roadmap)",
    leftTag: "Silent Corruption",
    rightTag: "PDFJutsu (Safe Refusal)",
    summary: "Urdu, Arabic, Hindi & Chinese editing are refused safely today instead of printing boxes or overlapping text (shipping in Phases 2–4).",
  },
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
      <div className="flex size-full flex-col justify-between bg-[#FCFBF7] p-5 text-[#141416] sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold tracking-tight sm:text-3xl">INVOICE</div>
            <div className="mt-2.5 text-xs text-neutral-500">Bill To:</div>
            <div
              className={
                isBroken
                  ? "mt-0.5 inline-block rounded bg-rose-100 px-1.5 font-serif text-sm font-normal tracking-wider text-rose-800 ring-1 ring-rose-300 sm:text-base"
                  : "mt-0.5 text-sm font-bold sm:text-base"
              }
            >
              Northwind Trading Co.
            </div>
            <div className="text-xs text-neutral-500">410 Market Street, Suite 8</div>
          </div>
          <div className="text-right text-xs sm:text-sm">
            <div className="font-semibold">Number: INV-2026-0418</div>
            <div className="mt-1 text-neutral-500">Date: Dec 25, 2026</div>
          </div>
        </div>

        <div className="my-4 overflow-hidden rounded-lg border border-neutral-200">
          <div className="grid grid-cols-[1fr_5.5rem] bg-[#1C1D21] px-4 py-2.5 text-xs font-semibold text-white sm:grid-cols-[1fr_4rem_5rem_6rem]">
            <span>Description</span>
            <span className="hidden text-right sm:block">Hours</span>
            <span className="hidden text-right sm:block">Rate</span>
            <span className="text-right">Amount</span>
          </div>
          <div className="divide-y divide-neutral-200 bg-white text-xs sm:text-sm">
            <div className="grid grid-cols-[1fr_5.5rem] px-4 py-3 sm:grid-cols-[1fr_4rem_5rem_6rem]">
              <span
                className={
                  isBroken
                    ? "truncate font-serif italic tracking-wide text-rose-800"
                    : "truncate"
                }
              >
                UI Design Audit &amp; Layout Review (Updated)
              </span>
              <span className="hidden text-right tabular-nums sm:block">12</span>
              <span className="hidden text-right tabular-nums sm:block">$120.00</span>
              <span className="text-right font-medium tabular-nums">$1,440.00</span>
            </div>
            <div className="grid grid-cols-[1fr_5.5rem] px-4 py-3 sm:grid-cols-[1fr_4rem_5rem_6rem]">
              <span className="truncate">Desktop Packaging Setup</span>
              <span className="hidden text-right tabular-nums sm:block">8</span>
              <span className="hidden text-right tabular-nums sm:block">$120.00</span>
              <span className="text-right font-medium tabular-nums">$960.00</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#1C1D21] pt-3.5">
          <span
            className={
              isBroken
                ? "rounded bg-rose-100 px-2 py-0.5 font-mono text-[11px] text-rose-800"
                : "text-xs text-neutral-500"
            }
          >
            {isBroken ? "Font silently swapped → Times / Arial" : "Payment terms: Net 14 days · Verified locally"}
          </span>
          <div className="flex items-baseline gap-4">
            <span className="text-sm font-bold sm:text-base">Total Due:</span>
            {isBroken ? (
              <span className="translate-x-1.5 rounded bg-rose-100 px-2 py-0.5 font-serif text-base font-normal tracking-wider text-rose-700 ring-1 ring-rose-300 sm:text-lg">
                $2,850.00
              </span>
            ) : (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-base font-bold tabular-nums text-[#C83223] ring-1 ring-emerald-300 sm:text-lg">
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
        <div className="flex items-center justify-between bg-[#15161B] px-6 py-4 text-white sm:px-9">
          <span className={isBroken ? "font-serif text-base italic text-rose-300" : "text-base font-bold tracking-wide sm:text-lg"}>
            Q4 OPERATIONS REVIEW — APPROVED
          </span>
          <span className="hidden font-mono text-[11px] text-neutral-400 sm:inline">
            INTERNAL MEMO
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-between p-6 sm:p-9">
          <div>
            <div className="text-lg font-bold sm:text-xl">
              Quarterly Infrastructure &amp; Licensing Review
            </div>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600 sm:text-sm">
              Standardize local editing workflows using embedded font preservation and pre-save visual diff checks across all offices.
            </p>
          </div>

          <div className={`mt-5 grid gap-4 ${isBroken ? "grid-cols-1" : "grid-cols-2"}`}>
            <div className="rounded-xl border border-neutral-200 bg-[#F2F0E8] p-4">
              <div className="text-xs font-bold sm:text-sm">West Region Status</div>
              <div className="mt-1.5 text-xs text-neutral-700">Workstations migrated: 418</div>
              <div className="text-xs text-neutral-500">Font mismatches logged: 0</div>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                isBroken
                  ? "border-rose-300 bg-rose-50 text-rose-900"
                  : "border-neutral-200 bg-[#F2F0E8]"
              }`}
            >
              <div className="text-xs font-bold sm:text-sm">East Region Status</div>
              <div className="mt-1.5 text-xs">
                {isBroken ? "Column collapsed & pushed onto page 2" : "Workstations migrated: 389"}
              </div>
              <div className="text-xs opacity-70">
                {isBroken ? "Margins & table borders broken" : "Font mismatches logged: 0"}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Urdu & Arabic RTL scene
  return (
    <div className="flex size-full flex-col bg-[#FCFBF7] text-[#141416]">
      <div className="flex items-center justify-between bg-[#15161B] px-6 py-4 text-white sm:px-9">
        <span className="text-xs font-semibold sm:text-sm">PDFJutsu — Multilingual Safety Preview</span>
        <span className="font-mono text-[11px] text-neutral-400">
          {isBroken ? "Damages File Silently" : "Disabled Until Phase 3 Passes"}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-center p-6 sm:p-10">
        <div
          dir={isBroken ? "ltr" : "rtl"}
          className={`font-rtl-preview border-b border-neutral-200 pb-5 text-right text-2xl font-semibold leading-relaxed sm:text-3xl ${
            isBroken ? "tracking-[0.22em] text-rose-700" : "text-[#141416]"
          }`}
        >
          {isBroken
            ? "ی گ ی ئ ا د ا  ل م ک م ، 054,1  م ق ر  ل ک"
            : "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی"}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span
            dir="ltr"
            className={`font-mono text-sm font-bold sm:text-base ${
              isBroken ? "text-rose-700 line-through" : "text-[#C83223]"
            }`}
          >
            {isBroken ? "6202 ceD 52 | 00.052,1$" : "$1,250.00 | 25 Dec 2026"}
          </span>
          <span
            dir={isBroken ? "ltr" : "rtl"}
            className={`font-rtl-preview text-sm font-semibold sm:text-base ${
              isBroken ? "tracking-widest text-rose-700" : "text-[#C83223]"
            }`}
          >
            {isBroken ? "خ ی ر ا ت  ی ک  ی گ ی ئ ا د ا" : "کل قابل ادا رقم اور ادائیگی کی تاریخ:"}
          </span>
        </div>

        <div className="mt-5 rounded-xl border border-neutral-200 bg-[#F2F0E8] p-4 text-right">
          <div className="font-rtl-preview text-sm text-neutral-700" dir={isBroken ? "ltr" : "rtl"}>
            {isBroken
              ? "ے ہ  ی ت ہ ر  ظ و ف ح م  ب ی ت ر ت  ن ئ ا ب  ے س  ن ئ ا د"
              : "اصلی فونٹ اور دائیں سے بائیں ترتیب محفوظ رہتی ہے۔"}
          </div>
        </div>
      </div>
    </div>
  );
}

const COMPARE_ROWS = [
  {
    icon: typeIcon,
    label: "Font handling",
    cloud: "Silently swaps subset fonts or stamps missing-glyph boxes",
    local: "Checks HarfBuzz glyph coverage first and discloses every fallback",
  },
  {
    icon: hardDriveIcon,
    label: "Where your PDFs go",
    cloud: "Uploaded to remote cloud servers to parse and rewrite",
    local: "100% on-device WebAssembly — zero bytes leave your browser",
  },
  {
    icon: languagesIcon,
    label: "Urdu, Arabic, Hindi & CJK",
    cloud: "Breaks letters, overlaps old text, or prints empty boxes",
    local: "Refused safely today until pixel-verified support ships (Phases 2–4)",
  },
  {
    icon: fileSignatureIcon,
    label: "Signed & scanned PDFs",
    cloud: "Silently breaks digital seals or mangles scan layers",
    local: "Flags /Sig ByteRange seals & saves non-overwriting -edited.pdf copies",
  },
  {
    icon: userXIcon,
    label: "Paywalls & watermarks",
    cloud: "Login wall, 2-file daily cap, or watermarked export",
    local: "Free forever, zero accounts, zero watermarks, MIT core",
  },
] as const;

export default function ProofAndPrivacy() {
  const [scene, setScene] = useState<CompareSceneId>("invoice");
  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const meta = SCENES[scene];
  const showLeftBadge = !isDragging && position >= 22;
  const showRightBadge = !isDragging && position <= 78;

  return (
    <section id="proof" className={`${wrap} py-28 sm:py-40`}>
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-medium text-vermilion">Before / After proof</p>
        <h2 className="mt-3 text-4xl font-semibold leading-[1.06] tracking-tight sm:text-6xl">
          Verify every edit.{" "}
          <span className="text-vermilion">Never corrupt a file.</span>
        </h2>
        <p className="mt-4 text-base text-mist sm:text-lg">
          Compare silent font swaps and broken output against PDFJutsu’s honest fallback and rollback guard.
        </p>
      </div>

      {/* Interactive Before / After Proof Stage */}
      <div className="mx-auto mt-12 max-w-5xl">
        <div className="mb-5 flex justify-center">
          <Tabs
            value={scene}
            onValueChange={(v) => {
              setScene(v as CompareSceneId);
              setPosition(50);
            }}
          >
            <TabsHighlight mode="parent" className="rounded-xl bg-white/[0.1] ring-1 ring-vermilion/60">
              <TabsList
                aria-label="Choose comparison scenario"
                className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/10 bg-[#121317] p-1.5"
              >
                {(Object.keys(SCENES) as CompareSceneId[]).map((id) => (
                  <TabsHighlightItem key={id} value={id}>
                    <TabsTrigger
                      value={id}
                      className={`relative z-10 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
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

        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#FCFBF7] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)] select-none">
          {/* Right layer: PDFJutsu exact edit */}
          <div className="relative size-full">
            <ComparisonSheet scene={scene} variant="pdfjutsu" />
          </div>

          {/* Left layer: Legacy / Broken editor output */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <ComparisonSheet scene={scene} variant="broken" />
          </div>

          {/* Floating side pills */}
          <span
            aria-hidden={!showLeftBadge}
            className={`pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-rose-400/35 bg-[#0A0A0D]/85 px-3 py-1 text-[11px] font-semibold text-rose-300 shadow-lg backdrop-blur-md transition-opacity duration-200 sm:left-4 sm:top-4 ${
              showLeftBadge ? "opacity-100" : "opacity-0"
            }`}
          >
            {meta.leftTag}
          </span>
          <span
            aria-hidden={!showRightBadge}
            className={`pointer-events-none absolute right-3 top-3 z-10 rounded-full border border-jade/40 bg-[#0A0A0D]/88 px-3 py-1 text-[11px] font-semibold text-jade shadow-lg backdrop-blur-md transition-opacity duration-200 sm:right-4 sm:top-4 ${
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

          {/* Vermilion Divider & Handle */}
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-[2.5px] -translate-x-1/2 bg-vermilion shadow-[0_0_18px_rgba(255,90,74,0.75)]"
            style={{ left: `${position}%` }}
          >
            <span className="absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#0A0A0A]/25 bg-vermilion text-ink shadow-[0_0_24px_rgba(255,90,74,0.55),0_8px_22px_rgba(0,0,0,0.45)]">
              <Icon icon={moveHorizontalIcon} className="size-4.5" />
            </span>
          </div>
        </div>

        <p className="mt-4 text-center text-sm text-mist/80">{meta.summary}</p>
      </div>

      {/* PDFJutsu vs. Cloud PDF Editors Table */}
      <div className="mx-auto mt-24 max-w-5xl sm:mt-32">
        <div className="mb-8 text-center">
          <p className="text-sm font-medium text-vermilion">Why on-device matters</p>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-paper sm:text-3xl">
            PDFJutsu vs. cloud &amp; legacy PDF editors
          </h3>
        </div>

        <div className="overflow-hidden rounded-3xl border border-white/12 bg-[#101114] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)]">
          {/* Desktop Column Headers */}
          <div className="hidden border-b border-white/10 md:grid md:grid-cols-[1fr_1.18fr_1.12fr]">
            <div className="flex items-center px-6 py-5">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate">
                Capability
              </span>
            </div>

            <div className="flex flex-col justify-center px-6 py-5">
              <div className="flex h-5 items-center gap-2 text-xs font-medium text-slate">
                <Icon icon={cloudIcon} className="size-4 shrink-0 text-slate" aria-hidden="true" />
                <span>Typical cloud editors</span>
              </div>
              <div className="mt-1.5 text-base font-semibold text-mist">
                Upload-first &amp; silent swaps
              </div>
            </div>

            <div className="relative flex flex-col justify-center border-l border-vermilion/25 bg-vermilion/[0.06] px-6 py-5">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-vermilion/80 via-vermilion to-vermilion/40"
              />
              <div className="flex h-5 items-center text-xs font-medium text-vermilion">
                100% local &amp; honest
              </div>
              <div className="mt-1.5 flex items-center gap-2.5">
                <img
                  src="/brand/pdfjutsu-icon-dark.svg"
                  alt=""
                  width={22}
                  height={22}
                  className="size-5.5 shrink-0 rounded-md"
                />
                <span className="text-base font-semibold text-paper">PDFJutsu</span>
              </div>
            </div>
          </div>

          <ul className="divide-y divide-white/8">
            {COMPARE_ROWS.map((row) => (
              <li key={row.label} className="grid md:grid-cols-[1fr_1.18fr_1.12fr]">
                <div className="flex items-center gap-3.5 px-5 pb-3 pt-5 md:px-6 md:py-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-vermilion">
                    <Icon icon={row.icon} className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-paper">{row.label}</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 px-5 pb-5 sm:grid-cols-2 md:contents">
                  <div className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-white/[0.02] p-3 md:rounded-none md:border-0 md:bg-transparent md:px-6 md:py-5">
                    <Icon
                      icon={circleXIcon}
                      className="mt-[2px] size-4.5 shrink-0 text-rose-400/80"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate md:hidden">
                        Typical cloud editors
                      </div>
                      <div className="text-sm leading-5 text-mist/80">{row.cloud}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-vermilion/25 bg-vermilion/[0.05] p-3 md:rounded-none md:border-y-0 md:border-l md:border-r-0 md:border-vermilion/25 md:bg-vermilion/[0.04] md:px-6 md:py-5">
                    <Icon
                      icon={circleCheckIcon}
                      className="mt-[2px] size-4.5 shrink-0 text-jade"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-vermilion md:hidden">
                        PDFJutsu
                      </div>
                      <div className="text-sm font-semibold leading-5 text-paper">{row.local}</div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
