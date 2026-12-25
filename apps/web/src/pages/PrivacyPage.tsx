import React from "react";
import { ShieldCheck } from "lucide-react";

export const PrivacyPage: React.FC = () => {
  return (
    <article className="site-section" style={{ borderBottom: 0 }}>
      <div className="site-container" style={{ maxWidth: 800, display: "flex", flexDirection: "column", gap: 20 }}>
        <h1 className="site-h1" style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.5rem)" }}>
          Privacy Policy — PDFJutsu
        </h1>
        <p className="site-lead" style={{ marginTop: 0 }}>
          Effective Date: December 25, 2026 · Developer: Hashir Sajid
        </p>

        <div
          style={{
            padding: 18,
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border-strong)",
            background: "var(--bg-surface)",
            display: "flex",
            gap: 12,
            alignItems: "flex-start",
          }}
        >
          <ShieldCheck size={20} style={{ color: "var(--status-exact)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <p style={{ margin: 0, lineHeight: 1.6 }}>
            <strong>PDFJutsu collects zero user data and uploads zero PDF files.</strong> Every PDF inspection, text edit, HarfBuzz RTL shaping pass, pixel-diff calculation, and file save runs 100% locally on your own computer.
          </p>
        </div>

        <h2 className="site-h2" style={{ fontSize: "1.25rem", marginTop: 8 }}>What we never collect</h2>
        <ul style={{ margin: 0, paddingLeft: 20, color: "var(--text-secondary)", lineHeight: 1.7 }}>
          <li>PDF contents, document filenames, fonts, images, or digital signatures</li>
          <li>Accounts, email addresses, IP addresses, or device fingerprints</li>
          <li>Usage analytics, telemetry beacons, or crash reports</li>
        </ul>

        <h2 className="site-h2" style={{ fontSize: "1.25rem", marginTop: 8 }}>Local-only storage</h2>
        <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.65 }}>
          Optional crash-safe work-in-progress drafts and theme preferences are stored strictly inside your own browser&apos;s IndexedDB/localStorage or local desktop app directory. Clearing site data or uninstalling removes them immediately.
        </p>
      </div>
    </article>
  );
};
