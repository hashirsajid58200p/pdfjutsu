import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { FileText, FolderOpen, Lock, ExternalLink } from "lucide-react";
import { LocalDraftStorageAdapter } from "@pdfjutsu/engine";
import "@pdfjutsu/ui/styles.css";

const storage = new LocalDraftStorageAdapter();

function PopupApp() {
  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Array<{ docId: string; meta: Record<string, unknown> }>>([]);

  useEffect(() => {
    void (async () => {
      try {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const url = tabs[0]?.url || "";
        if (/\.pdf(\?|#|$)/i.test(url)) {
          setActivePdfUrl(url);
        }
      } catch {
        // Ignore restricted tab URLs
      }
      const list = await storage.listDrafts().catch(() => []);
      setDrafts(list);
    })();
  }, []);

  const launchStudio = (params?: string) => {
    const base = browser.runtime.getURL("/studio.html");
    void browser.tabs.create({ url: params ? `${base}?${params}` : base });
    window.close();
  };

  return (
    <div
      style={{
        width: 340,
        padding: 16,
        background: "var(--bg-canvas)",
        color: "var(--text-primary)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img src="/icons/icon-32.png" width={24} height={24} alt="PDFJutsu icon" style={{ borderRadius: 5 }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "1rem", letterSpacing: "-0.02em" }}>
            PDF<span style={{ color: "var(--accent)" }}>Jutsu</span>
          </strong>
        </div>
        <span className="pj-badge pj-badge-exact" style={{ fontSize: "0.7rem" }}>
          <Lock size={11} aria-hidden="true" />
          100% Offline
        </span>
      </header>

      <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
        Edit PDF text in place while keeping original fonts, spacing, and Urdu/Arabic RTL intact. Zero cloud uploads.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button
          type="button"
          className="pj-btn pj-btn-primary"
          style={{ minHeight: 40, width: "100%" }}
          onClick={() => launchStudio()}
        >
          <FolderOpen size={15} aria-hidden="true" />
          Open Local PDF in Studio
        </button>

        {activePdfUrl && (
          <button
            type="button"
            className="pj-btn"
            style={{ minHeight: 38, width: "100%" }}
            onClick={() => launchStudio(`sourceUrl=${encodeURIComponent(activePdfUrl)}`)}
          >
            <ExternalLink size={14} aria-hidden="true" />
            Edit Current Tab PDF
          </button>
        )}
      </div>

      {drafts.length > 0 && (
        <section style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="pj-mono" style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
            RECENT LOCAL DRAFTS
          </span>
          {drafts.slice(0, 3).map((d) => (
            <button
              key={d.docId}
              type="button"
              className="pj-btn pj-btn-ghost"
              style={{ justifyContent: "flex-start", padding: "4px 6px", minHeight: 32 }}
              onClick={() => launchStudio(`draft=${encodeURIComponent(d.docId)}`)}
            >
              <FileText size={14} aria-hidden="true" />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {String(d.meta.fileName || "Saved Draft.pdf")}
              </span>
            </button>
          ))}
        </section>
      )}

      <footer style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: 8, display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--text-muted)" }}>
        <span className="pj-mono">Alt+Shift+P</span>
        <span>Zero tracking · MV3</span>
      </footer>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<PopupApp />);
}
