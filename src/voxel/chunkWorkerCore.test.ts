import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { ChunkWorkerCore } from './chunkWorkerCore';
import { buildChunkMeshData } from './meshData';
import { CHUNK, warp } from './faceGrid';
import { AIR, STONE, VoxelWorld, type ChunkCoord } from './world';

const SEED = 1337;
const RADIUS = 1000;

function surfaceChunk(): { coord: ChunkCoord; world: VoxelWorld } {
  const world = new VoxelWorld(RADIUS, createTerrain(SEED));
  const s = world.surfaceK(2, 1000, 1000);
  return { coord: world.chunkOf(2, 1000, 1000, s), world };
}

describe('ChunkWorkerCore (Worker-Logik headless)', () => {
  it('liefert Mesh + id/coord/genMs für einen Oberflächen-Chunk', () => {
    const core = new ChunkWorkerCore();
    const { coord } = surfaceChunk();
    const res = core.handle({ type: 'build', id: 7, seed: SEED, radius: RADIUS, coord, rev: 0, edits: [] });
    expect(res.id).toBe(7);
    expect(res.coord).toEqual(coord);
    expect(res.mesh).not.toBeNull();
    expect(res.mesh!.vertexCount).toBeGreaterThan(0);
    expect(res.genMs).toBeGreaterThanOrEqual(0);
  });

  it('übernimmt den Edit-Stand pro Request (Building fügt hinzu, Mining entfernt)', () => {
    const core = new ChunkWorkerCore();
    const { world } = surfaceChunk();
    const s = world.surfaceK(2, 1000, 1000);
    // Isolierter Block über der Oberfläche: deterministisch 6 Quads, sonst Luft.
    const airCoord = world.chunkOf(2, 1000, 1000, s + 40);
    const empty = core.handle({ type: 'build', id: 1, seed: SEED, radius: RADIUS, coord: airCoord, rev: 0, edits: [] });
    expect(empty.mesh).toBeNull();
    const built = core.handle({
      type: 'build',
      id: 2,
      seed: SEED,
      radius: RADIUS,
      coord: airCoord,
      rev: 0, edits: [[`2:1000:1000:${s + 40}`, STONE]],
    });
    expect(built.mesh!.vertexCount).toBe(36);
    const mined = core.handle({
      type: 'build',
      id: 3,
      seed: SEED,
      radius: RADIUS,
      coord: airCoord,
      rev: 0, edits: [[`2:1000:1000:${s + 40}`, AIR]],
    });
    expect(mined.mesh).toBeNull();
  });

  it('Rand-Edit auf der Nachbar-Face wirkt in den Chunk der Ursprungs-Face (Kanten-Adjazenz)', () => {
    const core = new ChunkWorkerCore();
    const { coord, world } = surfaceChunk();
    // Säule direkt an der +i-Kante von Face 2; der +i-Nachbar liegt auf einer anderen Face.
    const i = world.grid.size - 1;
    const j = 1000;
    const s = world.surfaceK(2, i, j);
    const edgeCoord = world.chunkOf(2, i, j, s);
    const nb = world.normalizeCell(2, i + 1, j);
    expect(nb.face).not.toBe(2);
    // Höhe wählen, auf der beide Säulen solid sind (Nachbarhöhe kann ±1 abweichen).
    const k = Math.min(s, world.surfaceK(nb.face, nb.i, nb.j));
    const base = core.handle({ type: 'build', id: 1, seed: SEED, radius: RADIUS, coord: edgeCoord, rev: 0, edits: [] });
    // Nachbarblock entfernen → die +i-Seite des Randblocks wird sichtbar (mehr Quads).
    const opened = core.handle({
      type: 'build',
      id: 2,
      seed: SEED,
      radius: RADIUS,
      coord: edgeCoord,
      rev: 0, edits: [[`${nb.face}:${nb.i}:${nb.j}:${k}`, AIR]],
    });
    expect(opened.mesh!.vertexCount).toBeGreaterThan(base.mesh!.vertexCount);
    expect(coord.face).toBe(2);
  });

  it('ist identisch zum Hauptthread-Mesher bei gleichem Edit-Stand', () => {
    const core = new ChunkWorkerCore();
    const { coord, world } = surfaceChunk();
    const s = world.surfaceK(2, 1000, 1000);
    const edits: [string, number][] = [
      [`2:1000:1000:${s}`, AIR],
      [`2:1002:1000:${s + 1}`, STONE],
    ];
    const res = core.handle({ type: 'build', id: 1, seed: SEED, radius: RADIUS, coord, rev: 0, edits });
    for (const [k, v] of edits) world.edits.set(k, v);
    const ref = buildChunkMeshData(world, world.grid, coord.face, coord.cx, coord.cy, coord.cz);
    expect(res.mesh!.vertexCount).toBe(ref!.vertexCount);
    expect([...res.mesh!.positions]).toEqual([...ref!.positions]);
    expect([...res.mesh!.colors]).toEqual([...ref!.colors]);
  });

  it('Warp-Optimierung ist bit-nah zur Referenz warp() (keine Cracks)', () => {
    const core = new ChunkWorkerCore();
    const { world } = surfaceChunk();
    const g = world.grid;
    const s = world.surfaceK(2, 1000, 1000);
    const bi = 1000, bj = 1000, bk = s + 40;
    const coord = world.chunkOf(2, bi, bj, bk);
    const res = core.handle({
      type: 'build', id: 1, seed: SEED, radius: RADIUS, coord,
      rev: 0, edits: [[`2:${bi}:${bj}:${bk}`, STONE]],
    });
    // Isolierter Block: alle Vertices sind seine 8 gewarpften Ecken.
    const corners = [];
    for (const qx of [0, 1]) for (const qy of [0, 1]) for (const qz of [0, 1]) {
      corners.push(warp(g, 2, bi + qx - g.half, bj + qy - g.half, bk + qz));
    }
    expect(res.mesh!.vertexCount).toBe(36);
    for (let n = 0; n < res.mesh!.vertexCount; n++) {
      const x = res.mesh!.positions[n * 3];
      const y = res.mesh!.positions[n * 3 + 1];
      const z = res.mesh!.positions[n * 3 + 2];
      const hit = corners.some((c) => Math.abs(c.x - x) < 1e-3 && Math.abs(c.y - y) < 1e-3 && Math.abs(c.z - z) < 1e-3);
      expect(hit).toBe(true);
    }
  });

  it('Rand-Chunks: jenseits der Face-Kante keine Geometrie, partielle Chunks nur im eigenen Frame', () => {
    const core = new ChunkWorkerCore();
    const world = new VoxelWorld(RADIUS, createTerrain(SEED));
    const beyond = Math.ceil(world.grid.size / CHUNK);
    const cy = 30;
    const s = world.surfaceK(2, world.grid.size - 1, cy * CHUNK);
    const cz = world.chunkOf(2, world.grid.size - 1, cy * CHUNK, s).cz;
    // Chunk vollständig jenseits der +i-Kante von Face 2 (size ist kein Vielfaches von CHUNK).
    const res = core.handle({
      type: 'build',
      id: 1,
      seed: SEED,
      radius: RADIUS,
      coord: { face: 2, cx: beyond, cy, cz },
      rev: 0, edits: [],
    });
    expect(res.mesh).toBeNull();
    // Partieller Rand-Chunk: alle Vertices bleiben im Warp-Bereich von Face 2 (+Y).
    const partial = core.handle({
      type: 'build',
      id: 2,
      seed: SEED,
      radius: RADIUS,
      coord: { face: 2, cx: beyond - 1, cy, cz },
      rev: 0, edits: [],
    });
    expect(partial.mesh).not.toBeNull();
    for (let n = 0; n < partial.mesh!.vertexCount; n++) {
      const x = partial.mesh!.positions[n * 3];
      const y = partial.mesh!.positions[n * 3 + 1];
      const z = partial.mesh!.positions[n * 3 + 2];
      // float32-Rundung bei Radius ~1000: Toleranz 1e-3 statt 1e-6.
      expect(y).toBeGreaterThanOrEqual(Math.abs(x) - 1e-3);
      expect(y).toBeGreaterThanOrEqual(Math.abs(z) - 1e-3);
    }
  });

  it('flat-Request: glatte Oberfläche (surfaceK=0) und identisch zum Hauptthread-Mesher', () => {
    const core = new ChunkWorkerCore();
    const world = new VoxelWorld(200, createTerrain(SEED, true));
    const s = world.surfaceK(2, 200, 200);
    expect(s).toBe(0);
    const coord = world.chunkOf(2, 200, 200, s);
    const res = core.handle({ type: 'build', id: 1, seed: SEED, radius: 200, flat: true, coord, rev: 0, edits: [] });
    const ref = buildChunkMeshData(world, world.grid, coord.face, coord.cx, coord.cy, coord.cz);
    expect(res.mesh).not.toBeNull();
    expect(res.mesh!.vertexCount).toBe(ref!.vertexCount);
    expect([...res.mesh!.positions]).toEqual([...ref!.positions]);
  });

  it('flat-Flag invalidiert den World-Cache (gleicher Seed/Radius, anderes Terrain)', () => {
    const core = new ChunkWorkerCore();
    const flatWorld = new VoxelWorld(200, createTerrain(SEED, true));
    const coord = flatWorld.chunkOf(2, 200, 200, 0);
    const flat = core.handle({ type: 'build', id: 1, seed: SEED, radius: 200, flat: true, coord, rev: 0, edits: [] });
    // Noise-Welt an derselben Säule: Oberfläche liegt i. Allg. nicht bei k=0.
    const noiseWorld = new VoxelWorld(200, createTerrain(SEED, false));
    const noiseCoord = noiseWorld.chunkOf(2, 200, 200, noiseWorld.surfaceK(2, 200, 200));
    const noise = core.handle({ type: 'build', id: 2, seed: SEED, radius: 200, flat: false, coord: noiseCoord, rev: 0, edits: [] });
    const freshNoise = new ChunkWorkerCore().handle({ type: 'build', id: 3, seed: SEED, radius: 200, flat: false, coord: noiseCoord, rev: 0, edits: [] });
    expect(noise.mesh!.vertexCount).toBe(freshNoise.mesh!.vertexCount);
    expect([...noise.mesh!.positions]).toEqual([...freshNoise.mesh!.positions]);
    expect(flat.mesh!.vertexCount).not.toBe(noise.mesh!.vertexCount);
  });
});
