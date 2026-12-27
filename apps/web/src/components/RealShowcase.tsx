import React, { useRef, useState } from "react";
import { Icon } from "@iconify/react";
import arrowsLeftRightIcon from "@iconify-icons/ph/arrows-left-right";
import playCircleIcon from "@iconify-icons/ph/play-circle";

type HeroTab = "invoice" | "rtl" | "compare";
type CompareDoc = "invoice" | "memo" | "rtl";

const COMPARE_DOCS: Record<
  CompareDoc,
  { label: string; before: string; after: string; caption: string }
> = {
  invoice: {
    label: "Invoice",
    before: "/media/invoice-before.webp",
    after: "/media/invoice-after.webp",
    caption: "Total updated from $2,400.00 to $2,850.00 — columns and borders untouched.",
  },
  memo: {
    label: "Business Memo",
    before: "/media/memo-before.webp",
    after: "/media/memo-after.webp",
    caption: "Heading edited in place — two-column body layout stays aligned.",
  },
  rtl: {
    label: "Urdu (Roadmap)",
    before: "/media/rtl-before.webp",
    after: "/media/rtl-after.webp",
    caption: "Urdu editing is currently disabled in Studio until Phases 2–3 pass full pixel and text verification.",
  },
};

export const RealShowcase: React.FC = () => {
  const [tab, setTab] = useState<HeroTab>("invoice");
  const [compareDoc, setCompareDoc] = useState<CompareDoc>("invoice");
  const [splitPct, setSplitPct] = useState(50);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateSplit = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSplitPct(Math.round(pct * 10) / 10);
  };

  const activeCompare = COMPARE_DOCS[compareDoc];

  return (
    <div className="showcase-wrap" data-testid="hero-real-showcase">
      {/* Clean pill tab switcher */}
      <div className="showcase-tabs" role="tablist" aria-label="Real PDFJutsu previews">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "invoice"}
          className={`showcase-tab ${tab === "invoice" ? "is-active" : ""}`}
          onClick={() => setTab("invoice")}
        >
          Invoice · Subset Check
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "rtl"}
          className={`showcase-tab ${tab === "rtl" ? "is-active" : ""}`}
          onClick={() => setTab("rtl")}
        >
          Multilingual Guard
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "compare"}
          className={`showcase-tab ${tab === "compare" ? "is-active" : ""}`}
          onClick={() => setTab("compare")}
        >
          Before / After
        </button>
      </div>

      {/* Real Studio Frame */}
      <div className="showcase-window">
        <div className="showcase-chrome">
          <div className="showcase-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="showcase-meta">
            <Icon icon={playCircleIcon} width={14} height={14} aria-hidden="true" />
            {tab === "compare" ? "Real captured PDF pages · Drag slider" : "Real studio recording"}
          </span>
        </div>

        {tab === "invoice" && (
          <video
            key="vid-invoice"
            className="showcase-video"
            src="/media/demo-invoice.mp4"
            poster="/media/demo-invoice-poster.webp"
            autoPlay
            loop
            muted
            playsInline
            width={1200}
            height={750}
          />
        )}

        {tab === "rtl" && (
          <video
            key="vid-rtl"
            className="showcase-video"
            src="/media/demo-rtl.mp4"
            poster="/media/demo-rtl-poster.webp"
            autoPlay
            loop
            muted
            playsInline
            width={1200}
            height={750}
          />
        )}

        {tab === "compare" && (
          <div className="compare-stage-outer">
            <div className="compare-doc-pills">
              {(Object.keys(COMPARE_DOCS) as CompareDoc[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`compare-doc-pill ${compareDoc === k ? "is-active" : ""}`}
                  onClick={() => {
                    setCompareDoc(k);
                    setSplitPct(50);
                  }}
                >
                  {COMPARE_DOCS[k].label}
                </button>
              ))}
            </div>

            <div
              ref={stageRef}
              className="compare-slider-box"
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSplit(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateSplit(e.clientX);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
            >
              {/* Right layer: After */}
              <img
                src={activeCompare.after}
                alt={`After editing ${activeCompare.label} in PDFJutsu`}
                className="compare-img"
                draggable={false}
              />
              {/* Left layer: Before (always Left -> Right) */}
              <div
                className="compare-before-clip"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img
                  src={activeCompare.before}
                  alt={`Before editing ${activeCompare.label}`}
                  className="compare-img"
                  draggable={false}
                />
              </div>

              <div className="compare-divider" style={{ left: `${splitPct}%` }} aria-hidden="true">
                <div className="compare-handle">
                  <Icon icon={arrowsLeftRightIcon} width={16} height={16} />
                </div>
              </div>

              <span className="compare-tag compare-tag-before">Before</span>
              <span className="compare-tag compare-tag-after">After</span>
            </div>

            <p className="compare-caption">{activeCompare.caption}</p>
          </div>
        )}
      </div>
    </div>
  );
};
