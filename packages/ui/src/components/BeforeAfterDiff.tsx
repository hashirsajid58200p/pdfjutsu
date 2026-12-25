import React, { useEffect, useRef, useState } from "react";
import { Columns2, SlidersHorizontal, CheckCircle2, AlertTriangle, X } from "lucide-react";
import type { PixelDiffReport, RenderedPageBitmap } from "@pdfjutsu/shared";

export interface BeforeAfterDiffProps {
  before: RenderedPageBitmap | null;
  after: RenderedPageBitmap | null;
  diffReport: PixelDiffReport | null;
  onClose: () => void;
}

function drawBitmapToCanvas(canvas: HTMLCanvasElement | null, bitmap: RenderedPageBitmap | null) {
  if (!canvas || !bitmap) return;
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const imgData = new ImageData(new Uint8ClampedArray(bitmap.rgba), bitmap.width, bitmap.height);
  ctx.putImageData(imgData, 0, 0);
}

export const BeforeAfterDiff: React.FC<BeforeAfterDiffProps> = ({
  before,
  after,
  diffReport,
  onClose,
}) => {
  const [mode, setMode] = useState<"split" | "side">("split");
  const [splitPct, setSplitPct] = useState(50);
  const beforeRef = useRef<HTMLCanvasElement | null>(null);
  const afterRef = useRef<HTMLCanvasElement | null>(null);
  const sideBeforeRef = useRef<HTMLCanvasElement | null>(null);
  const sideAfterRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === "split") {
      drawBitmapToCanvas(beforeRef.current, before ?? after);
      drawBitmapToCanvas(afterRef.current, after);
    } else {
      drawBitmapToCanvas(sideBeforeRef.current, before ?? after);
      drawBitmapToCanvas(sideAfterRef.current, after);
    }
  }, [before, after, mode]);

  if (!after) return null;

  return (
    <section
      aria-label="Before and after visual comparison"
      data-testid="before-after-diff"
      style={{
        width: "100%",
        maxWidth: 960,
        background: "var(--bg-surface)",
        border: "1px solid var(--border-strong)",
        borderRadius: "var(--radius-lg)",
        overflow: "hidden",
        boxShadow: "var(--shadow-sheet)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          borderBottom: "1px solid var(--border-hairline)",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>
            Before / After Proof
          </strong>
          {diffReport && (
            <span className={`pj-badge ${diffReport.passed ? "pj-badge-exact" : "pj-badge-fallback"}`}>
              {diffReport.passed ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : (
                <AlertTriangle size={13} aria-hidden="true" />
              )}
              <span className="pj-mono">
                {diffReport.outsideDiffPercent.toFixed(2)}% outside edited lines changed
              </span>
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={mode === "split"}
            onClick={() => setMode("split")}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Split Slider
          </button>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={mode === "side"}
            onClick={() => setMode("side")}
          >
            <Columns2 size={14} aria-hidden="true" />
            Side by Side
          </button>
          <button type="button" className="pj-icon-btn" onClick={onClose} aria-label="Close diff view">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {mode === "split" ? (
        <div style={{ padding: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div
            style={{
              position: "relative",
              width: "100%",
              maxWidth: Math.min(after.width, 720),
              aspectRatio: `${after.width} / ${after.height}`,
              border: "1px solid var(--border-strong)",
              background: "#ffffff",
              overflow: "hidden",
            }}
          >
            <canvas
              ref={afterRef}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
              }}
            >
              <canvas
                ref={beforeRef}
                style={{ width: "100%", height: "100%", display: "block" }}
              />
            </div>
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${splitPct}%`,
                width: 2,
                background: "var(--accent)",
                transform: "translateX(-1px)",
              }}
            />
            <span
              className="pj-mono"
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                background: "rgba(11,11,13,0.82)",
                color: "#F5F4F0",
                padding: "2px 7px",
                borderRadius: 4,
                fontSize: "0.7rem",
              }}
            >
              BEFORE
            </span>
            <span
              className="pj-mono"
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                background: "var(--accent)",
                color: "#ffffff",
                padding: "2px 7px",
                borderRadius: 4,
                fontSize: "0.7rem",
              }}
            >
              AFTER
            </span>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 420, fontSize: "0.8rem" }}>
            <span className="pj-mono">Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Before and after split position"
              style={{ flex: 1, accentColor: "var(--accent)" }}
            />
            <span className="pj-mono">After</span>
          </label>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 14,
            padding: 16,
          }}
        >
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <figcaption className="pj-mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
              ORIGINAL (BEFORE EDIT)
            </figcaption>
            <canvas
              ref={sideBeforeRef}
              style={{ width: "100%", height: "auto", border: "1px solid var(--border-strong)", background: "#fff" }}
            />
          </figure>
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <figcaption className="pj-mono" style={{ fontSize: "0.75rem", color: "var(--accent)" }}>
              EDITED (AFTER SAVE)
            </figcaption>
            <canvas
              ref={sideAfterRef}
              style={{ width: "100%", height: "auto", border: "1px solid var(--border-strong)", background: "#fff" }}
            />
          </figure>
        </div>
      )}
    </section>
  );
};
