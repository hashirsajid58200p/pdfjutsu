import React from "react";
import { Icon } from "@iconify/react";
import checkCircleIcon from "@iconify-icons/ph/check-circle";
import warningIcon from "@iconify-icons/ph/warning";
import uploadSimpleIcon from "@iconify-icons/ph/upload-simple";
import type { FontMatchReport } from "@pdfjutsu/shared";

export interface FontBadgeProps {
  fontName: string;
  fontSizePt: number;
  isEmbedded: boolean;
  isSubset: boolean;
  lastReport?: FontMatchReport | null;
  onUploadFontClick?: () => void;
}

function getFriendlyTierLabel(report: FontMatchReport): string {
  switch (report.tier) {
    case 1:
      return "Original font kept";
    case 2:
      return "Matched from your device";
    case 3:
      return "Matched open font";
    case 4:
      return "Close match · Same spacing";
    case 5:
      return "Your uploaded font";
    default:
      return report.tierLabel;
  }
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
      : `${lastReport.originalNormalizedFamily || lastReport.originalFontName} → ${lastReport.resolvedFontName}`
    : fontName;

  const subLabel = lastReport
    ? getFriendlyTierLabel(lastReport)
    : isEmbedded
      ? isSubset
        ? "Built-in font (partial set)"
        : "Original built-in font"
      : "External font";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span
          className={`pj-badge ${isExact ? "pj-badge-exact" : "pj-badge-fallback"}`}
          data-testid="honest-font-badge"
        >
          <Icon icon={isExact ? checkCircleIcon : warningIcon} width={14} height={14} aria-hidden="true" />
          <span>{displayName}</span>
          <span className="pj-mono" style={{ opacity: 0.8 }}>
            {fontSizePt.toFixed(1)}pt
          </span>
        </span>
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 500 }}>
          {subLabel}
        </span>
      </div>

      {lastReport && lastReport.tier !== 1 && (
        <div
          style={{
            fontSize: "0.78rem",
            color: "var(--text-secondary)",
            background: "var(--bg-elevated)",
            padding: "7px 10px",
            borderRadius: "var(--radius-sm)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span>
            This PDF didn&apos;t include all new letters for <strong>{lastReport.originalNormalizedFamily}</strong>, so we matched its spacing with{" "}
            <strong>{lastReport.resolvedFontName}</strong>.
          </span>
          {onUploadFontClick && (
            <button type="button" className="pj-btn" onClick={onUploadFontClick} style={{ minHeight: 28, fontSize: "0.74rem" }}>
              <Icon icon={uploadSimpleIcon} width={13} height={13} aria-hidden="true" />
              Use your own font
            </button>
          )}
        </div>
      )}
    </div>
  );
};
