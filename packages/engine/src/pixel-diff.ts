import type { PdfRect, PixelDiffReport, RenderedPageBitmap } from "@pdfjutsu/shared";

/**
 * Compares two rendered page bitmaps (before vs after edit) and verifies
 * that pixels OUTSIDE the edited region(s) remain untouched.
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
    return {
      pageIndex: before.pageIndex,
      width: before.width,
      height: before.height,
      totalPixels: before.width * before.height,
      outsideRoiPixels: before.width * before.height,
      changedOutsideRoiPixels: before.width * before.height,
      outsideDiffPercent: 100,
      changedInsideRoiPixels: 0,
      passed: false,
    };
  }

  const { width, height, scale } = before;
  const pixelRois = editedRectsPdf.map((r) => ({
    x0: Math.max(0, Math.floor(r.left * scale) - padPx),
    x1: Math.min(width, Math.ceil(r.right * scale) + padPx),
    y0: Math.max(0, Math.floor((pageHeightPt - r.top) * scale) - padPx),
    y1: Math.min(height, Math.ceil((pageHeightPt - r.bottom) * scale) + padPx),
  }));

  let outsideRoiPixels = 0;
  let changedOutsideRoiPixels = 0;
  let changedInsideRoiPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let inRoi = false;
      for (let k = 0; k < pixelRois.length; k++) {
        const roi = pixelRois[k]!;
        if (x >= roi.x0 && x <= roi.x1 && y >= roi.y0 && y <= roi.y1) {
          inRoi = true;
          break;
        }
      }

      const i = (y * width + x) * 4;
      const dr = Math.abs(before.rgba[i]! - after.rgba[i]!);
      const dg = Math.abs(before.rgba[i + 1]! - after.rgba[i + 1]!);
      const db = Math.abs(before.rgba[i + 2]! - after.rgba[i + 2]!);
      const changed = dr > tol || dg > tol || db > tol;

      if (inRoi) {
        if (changed) changedInsideRoiPixels++;
      } else {
        outsideRoiPixels++;
        if (changed) changedOutsideRoiPixels++;
      }
    }
  }

  const outsideDiffPercent =
    outsideRoiPixels > 0 ? (changedOutsideRoiPixels / outsideRoiPixels) * 100 : 0;

  return {
    pageIndex: before.pageIndex,
    width,
    height,
    totalPixels: width * height,
    outsideRoiPixels,
    changedOutsideRoiPixels,
    outsideDiffPercent: Number(outsideDiffPercent.toFixed(4)),
    changedInsideRoiPixels,
    passed: outsideDiffPercent <= maxAllowedPct,
  };
}
