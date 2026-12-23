import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { ChunkManager, VIEW_RADIUS_M } from './manager';
import type { ChunkBackend } from './chunkBackend';
import type { ChunkResponse } from './chunkProtocol';
import type { ChunkMeshData } from './meshData';
import { CHUNK, columnDir } from './faceGrid';
import { chunkKey, VoxelWorld, type ChunkCoord } from './world';
import { scale, type Vec3 } from '../core/coordinates';

const SEED = 1337;
const RADIUS = 1000;

class FakeBackend implements ChunkBackend {
  requests: { id: number; coord: ChunkCoord; rev: number; edits: [string, number][] }[] = [];
  private cb: ((res: ChunkResponse) => void) | null = null;

  build(id: number, coord: ChunkCoord, rev: number, getEdits: () => [string, number][]): void {
    this.requests.push({ id, coord, rev, edits: getEdits() });
  }

  onBuilt(cb: (res: ChunkResponse) => void): void {
    this.cb = cb;
  }

  dispose(): void {}

  respond(id: number, coord: ChunkCoord, mesh: ChunkMeshData | null, genMs = 1): void {
    this.cb?.({ type: 'built', id, coord, mesh, genMs });
  }
}

function fakeMesh(): ChunkMeshData {
  return {
    positions: new Float32Array(18),
    colors: new Float32Array(18),
    uvs: new Float32Array(12),
    vertexCount: 6,
  };
}

function setup(): { manager: ChunkManager; backend: FakeBackend; world: VoxelWorld; scene: THREE.Scene; pos: Vec3 } {
  const world = new VoxelWorld(RADIUS, createTerrain(SEED));
  const scene = new THREE.Scene();
  const backend = new FakeBackend();
  const manager = new ChunkManager(world, world.grid, scene, backend);
  const dir = columnDir(world.grid, 2, 1000, 1000);
  const s = world.surfaceK(2, 1000, 1000);
  const pos = scale(dir, RADIUS + s + 2);
  return { manager, backend, world, scene, pos };
}

describe('ChunkManager (Worker-Streaming)', () => {
  it('fordert zuerst den Chunk unter dem Spieler an und begrenzt parallele Requests', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    expect(backend.requests.length).toBeGreaterThan(0);
    expect(backend.requests.length).toBeLessThanOrEqual(6);
    const s = world.surfaceK(2, 1000, 1000);
    const own = chunkKey(world.chunkOf(2, 1000, 1000, s));
    expect(chunkKey(backend.requests[0].coord)).toBe(own);
  });

  it('Requests tragen den aktuellen Edit-Stand (Remesh nach Edit)', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    backend.respond(first.id, first.coord, fakeMesh());
    manager.update(pos);
    const s = world.surfaceK(2, 1000, 1000);
    world.setBlock(2, 1000, 1000, s, 0);
    manager.remeshAround(2, 1000, 1000, s);
    const last = backend.requests[backend.requests.length - 1];
    expect(last.edits).toEqual([[`2:1000:1000:${s}`, 0]]);
  });

  it('übernimmt Worker-Ergebnisse als Mesh und budgetiert Uploads pro Frame', () => {
    const { manager, backend, pos } = setup();
    manager.update(pos);
    const five = backend.requests.slice(0, 5);
    for (const r of five) backend.respond(r.id, r.coord, fakeMesh());
    manager.update(pos);
    expect(manager.loadedCount).toBe(3); // UPLOADS_PER_FRAME
    manager.update(pos);
    expect(manager.loadedCount).toBe(5);
    for (const r of five) expect(manager.meshes.has(chunkKey(r.coord))).toBe(true);
  });

  it('leere Chunks werden nicht erneut angefordert', () => {
    const { manager, backend, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    backend.respond(first.id, first.coord, null);
    manager.update(pos);
    manager.update(pos);
    const again = backend.requests.filter((r) => chunkKey(r.coord) === chunkKey(first.coord));
    expect(again).toHaveLength(1);
    expect(manager.meshes.has(chunkKey(first.coord))).toBe(false);
  });

  it('verwirft veraltete Ergebnisse nach einem Edit (Versions-Guard)', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    const key = chunkKey(first.coord);
    backend.respond(first.id, first.coord, fakeMesh());
    manager.update(pos);
    const meshBefore = manager.meshes.get(key);
    expect(meshBefore).toBeDefined();

    const s = world.surfaceK(2, 1000, 1000);
    world.setBlock(2, 1000, 1000, s, 0);
    manager.remeshAround(2, 1000, 1000, s);
    const remesh = backend.requests.filter((r) => chunkKey(r.coord) === key);
    expect(remesh).toHaveLength(2); // neuer Request mit neuer id

    backend.respond(first.id, first.coord, fakeMesh()); // veraltet
    manager.update(pos);
    expect(manager.meshes.get(key)).toBe(meshBefore); // altes Mesh bleibt bis zum neuen Ergebnis

    backend.respond(remesh[1].id, remesh[1].coord, fakeMesh());
    manager.update(pos);
    expect(manager.meshes.get(key)).not.toBe(meshBefore);
  });

  it('invalidiert laufende Requests nach Edit (auch ungeladene Chunks)', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    const key = chunkKey(first.coord);
    expect(manager.meshes.has(key)).toBe(false); // noch in flight
    const s = world.surfaceK(2, 1000, 1000);
    world.setBlock(2, 1000, 1000, s, 0);
    manager.remeshAround(2, 1000, 1000, s);
    const reqs = backend.requests.filter((r) => chunkKey(r.coord) === key);
    expect(reqs).toHaveLength(2);
    backend.respond(first.id, first.coord, fakeMesh()); // alter Stand
    manager.update(pos);
    expect(manager.meshes.has(key)).toBe(false);
    backend.respond(reqs[1].id, reqs[1].coord, fakeMesh());
    manager.update(pos);
    expect(manager.meshes.has(key)).toBe(true);
  });

  it('Edit im nicht geladenen Bereich löst keinen Remesh aus', () => {
    const { manager, backend, pos } = setup();
    manager.update(pos);
    const before = backend.requests.length;
    manager.remeshAround(0, 10, 10, 0); // andere Face, weit weg
    expect(backend.requests.length).toBe(before);
  });

  it('entwickelt Chunks außerhalb des Sichtradius (Eviction)', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    backend.respond(first.id, first.coord, fakeMesh());
    manager.update(pos);
    expect(manager.loadedCount).toBe(1);
    // Spieler > 200 m entfernt auf derselben Face.
    const far = scale(columnDir(world.grid, 2, 200, 200), RADIUS + world.surfaceK(2, 200, 200) + 2);
    manager.update(far);
    expect(manager.loadedCount).toBe(0);
    expect(manager.meshes.has(chunkKey(first.coord))).toBe(false);
  });

  it('fordert weggelaufene Chunks beim Zurückkehren erneut an', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    const first = backend.requests[0];
    const key = chunkKey(first.coord);
    // Spieler geht weg, bevor das Ergebnis kommt → Ergebnis wird als unwanted verworfen.
    const far = scale(columnDir(world.grid, 2, 200, 200), RADIUS + world.surfaceK(2, 200, 200) + 2);
    manager.update(far);
    backend.respond(first.id, first.coord, fakeMesh());
    manager.update(far);
    expect(manager.meshes.has(key)).toBe(false);
    // Zurückkehren → Chunk muss erneut angefordert werden (kein toter latest-Guard).
    manager.update(pos);
    const again = backend.requests.filter((r) => chunkKey(r.coord) === key);
    expect(again.length).toBeGreaterThanOrEqual(2);
  });

  it('Masken-Radius bleibt hinter der geladenen Voxel-Abdeckung (kein Sky-Loch)', () => {
    const { manager, backend, world, pos } = setup();
    manager.update(pos);
    expect(manager.coveredRadius).toBe(0); // noch nichts geladen → Maske zu

    const first = backend.requests[0];
    backend.respond(first.id, first.coord, fakeMesh());
    manager.update(pos);
    expect(manager.coveredRadius).toBeLessThan(VIEW_RADIUS_M);

    let responded = 0;
    for (let round = 0; round < 200; round++) {
      const pending = backend.requests.slice(responded);
      responded = backend.requests.length;
      for (const r of pending) {
        // Luft-Chunks über der Oberfläche liefern null (empty) – auch sie müssen
        // die Maske wachsen lassen, sonst bleibt sie dauerhaft stehen.
        const s = world.surfaceK(r.coord.face, r.coord.cx * CHUNK + 16, r.coord.cy * CHUNK + 16);
        const air = r.coord.cz > Math.floor(s / CHUNK);
        backend.respond(r.id, r.coord, air ? null : fakeMesh());
      }
      manager.update(pos);
    }
    // Upload-Budget (3/Frame) leeren, damit alle Inbox-Ergebnisse zu Meshes werden.
    for (let i = 0; i < 400; i++) manager.update(pos);
    // Voll geladen: endlich (Infinity würde im Shader die ganze Kuppel maskieren)
    // und mindestens so groß wie der Voxel-Radius.
    expect(Number.isFinite(manager.coveredRadius)).toBe(true);
    expect(manager.coveredRadius).toBeGreaterThanOrEqual(VIEW_RADIUS_M);
  });

  it('meldet nur Abdeckung, in der jede Spalte wirklich geladen ist (gezackter Rand)', () => {
    for (const [i, j] of [[1000, 1000], [1200, 900], [1326, 788], [1215, 940]]) {
      const { manager, backend, world } = setup();
      const pos = scale(columnDir(world.grid, 2, i, j), RADIUS + world.surfaceK(2, i, j) + 2);
      let responded = 0;
      for (let frame = 0; frame < 600; frame++) {
        manager.update(pos);
        for (const r of backend.requests.slice(responded)) backend.respond(r.id, r.coord, fakeMesh());
        responded = backend.requests.length;
      }
      const covered = manager.coveredRadius;
      const holes: string[] = [];
      for (let x = i - 260; x <= i + 260; x++) {
        for (let y = j - 260; y <= j + 260; y++) {
          if (Math.hypot(x - i, y - j) > covered) continue;
          const key = chunkKey(world.chunkOf(2, x, y, world.surfaceK(2, x, y)));
          if (!manager.meshes.has(key)) holes.push(key);
        }
      }
      expect([...new Set(holes)], `Spieler ${i}/${j}, Abdeckung ${covered} m`).toEqual([]);
    }
  });

  it('streamt Nachbar-Face-Chunks, wenn der Spieler nahe der Kante steht', () => {
    const { manager, backend, world } = setup();
    const i = world.grid.size - 5;
    const dir = columnDir(world.grid, 2, i, 1000);
    const pos = scale(dir, RADIUS + world.surfaceK(2, i, 1000) + 2);
    manager.update(pos);
    for (let round = 0; round < 4; round++) {
      for (const r of backend.requests) backend.respond(r.id, r.coord, null);
      manager.update(pos);
    }
    const faces = new Set(backend.requests.map((r) => r.coord.face));
    expect(faces.size).toBeGreaterThan(1);
    const nb = world.normalizeCell(2, world.grid.size, 1000);
    expect([...faces]).toContain(nb.face);
  });
});

describe('ChunkManager (Generation-Horizont)', () => {
  it('baut auch am Vorausschau-Punkt früh, der Boden unter dem Spieler bleibt zuerst', () => {
    const { manager, backend, world, pos } = setup();
    const ahead = columnDir(world.grid, 2, 1150, 1000);
    manager.update(pos, scale(ahead, RADIUS));
    const cx = backend.requests.map((r) => r.coord.cx);
    expect(cx).toContain(Math.floor(1000 / CHUNK));
    expect(cx).toContain(Math.floor(1150 / CHUNK));
  });
});
