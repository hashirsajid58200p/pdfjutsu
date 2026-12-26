import React from "react";
import { Icon } from "@iconify/react/offline";
import arrowLeftIcon from "@iconify-icons/lucide/arrow-left";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import checkCircle2Icon from "@iconify-icons/lucide/check-circle-2";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/animate-ui/components/radix/accordion";
import { wrap } from "@/components/SiteChrome";
import type { SeoPageConfig } from "@/data/seoPages";

export interface SeoLandingPageProps {
  page: SeoPageConfig;
  onNavigate: (path: string) => void;
}

export const SeoLandingPage: React.FC<SeoLandingPageProps> = ({ page, onNavigate }) => {
  return (
    <article className={`${wrap} max-w-3xl py-16 sm:py-24`}>
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onNavigate("/");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-mist transition-colors hover:text-vermilion"
      >
        <Icon icon={arrowLeftIcon} className="size-3.5" aria-hidden="true" />
        <span>Back to PDFJutsu</span>
      </a>

      <header className="mt-6 border-b border-white/10 pb-8">
        <span className="inline-block rounded-full border border-vermilion/30 bg-vermilion/10 px-3 py-1 font-mono text-xs font-semibold text-vermilion">
          Technical Guide
        </span>
        <h1 className="mt-4 text-3xl font-semibold leading-[1.08] tracking-tight text-paper sm:text-5xl">
          {page.h1}
        </h1>
        <p className="mt-4 text-base leading-7 text-mist sm:text-lg">{page.lead}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/app")}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-vermilion px-7 text-sm font-semibold text-ink transition-colors hover:bg-paper"
          >
            <span>Open Web Studio</span>
            <Icon icon={arrowUpRightIcon} className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/download")}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 text-sm font-semibold text-paper transition-colors hover:border-vermilion/50 hover:text-vermilion"
          >
            <span>Get Browser Extension</span>
          </button>
        </div>
      </header>

      <div className="mt-10 space-y-10">
        {page.sections.map((sec) => (
          <section key={sec.heading} className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight text-paper sm:text-2xl">
              {sec.heading}
            </h2>
            <p className="text-sm leading-7 text-mist/90 sm:text-base">{sec.body}</p>
            {sec.bullets && (
              <ul className="mt-4 space-y-2.5 rounded-2xl border border-white/10 bg-[#121216] p-5">
                {sec.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm leading-6 text-paper/90">
                    <Icon
                      icon={checkCircle2Icon}
                      className="mt-1 size-4 shrink-0 text-jade"
                      aria-hidden="true"
                    />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {page.faqs.length > 0 && (
          <section className="border-t border-white/10 pt-8">
            <h2 className="text-xl font-semibold tracking-tight text-paper sm:text-2xl">
              Questions &amp; answers
            </h2>
            <Accordion
              type="single"
              collapsible
              defaultValue="faq-0"
              className="mt-4 w-full"
            >
              {page.faqs.map((faq, i) => (
                <AccordionItem
                  key={faq.q}
                  value={`faq-${i}`}
                  className="border-b border-white/10"
                >
                  <AccordionTrigger className="cursor-pointer py-4 text-base font-medium text-paper hover:text-vermilion hover:no-underline [&>svg]:size-5 [&>svg]:text-mist [&[data-state=open]>svg]:text-vermilion">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-sm leading-7 text-mist/85 sm:text-base">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        )}
      </div>
    </article>
  );
};
