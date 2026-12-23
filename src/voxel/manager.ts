import * as THREE from 'three';
import type { FaceId, Vec3 } from '../core/coordinates';
import { scale, faceUVToDir } from '../core/coordinates';
import { bandMargin, selectsCenter } from '../core/bandSelect';
import {
  CHUNK,
  DEPTH,
  DIRS2,
  buildEdgeMaps,
  cellAt,
  neighborCell,
  type EdgeMap,
  type FaceGrid,
} from './faceGrid';
import type { ChunkBackend } from './chunkBackend';
import type { ChunkResponse } from './chunkProtocol';
import { BUILD_HEADROOM, chunkKey, type ChunkCoord, type VoxelWorld } from './world';

export const VIEW_RADIUS_M = 200;

/** Ring-Optionen: Blockgröße und Radiusband (m). Standard = bisheriger Voxel-Nahbereich. */
export interface ChunkManagerOptions {
  step?: number;
  innerM?: number;
  outerM?: number;
}
const STREAM_MARGIN = CHUNK; // Überhang, damit die Fog-Grenze nie vor der Chunk-Grenze liegt
/** Äußere Reichweite des Feinmanagers (m); der Voxel-LOD-Ring beginnt dort. */
export const FINE_OUTER_M = VIEW_RADIUS_M + STREAM_MARGIN;
const MAX_IN_FLIGHT = 6;
const UPLOADS_PER_FRAME = 3;
const SURFACE_MARGIN = 4; // Terrainvariation innerhalb einer Chunk-Säule
const GEN_WINDOW = 60;

interface QueueItem {
  coord: ChunkCoord;
  key: string;
  dist: number;
}

export interface ManagerStats {
  loaded: number;
  wanted: number;
  queued: number;
  inFlight: number;
  genAvgMs: number;
  genMaxMs: number;
  builtPerSec: number;
  coveredRadius: number;
}

interface SurfaceColumn {
  face: FaceId;
  cx: number;
  cy: number;
  dist: number;
  czMin: number;
  czMax: number;
}

/**
 * Streamt Voxel-Chunks im Sichtradius um den Spieler. Generierung + Meshing
 * laufen im Worker (S3); der Hauptthread wrappt nur noch Transferable-Buffer
 * in Geometrien (budgetiert pro Frame) und verwaltet Prioritäten/Edits.
 */
export class ChunkManager {
  readonly meshes = new Map<string, THREE.Mesh>();
  private readonly maps: Map<string, EdgeMap>;
  private readonly material: THREE.Material;
  private queue: QueueItem[] = [];
  private queued = new Set<string>();
  private inFlight = new Map<number, string>();
  private inFlightKeys = new Set<string>();
  private latest = new Map<string, number>();
  private inbox: ChunkResponse[] = [];
  private wanted = new Set<string>();
  private distByKey = new Map<string, number>();
  private empty = new Set<string>();
  private nextId = 1;
  private sortDirty = false;
  /** Vorausschau-Punkt (Richtung · R) der letzten Sortierung. */
  private sortLead: Vec3 | null = null;
  private colPoint = new Map<string, Vec3>();
  private genSamples: number[] = [];
  private builtTimes: number[] = [];
  private surfaceCols: SurfaceColumn[] = [];
  private covered = 0;
  private reach = VIEW_RADIUS_M + STREAM_MARGIN;
  private playerRho = 0;
  private colRange = new Map<string, { sMin: number; sMax: number }>();
  /** Blockgröße (m) dieses Managers: 1 = Voxel-Nahbereich, 2/4/8 = LOD-Ring. */
  private readonly step: number;
  /** Chunk-Spanne in Zellen (CHUNK · step). */
  private readonly span: number;
  /** Ring: Säulen näher als dieser Abstand (m) bleiben beim Feinraster. */
  private readonly innerM: number;
  /** Äußerer Streifenradius (m). */
  private readonly outerM: number;

  constructor(
    private readonly world: VoxelWorld,
    private readonly g: FaceGrid,
    // S4: Container ist die origin-rebaste worldRoot-Gruppe (planet-lokal), nicht die Scene.
    private readonly parent: THREE.Object3D,
    private readonly backend: ChunkBackend,
    material?: THREE.Material,
    opts: ChunkManagerOptions = {},
  ) {
    this.step = opts.step ?? 1;
    this.span = CHUNK * this.step;
    this.innerM = opts.innerM ?? 0;
    this.outerM = opts.outerM ?? FINE_OUTER_M;
    this.material =
      material ??
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    this.maps = buildEdgeMaps(g);
    backend.onBuilt((res) => this.inbox.push(res));
  }

  /**
   * `leadPos`: wo der Spieler gleich sein wird (Generation-Horizont). Die Auswahl bleibt
   * um den Spieler, aber Chunks am Vorausschau-Punkt werden bevorzugt gebaut.
   */
  update(playerPos: Vec3, leadPos?: Vec3): void {
    const c = cellAt(this.g, scale(playerPos, 1));
    const u = c.i + 0.5;
    const v = c.j + 0.5;
    // Planar-Abstand des Spielers vom Face-Mittelpunkt (Meter) – nötig, um die
    // Planar-Abdeckung in Bogen-/Sehnenmaß für die Heightfield-Maske umzurechnen.
    this.playerRho = Math.hypot(u - this.g.half, v - this.g.half);
    // Auswahl reicht eine halbe Chunk-Diagonale über die Außenkante; der Shader schneidet hart.
    const reach = this.outerM + bandMargin(this.span);
    this.reach = reach;

    this.wanted = new Set<string>();
    this.distByKey = new Map<string, number>();
    this.surfaceCols = [];
    this.addDisc(c.face, u, v, reach, 0);

    const edgeDist = (di: number, dj: number): number =>
      di === 1 ? this.g.size - u : di === -1 ? u : dj === 1 ? this.g.size - v : v;
    for (const [di, dj] of DIRS2) {
      const d = edgeDist(di, dj);
      if (d <= reach) this.addEdgeDisc(c.face, di, dj, u, v, d, reach);
    }
    // Ecken: dritte Face diagonal über die Ecke, Restbudget nach beiden Kanten.
    for (const di of [1, -1]) {
      for (const dj of [1, -1]) {
        const d1 = edgeDist(di, 0);
        const d2 = edgeDist(0, dj);
        const rest = reach - d1 - d2;
        if (rest > 0) this.addCornerDisc(c.face, di, dj, d1 + d2, rest);
      }
    }

    for (const [key, mesh] of this.meshes) {
      if (!this.wanted.has(key)) {
        this.parent.remove(mesh);
        mesh.geometry.dispose();
        this.meshes.delete(key);
        this.empty.delete(key);
        this.latest.delete(key);
      }
    }
    for (const key of this.empty) {
      if (!this.wanted.has(key)) this.empty.delete(key);
    }
    // Veraltete Guard-Einträge abbauen (Chunk nicht mehr wanted und nichts laufend),
    // sonst blockiert ein alter latest-Eintrag das erneute Anfordern beim Zurückkehren.
    for (const key of this.latest.keys()) {
      if (!this.wanted.has(key) && !this.inFlightKeys.has(key)) this.latest.delete(key);
    }
    this.queue = this.queue.filter((item) => {
      const keep = this.wanted.has(item.key);
      if (!keep) this.queued.delete(item.key);
      return keep;
    });

    for (const key of this.wanted) {
      if (this.meshes.has(key) || this.empty.has(key) || this.queued.has(key) || this.inFlightKeys.has(key)) continue;
      const dist = this.distByKey.get(key) ?? 0;
      this.queued.add(key);
      this.queue.push({ coord: this.parseKey(key), key, dist });
      this.sortDirty = true;
    }
    const lead = leadPos ? this.onSurface(leadPos) : null;
    const moved = lead && this.sortLead
      ? Math.hypot(lead.x - this.sortLead.x, lead.y - this.sortLead.y, lead.z - this.sortLead.z) > this.span / 2
      : lead !== this.sortLead;
    if (this.sortDirty || moved) {
      this.sortLead = lead;
      // Nah am Spieler oder nah am Vorausschau-Punkt zählt gleich viel.
      const rank = new Map<string, number>();
      for (const item of this.queue) {
        rank.set(item.key, lead ? Math.min(item.dist, this.leadDistance(item.coord, lead)) : item.dist);
      }
      // Bei gleicher Distanz: vertikale Nähe zum Spieler zuerst (Boden unter den Füßen).
      const pcz = Math.floor(c.k / this.span);
      this.queue.sort(
        (a, b) =>
          rank.get(a.key)! - rank.get(b.key)! ||
          Math.abs(a.coord.cz - pcz) - Math.abs(b.coord.cz - pcz),
      );
      this.sortDirty = false;
    }
    while (this.inFlight.size < MAX_IN_FLIGHT && this.queue.length > 0) {
      const item = this.queue.shift()!;
      this.queued.delete(item.key);
      this.dispatch(item.coord, item.key);
    }

    this.applyInbox();
    this.covered = this.computeCoveredRadius();
  }

  /**
   * Radius, bis zu dem die Oberfläche lückenlos mit Voxel-Meshes abgedeckt ist.
   * Die Heightfield-Maske darf nie größer sein, sonst entsteht ein Loch bis zum
   * Himmel, solange Chunks noch streamen (S3/S4-Nachzug).
   */
  private computeCoveredRadius(): number {
    let nearest = Infinity;
    for (const col of this.surfaceCols) {
      if (col.dist - this.span >= nearest) continue;
      for (let cz = col.czMin; cz <= col.czMax; cz++) {
        const key = chunkKey({ face: col.face, cx: col.cx, cy: col.cy, cz });
        // Luft-Chunks (empty) sind ein gültiges Ergebnis und decken ab – sonst
        // bleibt die Maske dauerhaft klein und Heightfield scheint durch Minen-Löcher.
        if (!this.meshes.has(key) && !this.empty.has(key)) {
          nearest = Math.min(nearest, col.dist);
          break;
        }
      }
    }
    // Vollständig abgedeckt = endlicher Wert (nicht Infinity): bei Infinity discarded
    // der Shader `distance(...) < uMaskRadius` die ganze glatte Kuppel, und der
    // Blend-Ring smoothstep(Inf, Inf+ring) wird NaN. Säulen werden nach ihrem
    // Mittelpunkt ausgewählt, der Rand ist also gezackt: lückenlos ist nur reach
    // minus die halbe Chunk-Diagonale.
    return nearest === Infinity
      ? this.reach - this.span * Math.SQRT1_2
      : Math.max(0, nearest - this.span);
  }

  get coveredRadius(): number {
    return this.covered;
  }

  /** Planar-Abstand (m) vom Face-Mittelpunkt, aus der letzten `update`-Position. */
  get playerRhoFromFaceCenter(): number {
    return this.playerRho;
  }

  /** Chunk des Cells + alle angrenzenden Chunks neu meshen (Edit an Grenzen). */
  remeshAround(face: FaceId, i: number, j: number, k: number): void {
    const keys = new Set<string>();
    keys.add(chunkKey(this.world.chunkOf(face, i, j, k)));
    for (const [di, dj, dk] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ]) {
      const n = this.world.normalizeCell(face, i + di, j + dj);
      keys.add(chunkKey(this.world.chunkOf(n.face, n.i, n.j, k + dk)));
    }
    for (const key of keys) {
      // Auch laufende (noch nicht geladene) Requests invalidieren, sonst kommt
      // ihr Ergebnis mit altem Edit-Stand an und wird akzeptiert.
      if (!this.meshes.has(key) && !this.empty.has(key) && !this.inFlightKeys.has(key)) continue;
      this.empty.delete(key);
      this.queue = this.queue.filter((item) => item.key !== key);
      this.queued.delete(key);
      this.dispatch(this.parseKey(key), key, true);
    }
  }

  get loadedCount(): number {
    return this.meshes.size;
  }

  stats(): ManagerStats {
    const now = performance.now();
    this.builtTimes = this.builtTimes.filter((t) => now - t < 1000);
    const avg = this.genSamples.length
      ? this.genSamples.reduce((a, b) => a + b, 0) / this.genSamples.length
      : 0;
    const max = this.genSamples.length ? Math.max(...this.genSamples) : 0;
    return {
      loaded: this.meshes.size,
      wanted: this.wanted.size,
      queued: this.queue.length,
      inFlight: this.inFlight.size,
      genAvgMs: avg,
      genMaxMs: max,
      builtPerSec: this.builtTimes.length,
      coveredRadius: this.covered,
    };
  }

  dispose(): void {
    this.backend.dispose();
    for (const mesh of this.meshes.values()) {
      this.parent.remove(mesh);
      mesh.geometry.dispose();
    }
    this.meshes.clear();
    this.material.dispose();
  }

  private dispatch(coord: ChunkCoord, key: string, priority = false): void {
    const id = this.nextId++;
    this.latest.set(key, id);
    this.inFlight.set(id, key);
    this.inFlightKeys.add(key);
    if (priority) this.sortDirty = true;
    this.backend.build(id, coord, this.world.revision, () => [...this.world.edits.entries()], this.step);
  }

  private applyInbox(): void {
    let uploads = 0;
    while (this.inbox.length > 0 && uploads < UPLOADS_PER_FRAME) {
      const res = this.inbox.shift()!;
      this.inFlight.delete(res.id);
      const key = chunkKey(res.coord);
      if (this.latest.get(key) === res.id) this.inFlightKeys.delete(key);
      if (this.latest.get(key) !== res.id) continue; // veraltet (Edit oder neuerer Request)
      if (!this.wanted.has(key)) continue; // inzwischen weggelaufen
      this.genSamples.push(res.genMs);
      if (this.genSamples.length > GEN_WINDOW) this.genSamples.shift();
      this.builtTimes.push(performance.now());
      const old = this.meshes.get(key);
      if (old) {
        this.parent.remove(old);
        old.geometry.dispose();
        this.meshes.delete(key);
      }
      if (!res.mesh) {
        this.empty.add(key);
        continue;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(res.mesh.positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(res.mesh.colors, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(res.mesh.uvs, 2));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, this.material);
      this.parent.add(mesh);
      this.meshes.set(key, mesh);
      this.empty.delete(key);
      uploads++;
    }
  }

  private onSurface(p: Vec3): Vec3 {
    return scale(p, this.g.radius / Math.hypot(p.x, p.y, p.z));
  }

  private leadDistance(c: ChunkCoord, lead: Vec3): number {
    const ck = `${c.face}:${c.cx}:${c.cy}`;
    let p = this.colPoint.get(ck);
    if (!p) {
      const half = this.g.half;
      p = scale(
        faceUVToDir(c.face, ((c.cx + 0.5) * this.span - half) / half, ((c.cy + 0.5) * this.span - half) / half),
        this.g.radius,
      );
      this.colPoint.set(ck, p);
    }
    return Math.hypot(p.x - lead.x, p.y - lead.y, p.z - lead.z);
  }

  private parseKey(key: string): ChunkCoord {
    const [f, cx, cy, cz] = key.split(':').map(Number);
    return { face: f as FaceId, cx, cy, cz };
  }

  /**
   * Vertikaler Terrainbereich einer Säule über ALLE Cells (cached). Nur die 4
   * Ecken zu sampeln verfehlt Täler/Kuppen im Inneren: deren Surface-Chunk läge
   * dann außerhalb des angeforderten Bereichs → Loch in der Oberfläche.
   */
  private columnRange(face: FaceId, cx: number, cy: number): { sMin: number; sMax: number } {
    const ck = `${face}:${cx}:${cy}`;
    const hit = this.colRange.get(ck);
    if (hit) return hit;
    const size = this.g.size;
    const i0 = Math.max(0, cx * this.span);
    const j0 = Math.max(0, cy * this.span);
    const i1 = Math.min(size - 1, i0 + this.span - 1);
    const j1 = Math.min(size - 1, j0 + this.span - 1);
    let sMin = Infinity;
    let sMax = -Infinity;
    // Stride = Blockgröße: nur die Spalten, die der Mesher der Ebene tatsächlich abtastet.
    for (let i = i0; i <= i1; i += this.step) {
      for (let j = j0; j <= j1; j += this.step) {
        const s = this.world.surfaceK(face, i, j);
        if (s < sMin) sMin = s;
        if (s > sMax) sMax = s;
      }
    }
    const range = { sMin, sMax };
    this.colRange.set(ck, range);
    return range;
  }

  /** Chunk-Säule (cx, cy) mit vertikalem Bereich aus der Terrainhöhe der Säule. */
  private addColumn(face: FaceId, cx: number, cy: number, dist: number): void {
    if (!selectsCenter(dist, this.innerM, this.outerM, this.span)) return;
    const { sMin, sMax } = this.columnRange(face, cx, cy);
    const czMin = Math.floor((sMin - DEPTH - SURFACE_MARGIN) / this.span);
    const czMax = Math.floor((sMax + BUILD_HEADROOM + SURFACE_MARGIN) / this.span);
    this.surfaceCols.push({
      face,
      cx,
      cy,
      dist,
      czMin: Math.floor((sMin - SURFACE_MARGIN) / this.span),
      czMax: Math.floor((sMax + SURFACE_MARGIN) / this.span),
    });
    for (let cz = czMin; cz <= czMax; cz++) {
      const key = chunkKey({ face, cx, cy, cz });
      this.wanted.add(key);
      const prev = this.distByKey.get(key);
      if (prev === undefined || dist < prev) this.distByKey.set(key, dist);
    }
  }

  private addDisc(face: FaceId, u: number, v: number, radius: number, baseDist: number): void {
    const maxCx = Math.ceil(this.g.size / this.span) - 1;
    const cx0 = Math.max(0, Math.floor((u - radius) / this.span));
    const cx1 = Math.min(maxCx, Math.floor((u + radius) / this.span));
    const cy0 = Math.max(0, Math.floor((v - radius) / this.span));
    const cy1 = Math.min(maxCx, Math.floor((v + radius) / this.span));
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const d = Math.hypot((cx + 0.5) * this.span - u, (cy + 0.5) * this.span - v);
        if (d <= radius) this.addColumn(face, cx, cy, baseDist + d);
      }
    }
  }

  /**
   * Nachbar-Face über eine Kante: im abgewickelten Netz liegt der Spieler d Meter
   * vor der Kante; sichtbar ist alles mit hypot(Parallelversatz, Tiefe + d) ≤ reach.
   * Die Kantenabbildung ist längentreu, daher gilt das auch auf der Nachbar-Face.
   */
  private addEdgeDisc(
    face: FaceId,
    di: number,
    dj: number,
    u: number,
    v: number,
    d: number,
    reach: number,
  ): void {
    const m = this.maps.get(`${face}:${di},${dj}`)!;
    const free = di !== 0 ? v : u;
    const q = m.s * (free - 0.5) + m.t + 0.5;
    const edgePos = m.fixedVal === 0 ? 0 : this.g.size;
    const inward = m.fixedVal === 0 ? 1 : -1;
    const maxC = Math.ceil(this.g.size / this.span) - 1;
    const pLo = inward === 1 ? edgePos : edgePos - (reach - d);
    const pHi = inward === 1 ? edgePos + (reach - d) : edgePos;
    const p0 = Math.max(0, Math.ceil(pLo / this.span - 0.5));
    const p1 = Math.min(maxC, Math.floor(pHi / this.span - 0.5));
    const f0 = Math.max(0, Math.ceil((q - reach) / this.span - 0.5));
    const f1 = Math.min(maxC, Math.floor((q + reach) / this.span - 0.5));
    for (let p = p0; p <= p1; p++) {
      const depth = inward * ((p + 0.5) * this.span - edgePos);
      if (depth < 0 || depth + d > reach) continue;
      for (let f = f0; f <= f1; f++) {
        const parallel = (f + 0.5) * this.span;
        const dist = Math.hypot(parallel - q, depth + d);
        if (dist > reach) continue;
        const cx = m.fixedAxis === 'i' ? p : f;
        const cy = m.fixedAxis === 'i' ? f : p;
        this.addColumn(m.face, cx, cy, dist);
      }
    }
  }

  private addCornerDisc(face: FaceId, di: number, dj: number, baseDist: number, radius: number): void {
    const bi = di === 1 ? this.g.size - 1 : 0;
    const bj = dj === 1 ? this.g.size - 1 : 0;
    const nb = neighborCell(this.g, this.maps, face, bi, bj, di, 0);
    for (const [ei, ej] of DIRS2) {
      const cc = neighborCell(this.g, this.maps, nb.face, nb.i, nb.j, ei, ej);
      if (cc.face === face || cc.face === nb.face) continue;
      this.addDisc(cc.face, cc.i + 0.5, cc.j + 0.5, radius, baseDist);
      break;
    }
  }
}
