import { Icon } from "@iconify/react/offline";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/animate-ui/components/radix/accordion";
import { BrowserIcon, wrap } from "@/components/SiteChrome";
import { getBrowserDisplayName, type BrowserId } from "@/lib/os";

const FAQS = [
  {
    id: "uploads",
    q: "Does PDFJutsu upload my PDF anywhere?",
    a: "Never. PDFium and HarfBuzz WebAssembly run 100% inside your browser tab or extension with zero outbound PDF requests.",
  },
  {
    id: "fonts",
    q: "Why do other editors change my PDF font?",
    a: "Most PDFs only embed characters already used on the page. When you type a missing glyph, other editors silently swap to Arial — PDFJutsu keeps the original font whenever possible and clearly shows any Tier 2–5 match.",
  },
  {
    id: "rtl",
    q: "Does Urdu and Arabic stay connected?",
    a: "Yes. HarfBuzz WASM + Unicode BiDi keep cursive letters connected right-to-left while numbers and English stay in natural order.",
  },
  {
    id: "extension",
    q: "How does the browser extension work?",
    a: "Install it in Chrome, Edge, or Firefox. Whenever you open a PDF in your browser, click once to edit it in place offline — $0, no account, no watermarks.",
  },
] as const;

export default function ClosingSection({
  browser,
  onNavigate,
}: {
  browser: BrowserId;
  onNavigate: (path: string) => void;
}) {
  const browserLabel = getBrowserDisplayName(browser);

  return (
    <>
      {/* Compact Centered Animate UI FAQ */}
      <section id="faq" className={`${wrap} border-t border-white/8 py-20 sm:py-24`}>
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">FAQ</h2>
          <div className="mt-6 rounded-2xl border border-white/10 bg-[#111216] px-5 sm:px-6">
            <Accordion type="single" collapsible defaultValue="uploads" className="w-full">
              {FAQS.map((item) => (
                <AccordionItem
                  key={item.id}
                  value={item.id}
                  className="border-b border-white/8 last:border-b-0"
                >
                  <AccordionTrigger className="cursor-pointer py-4 text-sm font-medium text-paper hover:text-vermilion hover:no-underline sm:text-base [&>svg]:size-4 [&>svg]:text-mist [&[data-state=open]>svg]:text-vermilion">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-sm leading-6 text-mist/85">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      {/* Architectural Dark Split Closing Strip (Distinct from SOPRecorder's Solid Box) */}
      <section className={`${wrap} pb-20 sm:pb-24`}>
        <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#111216] p-7 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-vermilion/15 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-paper sm:text-3xl">
                Fix the typo. Keep the font.
              </h2>
              <p className="mt-1.5 text-sm text-mist/80">
                Free, MIT-licensed, zero uploads.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onNavigate("/app");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-vermilion px-7 text-sm font-semibold text-ink transition-colors hover:bg-paper"
              >
                <span>Open Web Studio</span>
                <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
              </button>
              <a
                href={`/download?browser=${browser}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/download?browser=${browser}`);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 text-sm font-semibold text-paper transition-colors hover:border-vermilion/50 hover:text-vermilion"
              >
                <BrowserIcon browser={browser} className="size-4 text-vermilion" />
                <span>Add to {browserLabel}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
