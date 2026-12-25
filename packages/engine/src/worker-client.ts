import type { EngineRpcRequest, EngineRpcResponse } from "./worker.js";

/**
 * Typed RPC client for driving the PDFJutsu Web Worker off the main UI thread.
 */
export class PdfJutsuWorkerClient {
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();

  constructor(private readonly worker: Worker) {
    this.worker.onmessage = (event: MessageEvent<EngineRpcResponse>) => {
      const msg = event.data;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      if (msg.ok) {
        entry.resolve(msg.result);
      } else {
        entry.reject(new Error(msg.error || "Unknown worker error"));
      }
    };
  }

  call<T = unknown>(method: string, payload?: Record<string, unknown>): Promise<T> {
    const id = this.nextId++;
    const req: EngineRpcRequest = { id, method, payload };
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.worker.postMessage(req);
    });
  }

  terminate(): void {
    this.worker.terminate();
    for (const entry of this.pending.values()) {
      entry.reject(new Error("Worker terminated"));
    }
    this.pending.clear();
  }
}
