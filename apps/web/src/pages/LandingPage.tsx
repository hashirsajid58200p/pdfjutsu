import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import textAaIcon from "@iconify-icons/ph/text-aa";
import slidersHorizontalIcon from "@iconify-icons/ph/sliders-horizontal";
import translateIcon from "@iconify-icons/ph/translate";
import uploadSimpleIcon from "@iconify-icons/ph/upload-simple";
import lockSimpleIcon from "@iconify-icons/ph/lock-simple";
import shieldCheckIcon from "@iconify-icons/ph/shield-check";
import eyeIcon from "@iconify-icons/ph/eye";
import checkCircleIcon from "@iconify-icons/ph/check-circle";
import globeIcon from "@iconify-icons/ph/globe";
import appleIcon from "@iconify-icons/fa6-brands/apple";
import windowsIcon from "@iconify-icons/fa6-brands/windows";
import linuxIcon from "@iconify-icons/fa6-brands/linux";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import edgeIcon from "@iconify-icons/fa6-brands/edge";
import firefoxIcon from "@iconify-icons/fa6-brands/firefox-browser";
import githubIcon from "@iconify-icons/fa6-brands/github";
import DotGrid from "../components/reactbits/DotGrid.js";
import BlurText from "../components/reactbits/BlurText.js";
import Magnet from "../components/reactbits/Magnet.js";
import ClickSpark from "../components/reactbits/ClickSpark.js";
import { RealShowcase } from "../components/RealShowcase.js";

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type DetectedOs = "macos" | "windows" | "linux";

function detectClientOs(): DetectedOs {
  if (typeof navigator === "undefined") return "windows";
  const ua = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "windows";
}

const OS_META: Record<DetectedOs, { label: string; icon: typeof appleIcon }> = {
  macos: { label: "Download for macOS", icon: appleIcon },
  windows: { label: "Download for Windows", icon: windowsIcon },
  linux: { label: "Download for Linux", icon: linuxIcon },
};

const STUDIO_SCREENS = [
  {
    id: "edit",
    label: "Edit in place",
    src: "/media/studio-edit.webp",
    caption: "Click any line directly on the PDF and edit with live font status.",
  },
  {
    id: "diff",
    label: "Before / After",
    src: "/media/studio-diff.webp",
    caption: "Drag across the page to verify untouched lines never shifted.",
  },
  {
    id: "inspector",
    label: "Fonts & pages",
    src: "/media/studio-inspector.webp",
    caption: "Inspect built-in fonts, upload your own font file, or reorder pages.",
  },
  {
    id: "rtl",
    label: "Urdu & Arabic",
    src: "/media/studio-rtl.webp",
    caption: "Right-to-left letters stay joined with mixed numbers in proper order.",
  },
  {
    id: "empty",
    label: "Clean start",
    src: "/media/studio-empty.webp",
    caption: "Drop any PDF or open a sample immediately — no account required.",
  },
] as const;

const HOME_FAQS = [
  {
    q: "Does PDFJutsu upload my PDF anywhere?",
    a: "No. Everything runs directly on your device inside the browser tab, extension, or desktop app. Your documents never touch an external server.",
  },
  {
    q: "Why do other editors change the font when I edit a PDF?",
    a: "Most PDFs only store the specific letters already used in the document. When you type a letter that wasn't stored, typical editors quietly switch the line to Arial or Times. PDFJutsu keeps the original font whenever possible and tells you clearly if a spacing-matched font is used.",
  },
  {
    q: "Does Urdu and Arabic text stay connected?",
    a: "Yes. Urdu and Arabic lines stay joined right-to-left while numbers and English words inside the same line keep their natural order.",
  },
  {
    q: "What happens if I open a scanned or signed PDF?",
    a: "Scanned image-only pages let you place clean text on top instead of breaking the scan. Signed PDFs warn you upfront and save a separate edited copy so your original signature stays intact.",
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [os, setOs] = useState<DetectedOs>("windows");
  const [activeScreen, setActiveScreen] = useState<(typeof STUDIO_SCREENS)[number]["id"]>("edit");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setOs(detectClientOs());
    const syncTheme = () => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "dark" || attr === "light") {
        setIsDark(attr === "dark");
      } else {
        setIsDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
      }
    };
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  const osCta = OS_META[os];
  const currentScreen = STUDIO_SCREENS.find((s) => s.id === activeScreen) ?? STUDIO_SCREENS[0];

  return (
    <ClickSpark sparkColor={isDark ? "#E84A3A" : "#C83223"} sparkSize={9} sparkRadius={16} sparkCount={7} duration={360}>
      {/* 1. Centered Precision Hero with Official React Bits DotGrid + Real Studio Showcase */}
      <section className="site-hero">
        <div className="hero-bg-layer" aria-hidden="true">
          <DotGrid
            dotSize={3.5}
            gap={26}
            baseColor={isDark ? "#2A2A32" : "#D6D3C9"}
            activeColor={isDark ? "#E84A3A" : "#C83223"}
            proximity={110}
            strength={0.4}
            opacity={isDark ? 0.55 : 0.72}
            intro={false}
          />
        </div>

        <div className="site-container hero-centered">
          <div className="hero-title-wrap">
            <h1 className="site-h1">
              <BlurText
                text="Edit PDFs without changing the font."
                delay={45}
                animateBy="words"
                direction="top"
                className="hero-blur-h1"
              />
            </h1>
          </div>

          <p className="site-lead hero-lead">
            Click any line directly on the page and type. Keep original fonts, spacing, and Urdu or Arabic layout intact — 100% offline on your device.
          </p>

          <div className="hero-actions">
            <Magnet padding={40} magnetStrength={5}>
              <button
                type="button"
                className="pj-btn pj-btn-primary hero-btn"
                onClick={() => onNavigate("/app")}
              >
                Open Web Studio
              </button>
            </Magnet>
            <button
              type="button"
              className="pj-btn hero-btn"
              onClick={() => onNavigate("/download")}
            >
              <Icon icon={osCta.icon} width={16} height={16} aria-hidden="true" />
              {osCta.label}
            </button>
          </div>

          <RealShowcase />

          {/* Clean Platform Compatibility Strip */}
          <div className="platform-strip" aria-label="Supported platforms">
            <span className="platform-strip-label">Works offline everywhere</span>
            <div className="platform-strip-pills">
              <span className="platform-pill">
                <Icon icon={globeIcon} width={15} height={15} aria-hidden="true" /> Web
              </span>
              <span className="platform-pill">
                <Icon icon={windowsIcon} width={14} height={14} aria-hidden="true" /> Windows
              </span>
              <span className="platform-pill">
                <Icon icon={appleIcon} width={15} height={15} aria-hidden="true" /> macOS
              </span>
              <span className="platform-pill">
                <Icon icon={linuxIcon} width={15} height={15} aria-hidden="true" /> Linux
              </span>
              <span className="platform-pill">
                <Icon icon={chromeIcon} width={15} height={15} aria-hidden="true" /> Chrome
              </span>
              <span className="platform-pill">
                <Icon icon={edgeIcon} width={15} height={15} aria-hidden="true" /> Edge
              </span>
              <span className="platform-pill">
                <Icon icon={firefoxIcon} width={15} height={15} aria-hidden="true" /> Firefox
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Editorial Split #1 — Honest Same-Font Editing */}
      <section className="site-section">
        <div className="site-container editorial-split">
          <div className="editorial-art">
            <img
              src="/brand/illustration-same-font.svg"
              width={640}
              height={480}
              alt="Illustration of same-font baseline alignment in PDFJutsu"
              loading="lazy"
            />
          </div>

          <div className="editorial-copy">
            <h2 className="site-h2">Built to keep your font</h2>
            <ul className="feature-rows">
              <li>
                <span className="feature-icon">
                  <Icon icon={textAaIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Original font first</strong>
                  <p>Reuses the PDF&apos;s built-in font or matches fonts installed on your computer.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={eyeIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Never hides a font swap</strong>
                  <p>Always shows the exact font status next to the line you are editing.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={translateIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Urdu &amp; Arabic stay joined</strong>
                  <p>Right-to-left script shapes naturally alongside inline numbers and English.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={uploadSimpleIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Drop your own font anytime</strong>
                  <p>Add any local .ttf or .otf file in one click when you need a custom brand font.</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Editorial Split #2 — Private on Your Device */}
      <section className="site-section site-section-alt">
        <div className="site-container editorial-split editorial-split-reverse">
          <div className="editorial-copy">
            <h2 className="site-h2">Private on your device</h2>
            <ul className="feature-rows">
              <li>
                <span className="feature-icon">
                  <Icon icon={lockSimpleIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Zero cloud uploads</strong>
                  <p>Invoices, contracts, and forms stay on your computer from open to save.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={slidersHorizontalIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Built-in Before / After proof</strong>
                  <p>Slide across the page before saving to verify nothing outside your edit moved.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={shieldCheckIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>Signed PDFs stay safe</strong>
                  <p>Detects digital signatures automatically and saves edits to a separate copy.</p>
                </div>
              </li>
              <li>
                <span className="feature-icon">
                  <Icon icon={checkCircleIcon} width={18} height={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>No accounts, no watermarks</strong>
                  <p>Open a file, fix the typo, and save a clean PDF in seconds.</p>
                </div>
              </li>
            </ul>

            <div className="inline-guide-links">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/privacy");
                }}
              >
                Privacy policy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/why-does-the-font-change-when-i-edit-a-pdf"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/why-does-the-font-change-when-i-edit-a-pdf");
                }}
              >
                Why PDF fonts change
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/offline-pdf-editor"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/offline-pdf-editor");
                }}
              >
                Offline verification
              </a>
            </div>
          </div>

          <div className="editorial-art">
            <img
              src="/brand/illustration-offline-vault.svg"
              width={640}
              height={480}
              alt="Illustration of PDFJutsu keeping documents locked offline on your device"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* 4. Real Captured Studio Screens Switcher */}
      <section className="site-section">
        <div className="site-container" style={{ textAlign: "center" }}>
          <h2 className="site-h2">Simple inside, too</h2>
          <p className="site-lead" style={{ margin: "6px auto 22px" }}>
            Click through real screens from PDFJutsu Studio.
          </p>

          <div className="showcase-tabs" role="tablist" aria-label="Studio screens" style={{ marginBottom: 20 }}>
            {STUDIO_SCREENS.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={activeScreen === s.id}
                className={`showcase-tab ${activeScreen === s.id ? "is-active" : ""}`}
                onClick={() => setActiveScreen(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="studio-gallery-frame">
            <img
              src={currentScreen.src}
              alt={currentScreen.caption}
              width={1280}
              height={800}
            />
          </div>
          <p className="compare-caption" style={{ marginTop: 14 }}>
            {currentScreen.caption}
          </p>
        </div>
      </section>

      {/* 5. Minimal Human FAQ */}
      <section className="site-section">
        <div className="site-container" style={{ maxWidth: 780 }}>
          <h2 className="site-h2" style={{ textAlign: "center", marginBottom: 24 }}>
            Questions
          </h2>
          <div className="faq-list">
            {HOME_FAQS.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Clean Closing CTA */}
      <section className="site-section" style={{ borderBottom: 0 }}>
        <div className="site-container" style={{ textAlign: "center", maxWidth: 640 }}>
          <h2 className="site-h2" style={{ fontSize: "clamp(1.7rem, 3.2vw, 2.35rem)" }}>
            Fix the typo. Keep the layout.
          </h2>
          <p className="site-lead" style={{ margin: "10px auto 24px" }}>
            Works offline in your browser, browser extension, or native desktop app.
          </p>
          <div className="hero-actions" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="pj-btn pj-btn-primary hero-btn"
              onClick={() => onNavigate("/app")}
            >
              Open Web Studio
            </button>
            <a
              href="https://github.com/hashirsajid58200p/pdfjutsu"
              target="_blank"
              rel="noreferrer"
              className="pj-btn hero-btn"
              style={{ textDecoration: "none" }}
            >
              <Icon icon={githubIcon} width={16} height={16} aria-hidden="true" />
              GitHub
            </a>
          </div>
        </div>
      </section>
    </ClickSpark>
  );
};
