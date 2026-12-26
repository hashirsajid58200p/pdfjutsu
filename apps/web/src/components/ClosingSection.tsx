import { Icon } from "@iconify/react/offline";
import arrowRightIcon from "@iconify-icons/lucide/arrow-right";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/animate-ui/components/radix/accordion";
import { BrowserIcon, wrap } from "@/components/SiteChrome";
import { getBrowserDisplayName, type BrowserId } from "@/lib/os";

const FAQ_GROUPS = [
  {
    title: "Fonts & Editing",
    items: [
      {
        id: "font-swap",
        q: "Why do other PDF editors change the font when I edit text?",
        a: "Most PDFs embed only a subset of the characters originally present in the file. When you type a letter that wasn't stored in that subset, typical editors quietly replace the whole line with generic Arial or Helvetica. PDFJutsu inspects the embedded OpenType cmap first, reuses the original font whenever possible, and transparently reports any Tier 2–5 match.",
      },
      {
        id: "rtl-urdu",
        q: "Does Urdu and Arabic text stay connected without reversing numbers?",
        a: "Yes. PDFJutsu bundles HarfBuzz 15 WASM and Unicode BiDi UAX #9 directly inside the offline engine, plus SIL OFL Noto Naskh Arabic and Noto Nastaliq Urdu fallback fonts, so cursive letters stay joined right-to-left while inline English and digits keep natural order.",
      },
      {
        id: "custom-font",
        q: "Can I use my own custom company or brand .ttf / .otf font?",
        a: "Yes. Open the Font Inspector in PDFJutsu Studio and drop any local .ttf or .otf file — or grant Local Font Access in supported browsers to match fonts already installed on your computer automatically.",
      },
      {
        id: "scanned-signed",
        q: "What happens if I open a scanned or digitally signed PDF?",
        a: "Scanned image-only pages are detected automatically so you can place crisp vector overlay text on top without breaking the scan. Digitally signed /Sig ByteRange PDFs trigger an explicit upfront warning and default to saving a separate -edited.pdf copy so the signed original stays valid.",
      },
    ],
  },
  {
    title: "Privacy & Browser Extension",
    items: [
      {
        id: "zero-uploads",
        q: "Does PDFJutsu upload my PDF anywhere?",
        a: "Never. Everything executes locally inside your browser tab or browser extension via PDFium and HarfBuzz WebAssembly. Open DevTools → Network while editing and saving — you will observe zero outbound PDF uploads, zero analytics, and zero telemetry.",
      },
      {
        id: "pricing",
        q: "Is PDFJutsu really free with no watermarks or accounts?",
        a: "Yes — $0, MIT-licensed core, zero signups, zero daily file limits, and zero watermarks across both the Web Studio and Browser Extension.",
      },
      {
        id: "browsers",
        q: "How does the Browser Extension work?",
        a: "Install the Manifest V3 extension in Chrome, Edge, or Firefox. Whenever you open a PDF in your browser or right-click any PDF link, you can launch it straight into PDFJutsu Studio and edit it in place — completely offline.",
      },
    ],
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
      {/* Sticky 2-Column Grouped FAQ with Animate UI Spring Accordion */}
      <section
        id="faq"
        className={`${wrap} grid gap-12 py-28 sm:py-40 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}
      >
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-sm font-medium text-vermilion">Questions</p>
          <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Straight answers.
          </h2>
          <p className="mt-4 max-w-sm text-base leading-7 text-mist">
            No hidden cloud conversion, no silent font switches, and no paywalls after you finish editing.
          </p>
        </div>

        <div className="space-y-10">
          {FAQ_GROUPS.map((group, groupIdx) => (
            <div key={group.title}>
              <h3 className="border-b border-white/15 pb-3 text-lg font-semibold text-vermilion">
                {group.title}
              </h3>

              <Accordion
                type="single"
                collapsible
                defaultValue={groupIdx === 0 ? group.items[0].id : undefined}
                className="w-full"
              >
                {group.items.map((item) => (
                  <AccordionItem
                    key={item.id}
                    value={item.id}
                    className="border-b border-white/10"
                  >
                    <AccordionTrigger className="cursor-pointer py-5 text-base font-medium text-paper hover:text-vermilion hover:no-underline sm:text-lg [&>svg]:size-5 [&>svg]:text-mist [&[data-state=open]>svg]:text-vermilion">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 pr-6 text-sm leading-7 text-mist/85 sm:text-base">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))}
        </div>
      </section>

      {/* Bold Full-Bleed Hanko Vermilion Closing CTA Banner */}
      <section className={`${wrap} pb-24 pt-6 sm:pb-36 sm:pt-10`}>
        <div className="rounded-[2rem] bg-vermilion px-6 py-20 text-center text-ink sm:py-28">
          <h2 className="mx-auto max-w-3xl text-4xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
            Fix the typo. Keep the font. Never upload.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-ink/80 sm:text-lg">
            Start editing locally inside your browser right now, or add the {browserLabel} extension to edit any PDF you open online.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                onNavigate("/app");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-9 text-base font-semibold text-paper transition-colors hover:bg-ink/85 sm:text-lg"
            >
              <span>Open Web Studio</span>
              <Icon icon={arrowUpRightIcon} className="size-4.5" aria-hidden="true" />
            </button>
            <a
              href={`/download?browser=${browser}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/download?browser=${browser}`);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-12 items-center gap-2 px-4 text-base font-semibold text-ink hover:underline"
            >
              <BrowserIcon browser={browser} className="size-4" />
              <span>Add Extension for {browserLabel}, Edge &amp; Firefox</span>
              <Icon icon={arrowRightIcon} className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
