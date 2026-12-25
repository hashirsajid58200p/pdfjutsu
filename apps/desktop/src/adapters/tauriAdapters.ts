import type { FileAdapter, FontAdapter, FontBinaryRecord } from "@pdfjutsu/shared";

interface TauriGlobal {
  core?: {
    invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
}

function getTauriInvoke(): (<T>(cmd: string, args?: Record<string, unknown>) => Promise<T>) | null {
  const g = (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;
  return typeof g?.core?.invoke === "function" ? g.core.invoke : null;
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function encodeBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function createTauriFontAdapter(): FontAdapter {
  return {
    async findLocalFont(query): Promise<FontBinaryRecord | null> {
      const invoke = getTauriInvoke();
      if (!invoke) return null;
      const hit = await invoke<{
        name: string;
        family: string;
        weight: number;
        italic: boolean;
        bytesBase64: string;
      } | null>("find_system_font", {
        query: {
          baseName: query.baseName,
          family: query.family,
          weight: query.weight,
          italic: query.italic,
        },
      });
      if (!hit) return null;
      return {
        name: hit.name,
        family: hit.family,
        weight: hit.weight,
        italic: hit.italic,
        tier: 2,
        bytes: decodeBase64(hit.bytesBase64),
      };
    },
    async listInstalledFamilies(): Promise<string[]> {
      const invoke = getTauriInvoke();
      if (!invoke) return [];
      return invoke<string[]>("list_system_fonts");
    },
  };
}

export function createTauriFileAdapter(): FileAdapter {
  return {
    async pickOpenPdf() {
      return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "application/pdf,.pdf";
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return resolve(null);
          resolve({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
        };
        input.click();
      });
    },
    async savePdf(bytes, suggestedName, options) {
      const invoke = getTauriInvoke();
      if (invoke && options?.targetPath) {
        const savedPath = await invoke<string>("save_local_pdf_atomic", {
          path: options.targetPath,
          bytesBase64: encodeBase64(bytes),
          forceCopy: Boolean(options.forceCopy),
        });
        return { saved: true, path: savedPath };
      }

      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = suggestedName;
      a.click();
      URL.revokeObjectURL(url);
      return { saved: true };
    },
  };
}

export async function loadInitialDesktopPdf(): Promise<{
  fileName: string;
  filePath: string;
  bytes: Uint8Array;
} | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  const argPath = await invoke<string | null>("take_initial_file_arg");
  if (!argPath) return null;
  const loaded = await invoke<{ path: string; fileName: string; bytesBase64: string }>(
    "read_local_pdf",
    { path: argPath },
  );
  return {
    fileName: loaded.fileName,
    filePath: loaded.path,
    bytes: decodeBase64(loaded.bytesBase64),
  };
}
