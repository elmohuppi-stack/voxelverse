import * as THREE from 'three';
import type { FaceId, Vec3 } from '../core/coordinates';
import { scale } from '../core/coordinates';
import { CHUNK, DEPTH, DIRS2, cellAt, type FaceGrid } from './faceGrid';
import { buildChunkGeometry } from './mesher';
import { chunkKey, type ChunkCoord, type VoxelWorld } from './world';

const RADIUS_CHUNKS = 2;
const BUILD_PER_FRAME = 2;

export class ChunkManager {
  readonly meshes = new Map<string, THREE.Mesh>();
  private queue: ChunkCoord[] = [];
  private queued = new Set<string>();
  private readonly material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  });

  constructor(
    private readonly world: VoxelWorld,
    private readonly g: FaceGrid,
    private readonly scene: THREE.Scene,
  ) {}

  update(playerPos: Vec3): void {
    const c = cellAt(this.g, scale(playerPos, 1));
    const pcx = Math.floor(c.i / CHUNK);
    const pcy = Math.floor(c.j / CHUNK);
    const s = this.world.surfaceK(c.face, c.i, c.j);
    const czMin = Math.floor((s - DEPTH) / CHUNK);
    const czMax = Math.floor((s + 12) / CHUNK);

    const wanted = new Set<string>();
    for (let cx = pcx - RADIUS_CHUNKS; cx <= pcx + RADIUS_CHUNKS; cx++) {
      for (let cy = pcy - RADIUS_CHUNKS; cy <= pcy + RADIUS_CHUNKS; cy++) {
        for (let cz = czMin; cz <= czMax; cz++) {
          const coord: ChunkCoord = { face: c.face, cx, cy, cz };
          const key = chunkKey(coord);
          wanted.add(key);
          if (!this.meshes.has(key) && !this.queued.has(key)) {
            this.queued.add(key);
            this.queue.push(coord);
          }
        }
      }
    }

    // Nahtregion: Nachbar-Face mitstreamen, bevor der Spieler die Kante überquert.
    const near = (RADIUS_CHUNKS + 1) * CHUNK;
    for (const [di, dj] of DIRS2) {
      const dist = di !== 0 ? (di === 1 ? this.g.size - 1 - c.i : c.i) : dj === 1 ? this.g.size - 1 - c.j : c.j;
      if (dist > near) continue;
      const nb = this.world.normalizeCell(c.face, c.i + di * (dist + CHUNK), c.j + dj * (dist + CHUNK));
      const ncx = Math.floor(nb.i / CHUNK);
      const ncy = Math.floor(nb.j / CHUNK);
      for (let cx = ncx - 1; cx <= ncx + 1; cx++) {
        for (let cy = ncy - 1; cy <= ncy + 1; cy++) {
          for (let cz = czMin; cz <= czMax; cz++) {
            const coord: ChunkCoord = { face: nb.face, cx, cy, cz };
            const key = chunkKey(coord);
            wanted.add(key);
            if (!this.meshes.has(key) && !this.queued.has(key)) {
              this.queued.add(key);
              this.queue.push(coord);
            }
          }
        }
      }
    }

    for (const [key, mesh] of this.meshes) {
      if (!wanted.has(key)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.meshes.delete(key);
      }
    }
    this.queue = this.queue.filter((coord) => {
      const keep = wanted.has(chunkKey(coord));
      if (!keep) this.queued.delete(chunkKey(coord));
      return keep;
    });

    for (let n = 0; n < BUILD_PER_FRAME && this.queue.length > 0; n++) {
      const coord = this.queue.shift()!;
      this.queued.delete(chunkKey(coord));
      this.build(coord);
    }
  }

  private build(coord: ChunkCoord): void {
    const key = chunkKey(coord);
    const old = this.meshes.get(key);
    if (old) {
      this.scene.remove(old);
      old.geometry.dispose();
      this.meshes.delete(key);
    }
    const geometry = buildChunkGeometry(this.world, this.g, coord.face, coord.cx, coord.cy, coord.cz);
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, this.material);
    this.scene.add(mesh);
    this.meshes.set(key, mesh);
  }

  /** Chunk des Cells + alle angrenzenden Chunks neu meshen (Edit an Grenzen). */
  remeshAround(face: FaceId, i: number, j: number, k: number): void {
    const coords = new Set<string>();
    const own = this.world.chunkOf(face, i, j, k);
    coords.add(chunkKey(own));
    for (const [di, dj, dk] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ]) {
      const n = this.world.normalizeCell(face, i + di, j + dj);
      coords.add(chunkKey(this.world.chunkOf(n.face, n.i, n.j, k + dk)));
    }
    for (const key of coords) {
      if (!this.meshes.has(key)) continue;
      const [f, cx, cy, cz] = key.split(':').map(Number);
      this.build({ face: f as FaceId, cx, cy, cz });
    }
  }

  get loadedCount(): number {
    return this.meshes.size;
  }
}
