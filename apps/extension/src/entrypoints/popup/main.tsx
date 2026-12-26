import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { Icon } from "@iconify/react";
import fileTextIcon from "@iconify-icons/ph/file-text";
import folderOpenIcon from "@iconify-icons/ph/folder-open";
import lockSimpleIcon from "@iconify-icons/ph/lock-simple";
import arrowSquareOutIcon from "@iconify-icons/ph/arrow-square-out";
import { LocalDraftStorageAdapter } from "@pdfjutsu/engine";
import "@pdfjutsu/ui/styles.css";

const storage = new LocalDraftStorageAdapter();

function PopupApp() {
  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Array<{ docId: string; meta: Record<string, unknown> }>>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const url = tabs[0]?.url || "";
        if (active && /^https?:|^file:/i.test(url) && /\.pdf(\?|#|$)/i.test(url)) {
          setActivePdfUrl(url);
        }
      } catch {
        // Ignore restricted browser pages (chrome://, about:, etc.)
      }
      const list = await storage.listDrafts().catch(() => []);
      if (active) setDrafts(list);
    })();
    return () => {
      active = false;
    };
  }, []);

  const launchStudio = (params?: string) => {
    try {
      const base = browser.runtime.getURL("/studio.html");
      void browser.tabs.create({ url: params ? `${base}?${params}` : base });
      window.close();
    } catch {
      // Ignore invalidated extension context on reload
    }
  };

  return (
    <div
      style={{
        width: 350,
        maxHeight: 480,
        overflow: "hidden",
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
          <img src="/icons/icon-32.png" width={24} height={24} alt="PDFJutsu" style={{ borderRadius: 6 }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.02rem", letterSpacing: "-0.025em" }}>
            PDF<span style={{ color: "var(--accent)" }}>Jutsu</span>
          </strong>
        </div>
        <span className="pj-badge pj-badge-exact" style={{ fontSize: "0.7rem", padding: "3px 8px" }}>
          <Icon icon={lockSimpleIcon} width={11} height={11} aria-hidden="true" />
          Offline
        </span>
      </header>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 12px",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-hairline)",
        }}
      >
        <img
          src="/brand/mascot-welcome.png"
          width={48}
          height={48}
          alt=""
          aria-hidden="true"
          style={{ flexShrink: 0, objectFit: "contain" }}
        />
        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
          Edit PDF text in place without changing its font or spacing. Nothing ever leaves your device.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button
          type="button"
          className="pj-btn pj-btn-primary"
          style={{ minHeight: 40, width: "100%", fontWeight: 600 }}
          onClick={() => launchStudio()}
        >
          <Icon icon={folderOpenIcon} width={16} height={16} aria-hidden="true" />
          Open PDF in Studio
        </button>

        {activePdfUrl && (
          <button
            type="button"
            className="pj-btn"
            style={{ minHeight: 38, width: "100%" }}
            onClick={() => launchStudio(`sourceUrl=${encodeURIComponent(activePdfUrl)}`)}
          >
            <Icon icon={arrowSquareOutIcon} width={15} height={15} aria-hidden="true" />
            Edit this tab&apos;s PDF
          </button>
        )}
      </div>

      {drafts.length > 0 && (
        <section style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)" }}>
            Recent drafts on this device
          </span>
          {drafts.slice(0, 3).map((d) => (
            <button
              key={d.docId}
              type="button"
              className="pj-btn pj-btn-ghost"
              style={{ justifyContent: "flex-start", padding: "4px 6px", minHeight: 32 }}
              onClick={() => launchStudio(`draft=${encodeURIComponent(d.docId)}`)}
            >
              <Icon icon={fileTextIcon} width={14} height={14} aria-hidden="true" />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {String(d.meta.fileName || "Saved Draft.pdf")}
              </span>
            </button>
          ))}
        </section>
      )}

      <footer style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: 8, display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--text-muted)" }}>
        <span className="pj-mono">Alt+Shift+P</span>
        <span>Zero uploads · Zero tracking</span>
      </footer>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<PopupApp />);
}
