export const UI_VERSION = "0.1.0";

export { StudioWorkspace, type StudioWorkspaceProps, type SampleDocumentDef } from "./components/StudioWorkspace.js";
export { FontBadge, type FontBadgeProps } from "./components/FontBadge.js";
export { BeforeAfterDiff, type BeforeAfterDiffProps } from "./components/BeforeAfterDiff.js";
export { CommandPalette, type CommandPaletteProps, type CommandItem } from "./components/CommandPalette.js";
export { PdfGpuCanvas, type PdfGpuCanvasProps, type RenderBackend } from "./components/PdfGpuCanvas.js";
export {
  readStoredTheme,
  getResolvedTheme,
  applyThemePreference,
  toggleNextTheme,
  type ThemePreference,
} from "./theme.js";
