import React from "react";
import { Upload, X } from "lucide-react";
import type { FontMatchReport } from "@pdfjutsu/shared";

export interface FontBadgeProps {
  fontName: string;
  fontSizePt: number;
  isEmbedded: boolean;
  isSubset: boolean;
  lastReport?: FontMatchReport | null;
  onUploadFontClick?: () => void;
  compact?: boolean;
  onDismiss?: () => void;
}

const SHORT_SOURCE_LABEL: Record<number, string> = {
  1: "Embedded",
  2: "Local",
  3: "Cached",
  4: "Matched",
  5: "Custom",
};

export const FontBadge: React.FC<FontBadgeProps> = ({
  fontName,
  fontSizePt,
  isEmbedded,
  isSubset,
  lastReport,
  onUploadFontClick,
  compact = false,
  onDismiss,
}) => {
  const orig = (
    lastReport?.originalNormalizedFamily ||
    lastReport?.originalFontName ||
    fontName
  ).trim();
  const resolved = (lastReport?.resolvedFontName || fontName).trim();
  const sameFamily = orig.toLowerCase() === resolved.toLowerCase();

  const isExact = lastReport
    ? lastReport.tier === 1 || lastReport.isExactMatch || (sameFamily && !lastReport.wasSubsetMiss)
    : isEmbedded && !isSubset;

  const displayName =
    lastReport && lastReport.tier === 1
      ? orig
      : lastReport && !sameFamily
        ? `${orig} → ${resolved}`
        : resolved || orig;

  const sourceLabel = lastReport
    ? SHORT_SOURCE_LABEL[lastReport.tier] ?? "Matched"
    : isEmbedded
      ? isSubset
        ? "Subset"
        : "Embedded"
      : "Unembedded";

  const showReplace =
    Boolean(onUploadFontClick) &&
    Boolean(lastReport && (lastReport.wasSubsetMiss || !isExact));

  const missingTip =
    lastReport?.missingChars && lastReport.missingChars.length > 0
      ? `Missing in PDF: ${lastReport.missingChars.slice(0, 6).join(" ")}`
      : lastReport?.metricScaleWarning || undefined;

  return (
    <div
      className={`pj-font-pill${compact ? " pj-font-pill-compact" : ""}`}
      data-testid="honest-font-badge"
      data-tone={isExact ? "exact" : "fallback"}
      title={missingTip}
    >
      <span
        className={`pj-font-dot ${isExact ? "pj-font-dot-exact" : "pj-font-dot-fallback"}`}
        aria-hidden="true"
      />
      <span className="pj-font-name">{displayName}</span>
      <span className="pj-font-meta pj-mono">
        {Number.isInteger(fontSizePt) ? `${fontSizePt}pt` : `${fontSizePt.toFixed(1)}pt`}
      </span>
      <span className="pj-font-sep" aria-hidden="true">·</span>
      <span className="pj-font-source">{sourceLabel}</span>

      {lastReport?.missingChars && lastReport.missingChars.length > 0 && !compact && (
        <span className="pj-font-missing pj-mono">
          {lastReport.missingChars.slice(0, 3).join("")}
        </span>
      )}

      {showReplace && (
        <button
          type="button"
          className="pj-font-action"
          onClick={onUploadFontClick}
          title="Load a local .ttf or .otf font file"
        >
          <Upload size={11} aria-hidden="true" />
          <span>Replace</span>
        </button>
      )}

      {onDismiss && (
        <button
          type="button"
          className="pj-font-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss font status"
        >
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
