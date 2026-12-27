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
        q: "Why do other PDF editors change the font?",
        a: "Most PDFs only embed characters already in the file. When you type a missing glyph, typical editors silently switch to Arial — PDFJutsu checks the embedded cmap first and shows the exact match transparently.",
      },
      {
        id: "rtl-urdu",
        q: "Are Urdu, Arabic, Hindi, and Chinese supported yet?",
        a: "Not yet — editing non-Latin scripts and fragmented multi-object lines is intentionally disabled right now so your PDF is never damaged with missing-glyph boxes or overlapping text. Latin comes first, followed by Urdu & Arabic, Hindi, and Chinese once each passes pixel and text tests.",
      },
      {
        id: "custom-font",
        q: "Can I use my own .ttf or .otf font?",
        a: "Yes — drop any local .ttf/.otf file in the Font Inspector, or grant Local Font Access in supported browsers.",
      },
      {
        id: "scanned-signed",
        q: "What about scanned or signed PDFs?",
        a: "Scanned pages unlock clean vector overlay text. Signed /Sig PDFs warn upfront and save to a separate -edited.pdf copy.",
      },
    ],
  },
  {
    title: "Privacy & Extension",
    items: [
      {
        id: "zero-uploads",
        q: "Does PDFJutsu upload my PDF anywhere?",
        a: "Never. Everything runs locally in your browser tab or extension via WebAssembly — zero outbound PDF uploads.",
      },
      {
        id: "pricing",
        q: "Is it really free with no watermarks?",
        a: "Yes — $0, MIT-licensed core, zero signups, zero daily caps, and zero watermarks.",
      },
      {
        id: "browsers",
        q: "How does the browser extension work?",
        a: "Install it in Chrome, Edge, or Firefox. Open any PDF in your browser and click once to edit it in place offline.",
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
            Edit locally. Verify every edit. Never upload.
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
