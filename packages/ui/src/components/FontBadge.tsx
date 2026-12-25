import React from "react";
import { AlertTriangle, CheckCircle2, Upload } from "lucide-react";
import type { FontMatchReport } from "@pdfjutsu/shared";

export interface FontBadgeProps {
  fontName: string;
  fontSizePt: number;
  isEmbedded: boolean;
  isSubset: boolean;
  lastReport?: FontMatchReport | null;
  onUploadFontClick?: () => void;
}

export const FontBadge: React.FC<FontBadgeProps> = ({
  fontName,
  fontSizePt,
  isEmbedded,
  isSubset,
  lastReport,
  onUploadFontClick,
}) => {
  const isExact = lastReport ? lastReport.tier === 1 && lastReport.isExactMatch : isEmbedded;
  const displayName = lastReport
    ? lastReport.tier === 1
      ? lastReport.originalNormalizedFamily || lastReport.originalFontName
      : `${lastReport.originalNormalizedFamily || lastReport.originalFontName} -> ${lastReport.resolvedFontName}`
    : fontName;

  const subLabel = lastReport
    ? `Tier ${lastReport.tier} · ${lastReport.tierLabel}`
    : isEmbedded
      ? isSubset
        ? "Embedded Subset"
        : "Embedded Original"
      : "Not Embedded";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span
          className={`pj-badge ${isExact ? "pj-badge-exact" : "pj-badge-fallback"}`}
          data-testid="honest-font-badge"
        >
          {isExact ? <CheckCircle2 size={13} aria-hidden="true" /> : <AlertTriangle size={13} aria-hidden="true" />}
          <span>{displayName}</span>
          <span className="pj-mono" style={{ opacity: 0.8 }}>
            {fontSizePt.toFixed(1)}pt
          </span>
        </span>
        <span className="pj-mono" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
          {subLabel}
        </span>
      </div>

      {lastReport && lastReport.tier !== 1 && (
        <div
          style={{
            fontSize: "0.76rem",
            color: "var(--text-secondary)",
            background: "var(--bg-elevated)",
            padding: "6px 8px",
            borderRadius: "var(--radius-sm)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span>
            {lastReport.metricScaleWarning ||
              `Honest font status: original "${lastReport.originalNormalizedFamily}" matched with ${lastReport.resolvedFontName}.`}
          </span>
          {onUploadFontClick && (
            <button type="button" className="pj-btn" onClick={onUploadFontClick} style={{ minHeight: 28, fontSize: "0.74rem" }}>
              <Upload size={12} aria-hidden="true" />
              Upload .ttf / .otf
            </button>
          )}
        </div>
      )}
    </div>
  );
};
