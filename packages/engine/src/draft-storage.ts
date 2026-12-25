import type { StorageAdapter } from "@pdfjutsu/shared";

const DB_NAME = "pdfjutsu_local_v1";
const DRAFT_STORE = "drafts";
const FONT_STORE = "fonts";

interface StoredDraftRow {
  docId: string;
  bytes: ArrayBuffer;
  meta: Record<string, unknown>;
  updatedAt: number;
}

interface StoredFontRow {
  fontKey: string;
  bytes: ArrayBuffer;
  cachedAt: number;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DRAFT_STORE)) {
        db.createObjectStore(DRAFT_STORE, { keyPath: "docId" });
      }
      if (!db.objectStoreNames.contains(FONT_STORE)) {
        db.createObjectStore(FONT_STORE, { keyPath: "fontKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

/**
 * Browser / Extension crash-safe local storage adapter using IndexedDB
 * (with automatic in-memory fallback when IndexedDB is unavailable, e.g. Node tests).
 * Zero cloud uploads — every draft & cached open-source font stays strictly on-device.
 */
export class LocalDraftStorageAdapter implements StorageAdapter {
  private readonly memoryDrafts = new Map<string, { bytes: Uint8Array; meta: Record<string, unknown> }>();
  private readonly memoryFonts = new Map<string, Uint8Array>();

  private get hasIdb(): boolean {
    return typeof indexedDB !== "undefined";
  }

  async saveDraft(docId: string, bytes: Uint8Array, meta: Record<string, unknown>): Promise<void> {
    const stampedMeta = { ...meta, updatedAt: Date.now(), byteLength: bytes.byteLength };
    if (!this.hasIdb) {
      this.memoryDrafts.set(docId, { bytes: new Uint8Array(bytes), meta: stampedMeta });
      return;
    }
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, "readwrite");
      const copy = new Uint8Array(bytes);
      const row: StoredDraftRow = {
        docId,
        bytes: copy.buffer,
        meta: stampedMeta,
        updatedAt: Date.now(),
      };
      tx.objectStore(DRAFT_STORE).put(row);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }

  async loadDraft(docId: string): Promise<{ bytes: Uint8Array; meta: Record<string, unknown> } | null> {
    if (!this.hasIdb) {
      const hit = this.memoryDrafts.get(docId);
      return hit ? { bytes: new Uint8Array(hit.bytes), meta: { ...hit.meta } } : null;
    }
    const db = await openIdb();
    const row = await new Promise<StoredDraftRow | undefined>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, "readonly");
      const req = tx.objectStore(DRAFT_STORE).get(docId);
      req.onsuccess = () => resolve(req.result as StoredDraftRow | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!row) return null;
    return { bytes: new Uint8Array(row.bytes), meta: row.meta };
  }

  async listDrafts(): Promise<Array<{ docId: string; meta: Record<string, unknown> }>> {
    if (!this.hasIdb) {
      return Array.from(this.memoryDrafts.entries()).map(([docId, val]) => ({
        docId,
        meta: val.meta,
      }));
    }
    const db = await openIdb();
    const rows = await new Promise<StoredDraftRow[]>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, "readonly");
      const req = tx.objectStore(DRAFT_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredDraftRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((r) => ({ docId: r.docId, meta: r.meta }));
  }

  async deleteDraft(docId: string): Promise<void> {
    if (!this.hasIdb) {
      this.memoryDrafts.delete(docId);
      return;
    }
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFT_STORE, "readwrite");
      tx.objectStore(DRAFT_STORE).delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }

  async getCachedFont(fontKey: string): Promise<Uint8Array | null> {
    if (!this.hasIdb) {
      const hit = this.memoryFonts.get(fontKey);
      return hit ? new Uint8Array(hit) : null;
    }
    const db = await openIdb();
    const row = await new Promise<StoredFontRow | undefined>((resolve, reject) => {
      const tx = db.transaction(FONT_STORE, "readonly");
      const req = tx.objectStore(FONT_STORE).get(fontKey);
      req.onsuccess = () => resolve(req.result as StoredFontRow | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return row ? new Uint8Array(row.bytes) : null;
  }

  async putCachedFont(fontKey: string, bytes: Uint8Array): Promise<void> {
    if (!this.hasIdb) {
      this.memoryFonts.set(fontKey, new Uint8Array(bytes));
      return;
    }
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(FONT_STORE, "readwrite");
      const copy = new Uint8Array(bytes);
      const row: StoredFontRow = { fontKey, bytes: copy.buffer, cachedAt: Date.now() };
      tx.objectStore(FONT_STORE).put(row);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }
}

/** Proposes a safe non-overwriting filename for digitally signed PDFs. */
export function proposeSafeCopyFilename(originalName: string): string {
  if (/\.pdf$/i.test(originalName)) {
    return originalName.replace(/\.pdf$/i, "-edited.pdf");
  }
  return `${originalName}-edited.pdf`;
}
