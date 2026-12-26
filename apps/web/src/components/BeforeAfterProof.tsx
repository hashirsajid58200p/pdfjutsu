import { useState } from "react";
import { Icon } from "@iconify/react/offline";
import moveHorizontalIcon from "@iconify-icons/lucide/move-horizontal";
import {
  Tabs,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@/components/animate-ui/primitives/radix/tabs";
import { wrap } from "@/components/SiteChrome";

type CompareId = "invoice" | "rtl";

function SheetPreview({ kind, mode }: { kind: CompareId; mode: "other" | "pdfjutsu" }) {
  const broken = mode === "other";

  if (kind === "invoice") {
    return (
      <div className="flex size-full flex-col justify-between bg-white px-6 pb-6 pt-12 text-ink sm:px-8 sm:pb-8 sm:pt-14">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-bold tracking-tight sm:text-xl">INVOICE</div>
            <div className="mt-2 text-[11px] text-muted">Bill To</div>
            <div
              className={
                broken
                  ? "mt-0.5 inline-block bg-red-50 px-1 font-serif text-sm text-hanko"
                  : "mt-0.5 text-sm font-semibold"
              }
            >
              Northwind Trading Co.
            </div>
            <div className="text-xs text-muted">410 Market Street, Suite 8</div>
          </div>
          <div className="text-right font-mono text-xs text-graphite">
            <div>INV-2026-0418</div>
            <div className="mt-0.5 text-muted">Dec 25, 2026</div>
          </div>
        </div>

        <div className="my-4 border-y border-rule text-xs">
          <div className="grid grid-cols-[1fr_5rem] border-b border-rule py-2 font-medium text-muted sm:grid-cols-[1fr_3rem_4.5rem_5.5rem]">
            <span>Item</span>
            <span className="hidden text-right sm:block">Hrs</span>
            <span className="hidden text-right sm:block">Rate</span>
            <span className="text-right">Amount</span>
          </div>
          <div className="grid grid-cols-[1fr_5rem] border-b border-rule/60 py-2.5 sm:grid-cols-[1fr_3rem_4.5rem_5.5rem]">
            <span className={broken ? "truncate font-serif italic text-hanko" : "truncate"}>
              Layout &amp; Typography Review
            </span>
            <span className="hidden text-right tabular-nums sm:block">12</span>
            <span className="hidden text-right tabular-nums sm:block">$120.00</span>
            <span className="text-right tabular-nums">$1,440.00</span>
          </div>
          <div className="grid grid-cols-[1fr_5rem] py-2.5 sm:grid-cols-[1fr_3rem_4.5rem_5.5rem]">
            <span className="truncate">Browser Extension Build</span>
            <span className="hidden text-right tabular-nums sm:block">8</span>
            <span className="hidden text-right tabular-nums sm:block">$120.00</span>
            <span className="text-right tabular-nums">$960.00</span>
          </div>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="font-mono text-[11px] text-muted">
            {broken ? "Swapped to Times / shifted" : "0.00% outside drift"}
          </span>
          <div className="flex items-baseline gap-3">
            <span className="text-xs font-medium text-graphite">Total Due</span>
            <span
              className={
                broken
                  ? "translate-x-1 bg-red-50 px-1.5 font-serif text-base text-hanko"
                  : "font-mono text-base font-semibold tabular-nums text-ink"
              }
            >
              $2,850.00
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex size-full flex-col justify-center bg-white px-6 pb-6 pt-12 text-ink sm:px-9 sm:pb-8 sm:pt-14">
      <div
        dir={broken ? "ltr" : "rtl"}
        className={`font-rtl-preview border-b border-rule pb-5 text-right text-xl leading-relaxed sm:text-2xl ${
          broken ? "tracking-[0.22em] text-hanko" : "text-ink"
        }`}
      >
        {broken
          ? "ی گ ی ئ ا د ا  ل م ک م ، 054,1  م ق ر  ل ک"
          : "تجارتی رسید: کل رقم 1,450، مکمل ادائیگی"}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <span
          dir="ltr"
          className={`font-mono text-xs font-semibold sm:text-sm ${
            broken ? "text-hanko line-through" : "text-ink"
          }`}
        >
          {broken ? "6202 ceD 52 | 00.052,1$" : "$1,250.00 | 25 Dec 2026"}
        </span>
        <span
          dir={broken ? "ltr" : "rtl"}
          className={`font-rtl-preview text-sm ${broken ? "tracking-widest text-hanko" : "text-graphite"}`}
        >
          {broken ? "خ ی ر ا ت  ی ک  ی گ ی ئ ا د ا" : "کل قابل ادا رقم اور تاریخ:"}
        </span>
      </div>
    </div>
  );
}

export default function BeforeAfterProof() {
  const [kind, setKind] = useState<CompareId>("invoice");
  const [split, setSplit] = useState(50);

  return (
    <section id="compare" className={`${wrap} py-16 sm:py-24`}>
      <div className="grid items-start gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-14">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Compare before saving.
          </h2>
          <p className="mt-3 text-sm leading-6 text-graphite">
            Most PDF editors replace missing subset characters with Arial or break right-to-left letters. Drag across the sheet to compare.
          </p>

          <div className="mt-6">
            <Tabs
              value={kind}
              onValueChange={(v) => {
                setKind(v as CompareId);
                setSplit(50);
              }}
            >
              <TabsHighlight mode="parent" className="rounded-md bg-desk">
                <TabsList
                  aria-label="Compare sample"
                  className="inline-flex items-center gap-1 rounded-lg border border-rule p-1"
                >
                  <TabsHighlightItem value="invoice">
                    <TabsTrigger
                      value="invoice"
                      className={`relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        kind === "invoice" ? "text-ink" : "text-muted hover:text-ink"
                      }`}
                    >
                      Subset Invoice
                    </TabsTrigger>
                  </TabsHighlightItem>
                  <TabsHighlightItem value="rtl">
                    <TabsTrigger
                      value="rtl"
                      className={`relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        kind === "rtl" ? "text-ink" : "text-muted hover:text-ink"
                      }`}
                    >
                      Urdu &amp; Arabic
                    </TabsTrigger>
                  </TabsHighlightItem>
                </TabsList>
              </TabsHighlight>
            </Tabs>
          </div>
        </div>

        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-rule-strong bg-white select-none">
          <div className="relative size-full">
            <SheetPreview kind={kind} mode="pdfjutsu" />
          </div>

          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            <SheetPreview kind={kind} mode="other" />
          </div>

          <span className="pointer-events-none absolute left-3 top-3 z-10 rounded border border-rule bg-desk/95 px-2 py-0.5 font-mono text-[11px] text-graphite">
            Other editors
          </span>
          <span className="pointer-events-none absolute right-3 top-3 z-10 rounded border border-ink/15 bg-ink px-2 py-0.5 font-mono text-[11px] text-paper">
            PDFJutsu
          </span>

          <input
            type="range"
            min={8}
            max={92}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Drag to compare other editors and PDFJutsu"
            className="absolute inset-0 z-20 size-full cursor-ew-resize opacity-0"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-hanko"
            style={{ left: `${split}%` }}
          >
            <span className="absolute left-1/2 top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white bg-hanko text-white shadow-sm">
              <Icon icon={moveHorizontalIcon} className="size-3.5" />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
