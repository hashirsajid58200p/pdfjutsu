import type { PdfRect, PixelDiffReport, RenderedPageBitmap } from "@pdfjutsu/shared";

interface PixelRoi {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function countUnionArea(rois: PixelRoi[], height: number): number {
  if (rois.length === 0) return 0;
  if (rois.length === 1) {
    const r = rois[0]!;
    return (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1);
  }

  let minY = height;
  let maxY = -1;
  for (const r of rois) {
    if (r.y0 < minY) minY = r.y0;
    if (r.y1 > maxY) maxY = r.y1;
  }

  let area = 0;
  const spans: Array<[number, number]> = [];
  for (let y = minY; y <= maxY; y++) {
    spans.length = 0;
    for (const r of rois) {
      if (y >= r.y0 && y <= r.y1) {
        spans.push([r.x0, r.x1]);
      }
    }
    if (spans.length === 0) continue;
    spans.sort((a, b) => a[0] - b[0]);
    let curStart = spans[0]![0];
    let curEnd = spans[0]![1];
    for (let i = 1; i < spans.length; i++) {
      const [s, e] = spans[i]!;
      if (s <= curEnd + 1) {
        if (e > curEnd) curEnd = e;
      } else {
        area += curEnd - curStart + 1;
        curStart = s;
        curEnd = e;
      }
    }
    area += curEnd - curStart + 1;
  }
  return area;
}

/**
 * Compares two rendered page bitmaps (before vs after edit) and verifies
 * that pixels OUTSIDE the edited region(s) remain untouched.
 * Uses a Uint32Array word-comparison fast path to skip identical pixels at ~10x speed.
 */
export function comparePageBitmapsOutsideRoi(
  before: RenderedPageBitmap,
  after: RenderedPageBitmap,
  pageHeightPt: number,
  editedRectsPdf: PdfRect[],
  options?: { padPx?: number; channelTolerance?: number; maxAllowedOutsidePct?: number },
): PixelDiffReport {
  const padPx = options?.padPx ?? 10;
  const tol = options?.channelTolerance ?? 2;
  const maxAllowedPct = options?.maxAllowedOutsidePct ?? 0.01;

  if (before.width !== after.width || before.height !== after.height) {
    const total = before.width * before.height;
    return {
      pageIndex: before.pageIndex,
      width: before.width,
      height: before.height,
      totalPixels: total,
      outsideRoiPixels: total,
      changedOutsideRoiPixels: total,
      outsideDiffPercent: 100,
      changedInsideRoiPixels: 0,
      passed: false,
    };
  }

  const { width, height, scale } = before;
  const totalPixels = width * height;
  const maxX = width - 1;
  const maxY = height - 1;

  const pixelRois: PixelRoi[] = [];
  for (const r of editedRectsPdf) {
    const x0 = Math.max(0, Math.floor(r.left * scale) - padPx);
    const x1 = Math.min(maxX, Math.ceil(r.right * scale) + padPx);
    const y0 = Math.max(0, Math.floor((pageHeightPt - r.top) * scale) - padPx);
    const y1 = Math.min(maxY, Math.ceil((pageHeightPt - r.bottom) * scale) + padPx);
    if (x0 <= x1 && y0 <= y1) {
      pixelRois.push({ x0, x1, y0, y1 });
    }
  }

  const insideRoiPixels = countUnionArea(pixelRois, height);
  const outsideRoiPixels = totalPixels - insideRoiPixels;

  const beforeBytes = before.rgba;
  const afterBytes = after.rgba;
  const roiCount = pixelRois.length;

  let changedOutsideRoiPixels = 0;
  let changedInsideRoiPixels = 0;

  const aligned =
    beforeBytes.byteOffset % 4 === 0 &&
    afterBytes.byteOffset % 4 === 0 &&
    beforeBytes.byteLength === totalPixels * 4 &&
    afterBytes.byteLength === totalPixels * 4;

  if (aligned) {
    const b32 = new Uint32Array(beforeBytes.buffer, beforeBytes.byteOffset, totalPixels);
    const a32 = new Uint32Array(afterBytes.buffer, afterBytes.byteOffset, totalPixels);

    for (let p = 0; p < totalPixels; p++) {
      if (b32[p] === a32[p]) continue;
      const i = p * 4;
      const dr = beforeBytes[i]! - afterBytes[i]!;
      const dg = beforeBytes[i + 1]! - afterBytes[i + 1]!;
      const db = beforeBytes[i + 2]! - afterBytes[i + 2]!;
      if ((dr < 0 ? -dr : dr) <= tol && (dg < 0 ? -dg : dg) <= tol && (db < 0 ? -db : db) <= tol) {
        continue;
      }

      if (roiCount === 0) {
        changedOutsideRoiPixels++;
        continue;
      }

      const y = (p / width) | 0;
      const x = p - y * width;
      let inRoi = false;
      for (let k = 0; k < roiCount; k++) {
        const roi = pixelRois[k]!;
        if (x >= roi.x0 && x <= roi.x1 && y >= roi.y0 && y <= roi.y1) {
          inRoi = true;
          break;
        }
      }
      if (inRoi) changedInsideRoiPixels++;
      else changedOutsideRoiPixels++;
    }
  } else {
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const i = (rowOffset + x) * 4;
        const dr = beforeBytes[i]! - afterBytes[i]!;
        const dg = beforeBytes[i + 1]! - afterBytes[i + 1]!;
        const db = beforeBytes[i + 2]! - afterBytes[i + 2]!;
        if ((dr < 0 ? -dr : dr) <= tol && (dg < 0 ? -dg : dg) <= tol && (db < 0 ? -db : db) <= tol) {
          continue;
        }
        let inRoi = false;
        for (let k = 0; k < roiCount; k++) {
          const roi = pixelRois[k]!;
          if (x >= roi.x0 && x <= roi.x1 && y >= roi.y0 && y <= roi.y1) {
            inRoi = true;
            break;
          }
        }
        if (inRoi) changedInsideRoiPixels++;
        else changedOutsideRoiPixels++;
      }
    }
  }

  const outsideDiffPercent =
    outsideRoiPixels > 0 ? (changedOutsideRoiPixels / outsideRoiPixels) * 100 : 0;

  return {
    pageIndex: before.pageIndex,
    width,
    height,
    totalPixels,
    outsideRoiPixels,
    changedOutsideRoiPixels,
    outsideDiffPercent: Number(outsideDiffPercent.toFixed(4)),
    changedInsideRoiPixels,
    passed: outsideDiffPercent <= maxAllowedPct,
  };
}
