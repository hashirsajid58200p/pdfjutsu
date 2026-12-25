import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";

export interface InteractiveHeroDemoProps {
  onLaunchStudio: () => void;
}

export const InteractiveHeroDemo: React.FC<InteractiveHeroDemoProps> = ({ onLaunchStudio }) => {
  const [scenario, setScenario] = useState<"invoice" | "urdu">("invoice");
  const [editorMode, setEditorMode] = useState<"pdfjutsu" | "other">("pdfjutsu");
  const [invoiceTotal, setInvoiceTotal] = useState("$2,850.00");
  const [urduLine, setUrduLine] = useState("کل قابل ادا رقم: PKR 68,000 — تاریخ: 25 دسمبر 2026");

  const brokenUrdu = Array.from(urduLine).reverse().join(" ");

  return (
    <div className="demo-window" data-testid="hero-interactive-demo">
      <div className="demo-chrome">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={scenario === "invoice"}
            onClick={() => setScenario("invoice")}
            style={{
              minHeight: 30,
              fontSize: "0.76rem",
              background: scenario === "invoice" ? "var(--bg-surface)" : "transparent",
              borderColor: scenario === "invoice" ? "var(--border-strong)" : "transparent",
            }}
          >
            Invoice (Subset Font)
          </button>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={scenario === "urdu"}
            onClick={() => setScenario("urdu")}
            style={{
              minHeight: 30,
              fontSize: "0.76rem",
              background: scenario === "urdu" ? "var(--bg-surface)" : "transparent",
              borderColor: scenario === "urdu" ? "var(--border-strong)" : "transparent",
            }}
          >
            Urdu / Arabic RTL
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={editorMode === "pdfjutsu"}
            onClick={() => setEditorMode("pdfjutsu")}
            style={{
              minHeight: 30,
              fontSize: "0.75rem",
              background: editorMode === "pdfjutsu" ? "var(--accent)" : "var(--bg-surface)",
              color: editorMode === "pdfjutsu" ? "var(--accent-on)" : "var(--text-primary)",
              borderColor: editorMode === "pdfjutsu" ? "var(--accent)" : "var(--border-hairline)",
            }}
          >
            PDFJutsu
          </button>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={editorMode === "other"}
            onClick={() => setEditorMode("other")}
            style={{
              minHeight: 30,
              fontSize: "0.75rem",
              background: editorMode === "other" ? "var(--bg-hover)" : "var(--bg-surface)",
            }}
          >
            Typical Editor
          </button>
        </div>
      </div>

      {/* Live Document Sheet Preview */}
      <div className="demo-sheet">
        {scenario === "invoice" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.2rem", letterSpacing: "-0.02em" }}>
                INVOICE
              </strong>
              <span className="pj-mono" style={{ fontSize: "0.75rem", color: "#52525b" }}>
                INV-2026-0418 · Dec 25, 2026
              </span>
            </div>

            <div style={{ borderTop: "1px solid #e4e4e7", paddingTop: 10, fontSize: "0.84rem", color: "#27272a", display: "flex", justifyContent: "space-between" }}>
              <span>UI Design Audit &amp; Layout Review</span>
              <span className="pj-mono">$1,440.00</span>
            </div>
            <div style={{ borderBottom: "1px solid #e4e4e7", paddingBottom: 10, fontSize: "0.84rem", color: "#27272a", display: "flex", justifyContent: "space-between" }}>
              <span>Desktop Packaging Setup</span>
              <span className="pj-mono">$960.00</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 4 }}>
              <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Total Due:</span>
              <div style={{ width: 170 }}>
                <label className="sr-only" htmlFor="demo-invoice-input" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
                  Edit invoice total live
                </label>
                <input
                  id="demo-invoice-input"
                  type="text"
                  value={invoiceTotal}
                  onChange={(e) => setInvoiceTotal(e.target.value)}
                  className={`demo-editable-field pj-mono ${editorMode === "other" ? "demo-broken-swap" : ""}`}
                  style={{ fontWeight: 700, fontSize: "1rem", textAlign: "right" }}
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 8, borderTop: "1px dashed #d4d4d8", flexWrap: "wrap" }}>
              {editorMode === "pdfjutsu" ? (
                <span className="pj-badge pj-badge-exact">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  LiberationSans-Bold · Metric-Safe · 0.00% outside drift
                </span>
              ) : (
                <span className="pj-badge pj-badge-danger">
                  <AlertTriangle size={13} aria-hidden="true" />
                  Silent swap to serif/Times — kerning &amp; column shifted
                </span>
              )}
              <span className="pj-mono" style={{ fontSize: "0.7rem", color: "#52525b" }}>
                Type inside box to test
              </span>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="pj-mono" style={{ fontSize: "0.72rem", color: "#52525b" }}>
                HarfBuzz WASM · BiDi UAX #9
              </span>
              <strong style={{ fontFamily: "var(--font-rtl)", fontSize: "1.1rem" }} dir="rtl">
                تجارتی رسید
              </strong>
            </div>

            {editorMode === "pdfjutsu" ? (
              <input
                type="text"
                dir="rtl"
                aria-label="Edit Urdu RTL line live"
                value={urduLine}
                onChange={(e) => setUrduLine(e.target.value)}
                className="demo-editable-field"
                style={{ fontFamily: "var(--font-rtl)", fontSize: "1.08rem" }}
              />
            ) : (
              <div
                className="demo-editable-field demo-broken-swap"
                style={{ fontFamily: "monospace", fontSize: "0.95rem", direction: "ltr", textAlign: "left" }}
              >
                {brokenUrdu}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              {editorMode === "pdfjutsu" ? (
                <span className="pj-badge pj-badge-exact">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Connected cursive ligatures + LTR numbers intact
                </span>
              ) : (
                <span className="pj-badge pj-badge-danger">
                  <AlertTriangle size={13} aria-hidden="true" />
                  Disjointed / reversed characters on save
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 16px",
          borderTop: "1px solid var(--border-hairline)",
          background: "var(--bg-elevated)",
          fontSize: "0.78rem",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
          <Lock size={13} aria-hidden="true" />
          Interactive preview — open a real PDF in Offline Studio
        </span>
        <button
          type="button"
          className="pj-btn pj-btn-primary"
          style={{ minHeight: 30, fontSize: "0.78rem" }}
          onClick={onLaunchStudio}
        >
          Try with Real PDF
        </button>
      </div>
    </div>
  );
};
