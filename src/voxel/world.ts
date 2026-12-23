import type { Vec3 } from '../core/coordinates';
import { scale } from '../core/coordinates';
import type { Terrain } from '../world/terrain';
import {
  CHUNK,
  DEPTH,
  cellAt,
  columnDir,
  createFaceGrid,
  buildEdgeMaps,
  neighborCell,
  type EdgeMap,
  type FaceGrid,
} from './faceGrid';
import type { FaceId } from '../core/coordinates';

export const AIR = 0;
export const GRASS = 1;
export const STONE = 2;
/** Unzerstörbarer Boden unter der abbautbaren Schicht: Minen-Löcher laufen nicht ins Void. */
export const BEDROCK = 3;
/** Erz: in Gesteinsadern eingestreut, liefert beim Abbau Barren-Rohstoff. */
export const ORE = 4;
/** Werkbank: platzierbarer Block, an dem man Rezepte herstellt. */
export const WORKBENCH = 5;

export const WORLDGEN_VERSION = 2;

/** Deterministischer Hash (ganzzahlig) auf [0, 1) – gleiche Eingabe, gleiches Ergebnis. */
function cellHash(face: number, i: number, j: number, k: number, salt: number): number {
  let h = (face * 374761393 + i * 668265263 + j * 2147483647 + k * 1274126177 + salt * 982451653) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

/**
 * Ader-Erz: Cluster in 4×4×4-Zellen (ca. 10 % davon), darin jede zweite Zelle.
 * Nur im Gestein und mindestens 4 m unter der Oberfläche.
 */
function isOreAt(face: number, i: number, j: number, k: number): boolean {
  const ci = Math.floor(i / 4);
  const cj = Math.floor(j / 4);
  const ck = Math.floor(k / 4);
  return cellHash(face, ci, cj, ck, 7) < 0.1 && cellHash(face, i, j, k, 11) < 0.5;
}

/**
 * Ungeänderter Terrain-Block einer Zelle (ohne Edits). Gemeinsam genutzt von der
 * Welt und vom Chunk-Worker, damit beide identisch erzeugen.
 */
export function baseBlock(face: number, i: number, j: number, k: number, s: number): number {
  if (k === s) return GRASS;
  if (k < s && k >= s - DEPTH) return k <= s - 4 && isOreAt(face, i, j, k) ? ORE : STONE;
  if (k === s - DEPTH - 1) return BEDROCK;
  return AIR;
}
/** Maximale Bauhöhe über der Terrain-Oberfläche (Blöcke); Streaming deckt genau diese Höhe ab. */
export const BUILD_HEADROOM = 12;
/** Wie weit die Stützsuche unter den Füßen maximal nach unten schaut (Blöcke). */
const SUPPORT_SCAN = 64;

/** Speicherschlüssel pro Welt (Seed + Radius): Edits verschiedener Welten bleiben getrennt. */
export function saveKeyFor(seed: number, radius: number): string {
  return `voxelverse-world-v${WORLDGEN_VERSION}:${seed}:${radius}`;
}

export interface ChunkCoord {
  face: FaceId;
  cx: number;
  cy: number;
  cz: number;
}

export function chunkKey(c: ChunkCoord): string {
  return `${c.face}:${c.cx}:${c.cy}:${c.cz}`;
}

export class VoxelWorld {
  readonly grid: FaceGrid;
  readonly edits = new Map<string, number>();
  private readonly maps: Map<string, EdgeMap>;
  private readonly surfaceCache = new Map<string, number>();

  constructor(
    radius: number,
    readonly terrain: Terrain,
  ) {
    this.grid = createFaceGrid(radius);
    this.maps = buildEdgeMaps(this.grid);
  }

  private key(face: FaceId, i: number, j: number, k: number): string {
    return `${face}:${i}:${j}:${k}`;
  }

  surfaceK(face: FaceId, i: number, j: number): number {
    const ck = `${face}:${i}:${j}`;
    let s = this.surfaceCache.get(ck);
    if (s === undefined) {
      s = Math.round(this.terrain.heightAt(columnDir(this.grid, face, i, j)));
      this.surfaceCache.set(ck, s);
    }
    return s;
  }

  normalizeCell(face: FaceId, i: number, j: number): { face: FaceId; i: number; j: number } {
    const size = this.grid.size;
    if (i >= 0 && i < size && j >= 0 && j < size) return { face, i, j };
    // Ecken (beide Achsen drüber): zwei Kantenschritte nacheinander, denn die
    // Edge-Maps sind nur für Einzelachsen definiert. Nach dem ersten Schritt
    // kann der Überhang auf der anderen Achse liegen (Achsentausch).
    let f = face;
    let ni = i;
    let nj = j;
    for (let step = 0; step < 2; step++) {
      if (ni >= 0 && ni < size && nj >= 0 && nj < size) break;
      if (ni < 0 || ni >= size) {
        const di = ni < 0 ? -1 : 1;
        const r = neighborCell(this.grid, this.maps, f, ni - di, nj, di, 0);
        f = r.face;
        ni = r.i;
        nj = r.j;
      } else {
        const dj = nj < 0 ? -1 : 1;
        const r = neighborCell(this.grid, this.maps, f, ni, nj - dj, 0, dj);
        f = r.face;
        ni = r.i;
        nj = r.j;
      }
    }
    return { face: f, i: ni, j: nj };
  }

  /**
   * Exakte Zuordnung einer Säule (auch weit außerhalb der Face) auf die Nachbarfläche
   * über ihre Richtung. Für grobe Ebenen, deren Randspalten über mehr als eine Zelle
   * hinausragen; normalizeCell deckt nur einen Schritt ab.
   */
  normalizeExact(face: FaceId, i: number, j: number): { face: FaceId; i: number; j: number } {
    const size = this.grid.size;
    if (i >= 0 && i < size && j >= 0 && j < size) return { face, i, j };
    const c = cellAt(this.grid, scale(columnDir(this.grid, face, i, j), this.grid.radius));
    return { face: c.face, i: c.i, j: c.j };
  }

  getBlock(face: FaceId, i: number, j: number, k: number): number {
    if (i < 0 || i >= this.grid.size || j < 0 || j >= this.grid.size) {
      const n = this.normalizeCell(face, i, j);
      return this.getBlock(n.face, n.i, n.j, k);
    }
    const edit = this.edits.get(this.key(face, i, j, k));
    if (edit !== undefined) return edit;
    return baseBlock(face, i, j, k, this.surfaceK(face, i, j));
  }

  /** Zähler für jede Änderung an den Edits; Worker-Caches werden daran invalidiert. */
  revision = 0;

  setBlock(face: FaceId, i: number, j: number, k: number, id: number): void {
    this.edits.set(this.key(face, i, j, k), id);
    this.revision++;
  }

  solidAt(p: Vec3): boolean {
    const c = cellAt(this.grid, p);
    return this.getBlock(c.face, c.i, c.j, c.k) !== AIR;
  }

  /**
   * Radius der Oberseite des höchsten soliden Blocks unter/auf Höhe von p (Kollisions-
   * Stütze). Anders als groundRadiusAt (oberster Block der Säule) landet man so unter
   * Dächern und in Tunneln auf dem richtigen Boden.
   */
  supportRadius(p: Vec3): number {
    const c = cellAt(this.grid, p);
    for (let k = c.k; k > c.k - SUPPORT_SCAN; k--) {
      if (this.getBlock(c.face, c.i, c.j, k) !== AIR) return this.grid.radius + k + 1;
    }
    return this.grid.radius + c.k - SUPPORT_SCAN + 1;
  }

  /** Oberster solider Block einer Säule inkl. Edits; -Infinity wenn keine. */
  topK(face: FaceId, i: number, j: number): number {
    const s = this.surfaceK(face, i, j);
    for (let k = s + BUILD_HEADROOM; k >= s - DEPTH; k--) {
      if (this.getBlock(face, i, j, k) !== AIR) return k;
    }
    return s - DEPTH - 1;
  }

  groundRadiusAt(dir: Vec3): number {
    const c = cellAt(this.grid, scale(dir, this.grid.radius + 40));
    return this.grid.radius + this.topK(c.face, c.i, c.j) + 1;
  }

  chunkOf(face: FaceId, i: number, j: number, k: number): ChunkCoord {
    return {
      face,
      cx: Math.floor(i / CHUNK),
      cy: Math.floor(j / CHUNK),
      cz: Math.floor(k / CHUNK),
    };
  }

  /** `extra` (z. B. Inventar) wird neben Seed/Version/Edits gespeichert. */
  serialize(extra: Record<string, unknown> = {}): string {
    return JSON.stringify({
      ...extra,
      seed: this.terrain.seed,
      radius: this.grid.radius,
      worldgenVersion: WORLDGEN_VERSION,
      edits: [...this.edits.entries()],
    });
  }

  /**
   * Lädt Edits, wenn Seed, Radius und worldgenVersion passen. Ältere Saves ohne
   * Radius-Feld (vor dem Schlüssel pro Welt) gelten als passend, sofern Seed und
   * Version stimmen. Nicht passende Saves werden nicht angefasst.
   */
  loadEdits(json: string): boolean {
    try {
      const data = JSON.parse(json) as {
        seed: number;
        radius?: number;
        worldgenVersion: number;
        edits: [string, number][];
      };
      if (data.seed !== this.terrain.seed || data.worldgenVersion !== WORLDGEN_VERSION) return false;
      if (data.radius !== undefined && data.radius !== this.grid.radius) return false;
      if (!Array.isArray(data.edits)) return false;
      this.edits.clear();
      for (const [k, v] of data.edits) this.edits.set(k, v);
      this.revision++;
      return true;
    } catch {
      return false;
    }
  }
}
