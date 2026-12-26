import React from "react";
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
    <article className={`${wrap} max-w-2xl py-14 sm:py-20`}>
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onNavigate("/");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="text-xs font-medium text-muted hover:text-ink"
      >
        ← PDFJutsu
      </a>

      <header className="mt-5 border-b border-rule pb-8">
        <h1 className="text-3xl font-semibold leading-[1.1] tracking-[-0.035em] text-ink sm:text-4xl">
          {page.h1}
        </h1>
        <p className="mt-4 text-base leading-7 text-graphite">{page.lead}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/app")}
            className="inline-flex h-10 cursor-pointer items-center rounded-md bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-hanko"
          >
            Open Web Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/download")}
            className="inline-flex h-10 cursor-pointer items-center rounded-md border border-rule-strong bg-paper px-4 text-sm font-medium text-ink transition-colors hover:border-ink"
          >
            Browser Extension
          </button>
        </div>
      </header>

      <div className="mt-10 space-y-10">
        {page.sections.map((sec) => (
          <section key={sec.heading} className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight text-ink">{sec.heading}</h2>
            <p className="text-sm leading-7 text-graphite sm:text-base">{sec.body}</p>
            {sec.bullets && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {page.faqs.length > 0 && (
          <section className="border-t border-rule pt-8">
            <h2 className="text-xl font-semibold tracking-tight text-ink">Questions</h2>
            <Accordion type="single" collapsible defaultValue="faq-0" className="mt-3 w-full">
              {page.faqs.map((faq, i) => (
                <AccordionItem key={faq.q} value={`faq-${i}`} className="border-b border-rule">
                  <AccordionTrigger className="cursor-pointer py-4 text-left text-sm font-medium text-ink hover:text-hanko hover:no-underline sm:text-base [&>svg]:size-4 [&>svg]:text-muted">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-sm leading-6 text-graphite">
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
