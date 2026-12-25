import React from "react";
import { Check, Globe, Laptop, Puzzle, ShieldCheck, X } from "lucide-react";
import { InteractiveHeroDemo } from "../components/InteractiveHeroDemo.js";

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const FONT_TIERS = [
  {
    tier: "TIER 1",
    name: "Embedded PDF Font",
    detail: "Used directly in place whenever every character you type exists inside the PDF's embedded font.",
  },
  {
    tier: "TIER 2",
    name: "Local OS Font",
    detail: "Matches fonts already installed on Windows, macOS, or Linux via native Rust font scanning (Desktop) or Local Font Access API.",
  },
  {
    tier: "TIER 3",
    name: "Offline Cached Open Font",
    detail: "Reuses open-source families stored locally in IndexedDB/OPFS on your device with zero uploads.",
  },
  {
    tier: "TIER 4",
    name: "Metric-Compatible Free Font",
    detail: "Matches exact character advance widths (Liberation Sans/Serif/Mono, Noto Naskh/Nastaliq) so layout never shifts.",
  },
  {
    tier: "TIER 5",
    name: "Your Own .ttf / .otf File",
    detail: "Drop any custom brand font directly into the inspector for instant exact rendering — stays strictly on your machine.",
  },
];

const COMPARISON_ROWS = [
  { name: "PDFJutsu", free: "Yes (Core Free)", font: "Honest 5-Tier Badge", rtl: "HarfBuzz + BiDi", offline: "100% On-Device", diff: "Built-In Split Diff", highlight: true },
  { name: "Adobe Acrobat Pro", free: "Paid Subscription", font: "Silent Fallback", rtl: "Often Broken / Reversed", offline: "Desktop Only", diff: "Paid Add-On" },
  { name: "Sejda", free: "3 Tasks/Day Limit", font: "Cloud Substitute", rtl: "Limited", offline: "Cloud Upload Default", diff: "No" },
  { name: "Foxit PDF Editor", free: "Paid License", font: "Silent Fallback", rtl: "Partial", offline: "Desktop Only", diff: "Paid" },
  { name: "iLovePDF / Smallpdf", free: "Paywalled Edit", font: "Whiteout / Overlay", rtl: "Broken Joining", offline: "Cloud Upload Required", diff: "No" },
  { name: "PDFgear", free: "Free Closed", font: "Silent Fallback", rtl: "Partial", offline: "Desktop Only", diff: "No" },
];

const HOME_FAQS = [
  {
    q: "Does PDFJutsu upload my PDF files to a cloud server?",
    a: "Never. PDFJutsu executes PDFium WebAssembly and HarfBuzz WebAssembly directly inside your browser, extension, or native Desktop app. Open DevTools Network tab to confirm zero outbound file requests.",
  },
  {
    q: "Why does the font change when I edit a PDF in other editors?",
    a: "Most PDFs embed only a subset of glyphs originally used in the file. When you type a missing character, other editors silently swap the line to Arial or Helvetica. PDFJutsu checks embedded glyph coverage first and shows exact font tier status transparently.",
  },
  {
    q: "Does PDFJutsu fix broken or reversed Urdu and Arabic text?",
    a: "Yes. PDFJutsu runs HarfBuzz OpenType shaping and Unicode UAX #9 BiDi locally so cursive Urdu & Arabic letters join properly, Lam-Alef ligatures stay intact, and inline English/digits stay in natural left-to-right order.",
  },
  {
    q: "What happens if I open a scanned or digitally signed PDF?",
    a: "Scanned image-only pages are detected automatically and offered honest overlay text mode (local OCR is planned for Phase 11+). Digitally signed PDFs display a clear warning and default to saving a separate edited copy so the signed original is never overwritten.",
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  return (
    <>
      {/* 1. Asymmetric Precision Hero + Real Interactive Demo */}
      <section className="site-hero">
        <div className="site-container site-hero-grid">
          <div>
            <h1 className="site-h1">
              Edit PDF without changing font or format — free &amp; 100% offline.
            </h1>
            <p className="site-lead">
              Click any text line directly on the page and type in place. PDFJutsu preserves embedded fonts, spacing, vector shapes, and connected Urdu/Arabic RTL script — with zero cloud uploads and zero silent font swaps.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap" }}>
              <button
                type="button"
                className="pj-btn pj-btn-primary"
                style={{ minHeight: 44, padding: "0 20px", fontSize: "0.94rem" }}
                onClick={() => onNavigate("/app")}
              >
                Open Offline Web Studio
              </button>
              <button
                type="button"
                className="pj-btn"
                style={{ minHeight: 44, padding: "0 18px", fontSize: "0.94rem" }}
                onClick={() => onNavigate("/download")}
              >
                Desktop &amp; Browser Extension
              </button>
            </div>
            <p className="pj-mono" style={{ marginTop: 14, fontSize: "0.78rem", color: "var(--text-muted)" }}>
              Zero signups · Zero watermarks · Windows, macOS, Linux, Chrome, Edge &amp; Firefox
            </p>
          </div>

          <InteractiveHeroDemo onLaunchStudio={() => onNavigate("/app")} />
        </div>
      </section>

      {/* 2. Honest 5-Tier Font Order */}
      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">Never silently substitutes a font</h2>
          <p className="site-lead" style={{ marginTop: 0, marginBottom: 24 }}>
            Whenever Tier 1 embedded glyphs cannot cover a newly typed character, PDFJutsu follows a strict five-tier resolution ladder and shows the exact <code className="pj-mono">Original -&gt; Active Font</code> badge next to your cursor.
          </p>
          <div className="tier-list">
            {FONT_TIERS.map((t) => (
              <div key={t.tier} className="tier-row">
                <span className="pj-mono" style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--accent)" }}>
                  {t.tier}
                </span>
                <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.98rem" }}>{t.name}</strong>
                <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.55 }}>{t.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Factual Comparison Table */}
      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">How PDFJutsu compares honestly</h2>
          <p className="site-lead" style={{ marginTop: 0, marginBottom: 24 }}>
            Built specifically to fix the four places where existing PDF editors frustrate everyday users: silent font swaps, broken RTL scripts, cloud upload privacy risks, and paywalled text edits.
          </p>
          <div className="table-scroll">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Editor</th>
                  <th>Core Text Editing</th>
                  <th>Font Handling</th>
                  <th>Urdu / Arabic RTL</th>
                  <th>Privacy / Offline</th>
                  <th>Before / After Proof</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.name} className={row.highlight ? "compare-highlight" : undefined}>
                    <td style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}>{row.name}</td>
                    <td>{row.free}</td>
                    <td>{row.font}</td>
                    <td>{row.rtl}</td>
                    <td>{row.offline}</td>
                    <td>{row.diff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. Cross-Platform Strip */}
      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">One local engine across Web, Extension, and Desktop</h2>
          <p className="site-lead" style={{ marginTop: 0, marginBottom: 24 }}>
            Use the instant zero-install Web Studio, edit browser PDFs directly with the MV3 Extension, or install the native Desktop app to unlock full local OS system font discovery.
          </p>
          <div className="platform-grid">
            <article className="platform-card">
              <Globe size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
              <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.1rem" }}>Web Studio</h3>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
                Runs PDFium + HarfBuzz WebAssembly directly in your tab. Try bundled Invoice, Business Memo, and Urdu RTL samples immediately.
              </p>
              <button type="button" className="pj-btn pj-btn-primary" onClick={() => onNavigate("/app")}>
                Launch /app
              </button>
            </article>

            <article className="platform-card">
              <Puzzle size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
              <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.1rem" }}>Browser Extension</h3>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
                Chrome, Edge, and Firefox Manifest V3. Right-click any PDF link or open local files straight into an offline full-tab workspace.
              </p>
              <button type="button" className="pj-btn" onClick={() => onNavigate("/download")}>
                Extension Builds
              </button>
            </article>

            <article className="platform-card">
              <Laptop size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
              <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.1rem" }}>Desktop App (Win / Mac / Linux)</h3>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.55, flex: 1 }}>
                Tauri v2 + Rust native core scans every installed OS font for Tier 2 exact font matching and writes atomic crash-safe saves.
              </p>
              <button type="button" className="pj-btn" onClick={() => onNavigate("/download")}>
                Desktop Downloads
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Accessible Native FAQ */}
      <section className="site-section" style={{ borderBottom: 0 }}>
        <div className="site-container" style={{ maxWidth: 840 }}>
          <h2 className="site-h2">Frequently asked questions</h2>
          <div className="faq-list">
            {HOME_FAQS.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>

          <div
            style={{
              marginTop: 40,
              padding: "24px 24px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-surface)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.1rem", display: "flex", alignItems: "center", gap: 8 }}>
                <ShieldCheck size={18} style={{ color: "var(--status-exact)" }} aria-hidden="true" />
                Ready to edit a PDF without losing its font?
              </strong>
              <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                Zero signups, zero watermarks, zero cloud uploads.
              </p>
            </div>
            <button
              type="button"
              className="pj-btn pj-btn-primary"
              style={{ minHeight: 42, padding: "0 18px" }}
              onClick={() => onNavigate("/app")}
            >
              Open Offline Studio
            </button>
          </div>
        </div>
      </section>
    </>
  );
};

// Re-export unused icons check guard
export const _ICON_REFS = { Check, X };
