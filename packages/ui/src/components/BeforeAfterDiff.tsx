import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import columnsIcon from "@iconify-icons/ph/columns";
import slidersHorizontalIcon from "@iconify-icons/ph/sliders-horizontal";
import checkCircleIcon from "@iconify-icons/ph/check-circle";
import warningIcon from "@iconify-icons/ph/warning";
import xIcon from "@iconify-icons/ph/x";
import arrowsLeftRightIcon from "@iconify-icons/ph/arrows-left-right";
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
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

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSplitPct(Math.round(pct * 10) / 10);
  };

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
            Compare changes
          </strong>
          {diffReport && (
            <span className={`pj-badge ${diffReport.passed ? "pj-badge-exact" : "pj-badge-fallback"}`}>
              <Icon icon={diffReport.passed ? checkCircleIcon : warningIcon} width={14} height={14} aria-hidden="true" />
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
            <Icon icon={slidersHorizontalIcon} width={15} height={15} aria-hidden="true" />
            Slider
          </button>
          <button
            type="button"
            className="pj-btn"
            aria-pressed={mode === "side"}
            onClick={() => setMode("side")}
          >
            <Icon icon={columnsIcon} width={15} height={15} aria-hidden="true" />
            Side by side
          </button>
          <button type="button" className="pj-icon-btn" onClick={onClose} aria-label="Close comparison">
            <Icon icon={xIcon} width={16} height={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {mode === "split" ? (
        <div style={{ padding: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updateFromClientX(e.clientX);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
            }}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: Math.min(after.width, 720),
              aspectRatio: `${after.width} / ${after.height}`,
              border: "1px solid var(--border-strong)",
              background: "#ffffff",
              overflow: "hidden",
              cursor: "ew-resize",
              touchAction: "none",
              userSelect: "none",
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
                width: 2.5,
                background: "var(--accent)",
                transform: "translateX(-1.25px)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 14px rgba(0, 0, 0, 0.28)",
                }}
              >
                <Icon icon={arrowsLeftRightIcon} width={16} height={16} />
              </div>
            </div>
            <span
              className="pj-mono"
              style={{
                position: "absolute",
                top: 10,
                left: 10,
                background: "rgba(11,11,13,0.82)",
                color: "#F5F4F0",
                padding: "3px 8px",
                borderRadius: 4,
                fontSize: "0.7rem",
                fontWeight: 600,
              }}
            >
              Before
            </span>
            <span
              className="pj-mono"
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                background: "var(--accent)",
                color: "#ffffff",
                padding: "3px 8px",
                borderRadius: 4,
                fontSize: "0.7rem",
                fontWeight: 600,
              }}
            >
              After
            </span>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 420, fontSize: "0.8rem" }}>
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Before and after split position"
              style={{ flex: 1, accentColor: "var(--accent)" }}
            />
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>After</span>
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
            <figcaption style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 600 }}>
              Before
            </figcaption>
            <canvas
              ref={sideBeforeRef}
              style={{ width: "100%", height: "auto", border: "1px solid var(--border-strong)", background: "#fff" }}
            />
          </figure>
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <figcaption style={{ fontSize: "0.78rem", color: "var(--accent)", fontWeight: 600 }}>
              After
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
