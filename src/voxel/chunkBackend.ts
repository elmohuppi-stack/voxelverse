import { ChunkWorkerCore } from './chunkWorkerCore';
import type { ChunkRequest, ChunkResponse } from './chunkProtocol';
import type { ChunkCoord } from './world';

export type EditSnapshot = () => [string, number][];

export interface ChunkBackend {
  /**
   * Stellt einen Chunk-Build in die Warteschlange. `getEdits` wird nur aufgerufen,
   * wenn der Worker die Revision `rev` noch nicht hält (sonst spart man die Kopie).
   */
  build(id: number, coord: ChunkCoord, rev: number, getEdits: EditSnapshot, step?: number): void;
  onBuilt(cb: (res: ChunkResponse) => void): void;
  dispose(): void;
}

export function defaultPoolSize(): number {
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 2) : 2;
  return Math.min(3, Math.max(1, cores - 1));
}

/** Wie oft ein abgestürzter Worker neu gestartet wird, bevor auf den Hauptthread umgeschaltet wird. */
const MAX_RESTARTS = 5;

interface Pending {
  coord: ChunkCoord;
  rev: number;
  getEdits: EditSnapshot;
  worker: number;
  /** Blockgröße (m). Grobe Ebenen tragen keine Edits und berühren den Edit-Stand nicht. */
  step: number;
}

/**
 * Worker-Pool; Ergebnisse kommen asynchron mit Transferable-Buffer zurück (E11).
 * Stürzt ein Worker ab, wird er ersetzt und seine offenen Requests werden erneut
 * gesendet. Nach MAX_RESTARTS Abstürzen rechnet alles im Hauptthread weiter (Fallback),
 * statt in einer Neustart-Schleife zu hängen.
 */
export class WorkerBackend implements ChunkBackend {
  private workers: Worker[] = [];
  /** Letzte Revision, die jeder Worker bereits hält (-1 = leer). */
  private workerRev: number[] = [];
  private pending = new Map<number, Pending>();
  private next = 0;
  private restarts = 0;
  private fallback: SyncBackend | null = null;
  private cb: ((res: ChunkResponse) => void) | null = null;

  constructor(
    private readonly seed: number,
    private readonly radius: number,
    private readonly flat: boolean = false,
    private readonly count: number = defaultPoolSize(),
  ) {
    for (let n = 0; n < count; n++) this.spawn(n);
  }

  private spawn(idx: number): void {
    const w = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<ChunkResponse>) => this.emit(e.data);
    w.onerror = (e) => {
      console.error('Chunk-Worker abgestürzt, wird neu gestartet', e.message);
      this.restart(idx);
    };
    this.workers[idx] = w;
    this.workerRev[idx] = -1;
  }

  private restart(idx: number): void {
    this.workers[idx]?.terminate();
    this.restarts++;
    if (this.restarts > MAX_RESTARTS) {
      this.useFallback();
      return;
    }
    this.spawn(idx);
    for (const [id, p] of this.pending) if (p.worker === idx) this.send(idx, id, p);
  }

  private useFallback(): void {
    console.error('Chunk-Worker instabil: Umschalten auf Hauptthread-Generierung');
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.fallback = new SyncBackend(this.seed, this.radius, this.flat);
    this.fallback.onBuilt((res) => this.emit(res));
    for (const [id, p] of this.pending) this.fallback.build(id, p.coord, p.rev, p.getEdits, p.step);
  }

  private emit(res: ChunkResponse): void {
    this.pending.delete(res.id);
    this.cb?.(res);
  }

  private send(idx: number, id: number, p: Pending): void {
    const fine = p.step === 1;
    const sendEdits = fine && this.workerRev[idx] !== p.rev;
    const req: ChunkRequest = {
      type: 'build',
      id,
      seed: this.seed,
      radius: this.radius,
      flat: this.flat,
      coord: p.coord,
      rev: p.rev,
      step: p.step,
    };
    if (sendEdits) req.edits = p.getEdits();
    if (fine) this.workerRev[idx] = p.rev;
    p.worker = idx;
    this.workers[idx].postMessage(req);
  }

  build(id: number, coord: ChunkCoord, rev: number, getEdits: EditSnapshot, step = 1): void {
    const p: Pending = { coord, rev, getEdits, worker: 0, step };
    this.pending.set(id, p);
    if (this.fallback) {
      this.fallback.build(id, coord, rev, getEdits, step);
      return;
    }
    const idx = this.next % this.count;
    this.next++;
    this.send(idx, id, p);
  }

  onBuilt(cb: (res: ChunkResponse) => void): void {
    this.cb = cb;
  }

  dispose(): void {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.pending.clear();
  }
}

/** Fallback ohne Worker (Headless/Tests/Notfall): gleiche Logik, synchron im Aufrufer. */
export class SyncBackend implements ChunkBackend {
  private readonly core = new ChunkWorkerCore();
  private cb: ((res: ChunkResponse) => void) | null = null;
  private lastRev = -1;

  constructor(
    private readonly seed: number,
    private readonly radius: number,
    private readonly flat: boolean = false,
  ) {}

  build(id: number, coord: ChunkCoord, rev: number, getEdits: EditSnapshot, step = 1): void {
    const fine = step === 1;
    const edits = fine && rev !== this.lastRev ? getEdits() : undefined;
    if (fine) this.lastRev = rev;
    const res = this.core.handle({
      type: 'build',
      id,
      seed: this.seed,
      radius: this.radius,
      flat: this.flat,
      coord,
      rev,
      edits,
      step,
    });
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
