import type { EditableTextObject, PdfRect, TextLineGroup } from "@pdfjutsu/shared";

function unionBounds(rects: PdfRect[]): PdfRect {
  let left = Infinity;
  let bottom = Infinity;
  let right = -Infinity;
  let top = -Infinity;
  for (const r of rects) {
    if (r.left < left) left = r.left;
    if (r.bottom < bottom) bottom = r.bottom;
    if (r.right > right) right = r.right;
    if (r.top > top) top = r.top;
  }
  return { left, bottom, right, top };
}

/**
 * Geometry-aware line and column grouper.
 * Groups adjacent PDF text objects that share the same baseline and font scale
 * WITHOUT merging separate columns or table cells (large horizontal gaps split lines).
 */
export function groupTextObjectsIntoLines(
  pageIndex: number,
  textObjects: EditableTextObject[],
): TextLineGroup[] {
  if (textObjects.length === 0) return [];

  // Sort top-to-bottom (higher PDF Y first), then left-to-right
  const sorted = [...textObjects].sort((a, b) => {
    const yTol = Math.max(2, Math.min(a.fontSize, b.fontSize) * 0.45);
    if (Math.abs(a.bounds.bottom - b.bounds.bottom) > yTol) {
      return b.bounds.bottom - a.bounds.bottom;
    }
    return a.bounds.left - b.bounds.left;
  });

  const rawGroups: EditableTextObject[][] = [];

  for (const obj of sorted) {
    let placed = false;
    // Reverse-scan only the active baseline window (sorted descending by bottom Y) -> O(N) on dense pages!
    for (let g = rawGroups.length - 1; g >= 0; g--) {
      const group = rawGroups[g]!;
      const last = group[group.length - 1]!;
      const maxYTol = Math.max(12, Math.max(last.fontSize, obj.fontSize) * 1.5);
      if (last.bounds.bottom - obj.bounds.bottom > maxYTol) {
        break;
      }
      const yTol = Math.max(2.5, Math.min(last.fontSize, obj.fontSize) * 0.45);
      const sameBaseline = Math.abs(last.bounds.bottom - obj.bounds.bottom) <= yTol;
      const similarSize = Math.abs(last.fontSize - obj.fontSize) <= Math.max(1.5, last.fontSize * 0.18);
      const horizontalGap = obj.bounds.left - last.bounds.right;
      // Preserve columns & table cells: do not merge if gap exceeds 2.2x font size!
      const maxInlineGap = Math.max(18, last.fontSize * 2.2);

      if (sameBaseline && similarSize && horizontalGap >= -last.fontSize * 0.6 && horizontalGap <= maxInlineGap) {
        group.push(obj);
        placed = true;
        break;
      }
    }
    if (!placed) {
      rawGroups.push([obj]);
    }
  }

  // Assign column & paragraph indices cleanly
  let paragraphIndex = 0;
  let prevBottom = Infinity;
  let prevLeft = -Infinity;

  return rawGroups.map((objs, idx) => {
    const isRtl = objs.some((o) => o.isRtl);
    const ordered = isRtl
      ? [...objs].sort((a, b) => b.bounds.left - a.bounds.left)
      : [...objs].sort((a, b) => a.bounds.left - b.bounds.left);

    const bounds = unionBounds(ordered.map((o) => o.bounds));
    const first = ordered[0]!;
    const columnIndex = bounds.left > 290 ? 1 : 0;

    const verticalGap = prevBottom - bounds.top;
    if (idx > 0 && (verticalGap > first.fontSize * 1.4 || Math.abs(bounds.left - prevLeft) > 48)) {
      paragraphIndex++;
    }
    prevBottom = bounds.bottom;
    prevLeft = bounds.left;

    return {
      id: `line-${pageIndex}-${idx}`,
      pageIndex,
      objectIds: ordered.map((o) => o.id),
      text: ordered.map((o) => o.text).join(" ").replace(/\s+/g, " ").trim(),
      bounds,
      fontName: first.fontName,
      fontSize: first.fontSize,
      isRtl,
      columnIndex,
      paragraphIndex,
    };
  });
}
