import React from "react";
import { wrap } from "@/components/SiteChrome";

export const PrivacyPage: React.FC = () => {
  return (
    <article className={`${wrap} max-w-2xl py-14 sm:py-20`}>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 font-mono text-xs text-muted">
        Effective December 26, 2026 · Hashir Sajid
      </p>

      <div className="mt-8 border-l-2 border-hanko pl-4 text-sm leading-7 text-ink sm:text-base">
        <strong>PDFJutsu collects zero user data and uploads zero PDF files.</strong> Every PDF edit, font inspection, Urdu/Arabic shaping pass, visual diff, and save runs locally inside your browser.
      </div>

      <section className="mt-10 space-y-3 border-t border-rule pt-8">
        <h2 className="text-lg font-semibold text-ink">What is never collected</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-graphite">
          <li>PDF contents, filenames, embedded fonts, images, or digital signatures</li>
          <li>Accounts, email addresses, IP addresses, or device identifiers</li>
          <li>Analytics, telemetry beacons, or crash reports</li>
        </ul>
      </section>

      <section className="mt-8 space-y-3 border-t border-rule pt-8">
        <h2 className="text-lg font-semibold text-ink">Local-only storage</h2>
        <p className="text-sm leading-7 text-graphite">
          Work-in-progress drafts and studio theme preferences are stored only in your browser&apos;s local IndexedDB / OPFS storage. Clearing site data removes them immediately.
        </p>
      </section>
    </article>
  );
};
