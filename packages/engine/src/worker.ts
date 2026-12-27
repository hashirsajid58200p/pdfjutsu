import { PdfJutsuEngine } from "./pdfium-engine.js";

export interface EngineRpcRequest {
  id: number;
  method: string;
  payload?: Record<string, unknown>;
}

export interface EngineRpcResponse {
  id: number;
  ok: boolean;
  result?: unknown;
  error?: string;
}

const engine = new PdfJutsuEngine();

async function dispatch(method: string, p: Record<string, unknown> = {}): Promise<unknown> {
  switch (method) {
    case "init":
      await engine.init();
      return { ready: true };
    case "openDocument":
      return engine.openDocument(
        p.bytes as Uint8Array,
        p.fileName as string,
        (p.password as string | undefined) ?? "",
      );
    case "closeDocument":
      engine.closeDocument();
      return { closed: true };
    case "inspectPage":
      return engine.inspectPage(p.pageIndex as number);
    case "renderPage":
      return engine.renderPage(p.pageIndex as number, (p.scale as number) ?? 1.5, {
        captureBaseline: Boolean(p.captureBaseline),
      });
    case "renderThumbnail":
      return engine.renderThumbnail(p.pageIndex as number, (p.scale as number) ?? 0.22);
    case "editText":
      return engine.editText(
        p.pageIndex as number,
        p.objectId as string,
        p.newText as string,
        p.options as Parameters<PdfJutsuEngine["editText"]>[3],
      );
    case "editLine":
      return engine.editLine(
        p.pageIndex as number,
        p.lineId as string,
        p.newText as string,
        p.options as Parameters<PdfJutsuEngine["editLine"]>[3],
      );
    case "editParagraph":
      return engine.editParagraph(
        p.pageIndex as number,
        p.paragraphId as string,
        p.newText as string,
        p.options as Parameters<PdfJutsuEngine["editParagraph"]>[3],
      );
    case "previewFontMatch":
      return engine.previewFontMatch(
        p.pageIndex as number,
        p.objectId as string,
        p.draftText as string,
        p.opts as Parameters<PdfJutsuEngine["previewFontMatch"]>[3],
      );
    case "previewLineFontMatch":
      return engine.previewLineFontMatch(
        p.pageIndex as number,
        p.lineId as string,
        p.draftText as string,
        p.opts as Parameters<PdfJutsuEngine["previewLineFontMatch"]>[3],
      );
    case "duplicateTextObject":
      return engine.duplicateTextObject(
        p.pageIndex as number,
        p.objectId as string,
        (p.dxPt as number | undefined) ?? 0,
        (p.dyPt as number | undefined) ?? -16,
      );
    case "listFallbackFonts":
      return engine.listFallbackFonts();
    case "searchText":
      return engine.searchText(p.query as string);
    case "addOverlayText":
      return engine.addOverlayText(
        p.pageIndex as number,
        p.text as string,
        p.xPt as number,
        p.yPt as number,
        p.fontSize as number | undefined,
      );
    case "moveObject":
      return engine.moveObject(
        p.pageIndex as number,
        p.objectIndex as number,
        p.dxPt as number,
        p.dyPt as number,
      );
    case "deleteObject":
      return engine.deleteObject(p.pageIndex as number, p.objectIndex as number);
    case "rotatePage":
      return engine.rotatePage(p.pageIndex as number, p.deltaDegrees as 90 | 180 | 270);
    case "deletePage":
      return engine.deletePage(p.pageIndex as number);
    case "reorderPages":
      return engine.reorderPages(p.newOrder as number[]);
    case "mergePdf":
      return engine.mergePdf(p.otherBytes as Uint8Array);
    case "extractPages":
      return engine.extractPages(p.pageIndices as number[]);
    case "undo":
      return engine.undo();
    case "redo":
      return engine.redo();
    case "registerUserFont":
      engine.registerUserFont(p.record as Parameters<PdfJutsuEngine["registerUserFont"]>[0]);
      return { registered: true };
    case "registerFallbackFont":
      engine.registerFallbackFont(
        p.key as string,
        p.record as Parameters<PdfJutsuEngine["registerFallbackFont"]>[1],
      );
      return { registered: true };
    case "saveDocument":
      return engine.saveDocument();
    case "computePageDiff":
      return engine.computePageDiff(p.pageIndex as number, (p.scale as number) ?? 1.5);
    case "getPerformanceMetrics":
      return engine.getPerformanceMetrics();
    default:
      throw new Error(`Unknown PDFJutsu worker RPC method: ${method}`);
  }
}

const workerScope = globalThis as unknown as {
  onmessage?: ((ev: MessageEvent<EngineRpcRequest>) => void) | null;
  postMessage?: (message: EngineRpcResponse) => void;
};

if (typeof workerScope.postMessage === "function") {
  workerScope.onmessage = async (event: MessageEvent<EngineRpcRequest>) => {
    const { id, method, payload } = event.data;
    try {
      const result = await dispatch(method, payload);
      workerScope.postMessage?.({ id, ok: true, result });
    } catch (err) {
      workerScope.postMessage?.({
        id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
