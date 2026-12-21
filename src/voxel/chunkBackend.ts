import { ChunkWorkerCore } from './chunkWorkerCore';
import type { ChunkRequest, ChunkResponse } from './chunkProtocol';
import type { ChunkCoord } from './world';

export interface ChunkBackend {
  build(id: number, coord: ChunkCoord, edits: [string, number][]): void;
  onBuilt(cb: (res: ChunkResponse) => void): void;
  dispose(): void;
}

export function defaultPoolSize(): number {
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 2) : 2;
  return Math.min(3, Math.max(1, cores - 1));
}

/** Worker-Pool; Ergebnisse kommen asynchron mit Transferable-Buffer zurück (E11). */
export class WorkerBackend implements ChunkBackend {
  private readonly workers: Worker[] = [];
  private next = 0;
  private cb: ((res: ChunkResponse) => void) | null = null;

  constructor(
    private readonly seed: number,
    private readonly radius: number,
    private readonly flat: boolean = false,
    count: number = defaultPoolSize(),
  ) {
    for (let n = 0; n < count; n++) {
      const w = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<ChunkResponse>) => this.cb?.(e.data);
      this.workers.push(w);
    }
  }

  build(id: number, coord: ChunkCoord, edits: [string, number][]): void {
    const req: ChunkRequest = { type: 'build', id, seed: this.seed, radius: this.radius, flat: this.flat, coord, edits };
    this.workers[this.next % this.workers.length].postMessage(req);
    this.next++;
  }

  onBuilt(cb: (res: ChunkResponse) => void): void {
    this.cb = cb;
  }

  dispose(): void {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
  }
}

/** Fallback ohne Worker (Headless/Tests): gleiche Logik, synchron im Aufrufer. */
export class SyncBackend implements ChunkBackend {
  private readonly core = new ChunkWorkerCore();
  private cb: ((res: ChunkResponse) => void) | null = null;

  constructor(
    private readonly seed: number,
    private readonly radius: number,
    private readonly flat: boolean = false,
  ) {}

  build(id: number, coord: ChunkCoord, edits: [string, number][]): void {
    const res = this.core.handle({ type: 'build', id, seed: this.seed, radius: this.radius, flat: this.flat, coord, edits });
    this.cb?.(res);
  }

  onBuilt(cb: (res: ChunkResponse) => void): void {
    this.cb = cb;
  }

  dispose(): void {}
}

export function createBackend(seed: number, radius: number, flat = false): ChunkBackend {
  if (typeof Worker === 'undefined') return new SyncBackend(seed, radius, flat);
  return new WorkerBackend(seed, radius, flat);
}
