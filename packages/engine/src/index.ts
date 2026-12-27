export const ENGINE_VERSION = "0.1.0";

export { PdfJutsuEngine, type PdfJutsuEngineOptions } from "./pdfium-engine.js";
export {
  HonestFontResolver,
  extractSupportedCodePoints,
  findMissingCharsInFont,
  type FontResolutionInput,
  type FontResolutionResult,
} from "./font-resolver.js";
export {
  containsRtl,
  containsUrdu,
  shapeArabicContextualForms,
  reorderBidiVisual,
  shapeWithHarfBuzz,
  shapeRtlText,
  clearHarfBuzzCache,
  type HarfBuzzShapedGlyph,
  type RtlShapeResult,
} from "./rtl-shaper.js";
export { groupTextObjectsIntoLines, analyzePageLayout } from "./text-layout.js";
export { comparePageBitmapsOutsideRoi } from "./pixel-diff.js";
export {
  checkScriptSupport,
  detectLegacyOrBrokenCMap,
  evaluateObjectEditability,
  evaluateLineEditability,
  evaluateParagraphEditability,
  hasFragmentedInlineSiblings,
  verifyShapedGlyphCoverage,
  verifyPostEditRenderAndLayout,
  verifyPostEditMultiObjectLayout,
} from "./edit-safety.js";
export { EditRefusedError } from "@pdfjutsu/shared";
export { PdfJutsuWorkerClient } from "./worker-client.js";
export type { EngineRpcRequest, EngineRpcResponse } from "./worker.js";
export { LocalDraftStorageAdapter, proposeSafeCopyFilename } from "./draft-storage.js";
