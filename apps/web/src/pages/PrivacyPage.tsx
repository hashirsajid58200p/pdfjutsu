import React from "react";
import { Icon } from "@iconify/react/offline";
import checkIcon from "@iconify-icons/lucide/check";
import shieldCheckIcon from "@iconify-icons/lucide/shield-check";
import { wrap } from "@/components/SiteChrome";

export const PrivacyPage: React.FC = () => {
  return (
    <article className={`${wrap} max-w-3xl py-16 sm:py-24`}>
      <p className="text-sm font-medium text-vermilion">Zero uploads · Zero telemetry</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-paper sm:text-5xl">
        Privacy Policy
      </h1>
      <p className="mt-3 font-mono text-xs text-slate">
        Effective Date: December 26, 2026 · Developer: Hashir Sajid
      </p>

      <div className="mt-8 flex items-start gap-4 rounded-2xl border border-jade/30 bg-jade/[0.06] p-5 sm:p-6">
        <Icon
          icon={shieldCheckIcon}
          className="mt-0.5 size-6 shrink-0 text-jade"
          aria-hidden="true"
        />
        <p className="text-sm leading-6 text-paper/95 sm:text-base sm:leading-7">
          <strong className="font-semibold text-paper">
            PDFJutsu collects zero user data and uploads zero PDF files.
          </strong>{" "}
          Every PDF inspection, font match, HarfBuzz RTL shaping pass, pixel diff check, and file save runs 100% locally on your own computer.
        </p>
      </div>

      <section className="mt-10 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-paper sm:text-2xl">
          What we never collect
        </h2>
        <ul className="space-y-3 text-sm leading-6 text-mist sm:text-base">
          {[
            "PDF contents, document filenames, embedded fonts, images, or digital signatures",
            "User accounts, email addresses, IP addresses, or device fingerprints",
            "Usage analytics, telemetry beacons, advertising pixels, or crash reports",
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <Icon icon={checkIcon} className="mt-1 size-4 shrink-0 text-vermilion" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold tracking-tight text-paper sm:text-2xl">
          Local-only storage
        </h2>
        <p className="text-sm leading-7 text-mist sm:text-base">
          Optional work-in-progress drafts and light/dark studio preferences are saved strictly on your own device (browser IndexedDB/OPFS or native desktop app data folder). Clearing site data or uninstalling removes them immediately.
        </p>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold tracking-tight text-paper sm:text-2xl">
          Verify it yourself
        </h2>
        <p className="text-sm leading-7 text-mist sm:text-base">
          Open DevTools → Network while using PDFJutsu Web Studio, or inspect the open-source MIT codebase directly. Zero PDF bytes ever leave your machine.
        </p>
      </section>
    </article>
  );
};
