import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { AIR, BUILD_HEADROOM, STONE, WORLDGEN_VERSION, saveKeyFor, VoxelWorld } from './world';
import { ChunkWorkerCore } from './chunkWorkerCore';
import { SyncBackend } from './chunkBackend';
import type { ChunkResponse } from './chunkProtocol';

describe('Speicherung pro Welt', () => {
  it('Schlüssel trennen Seed und Radius', () => {
    expect(saveKeyFor(1337, 1000)).not.toBe(saveKeyFor(1338, 1000));
    expect(saveKeyFor(1337, 1000)).not.toBe(saveKeyFor(1337, 300));
  });

  it('ein Save mit anderem Radius wird abgelehnt', () => {
    const a = new VoxelWorld(1000, createTerrain(5));
    a.setBlock(2, 5, 5, 5, STONE);
    const b = new VoxelWorld(300, createTerrain(5));
    expect(b.loadEdits(a.serialize())).toBe(false);
    expect(b.edits.size).toBe(0);
  });

  it('ältere Saves ohne Radiusfeld bleiben lesbar (Seed/Version stimmen)', () => {
    const legacy = JSON.stringify({ seed: 5, worldgenVersion: WORLDGEN_VERSION, edits: [['2:5:5:5', STONE]] });
    const w = new VoxelWorld(1000, createTerrain(5));
    expect(w.loadEdits(legacy)).toBe(true);
    expect(w.getBlock(2, 5, 5, 5)).toBe(STONE);
  });

  it('kaputtes JSON bricht nicht ab', () => {
    const w = new VoxelWorld(1000, createTerrain(5));
    expect(w.loadEdits('{kaputt')).toBe(false);
  });

  it('Revision steigt bei jeder Änderung', () => {
    const w = new VoxelWorld(1000, createTerrain(5));
    const r0 = w.revision;
    w.setBlock(2, 5, 5, 5, AIR);
    expect(w.revision).toBeGreaterThan(r0);
  });
});

describe('Stütze und Solidität', () => {
  it('Stütze unter einem Dach ist der Boden, nicht das Dach', () => {
    const w = new VoxelWorld(200, createTerrain(1, true));
    const s = w.surfaceK(2, 200, 200);
    // Dach 3 Blöcke über dem Gras, Boden darunter bleibt die Stütze.
    w.setBlock(2, 200, 200, s + 3, STONE);
    // (0,1,0) liegt in der Mitte von Face 2 → Zelle (200, 200).
    const feetR = w.grid.radius + s + 1;
    const underRoof = { x: 0, y: feetR + 0.5, z: 0 };
    expect(w.supportRadius(underRoof)).toBeCloseTo(feetR, 6);
  });

  it('solidAt erkennt Blöcke über der Oberfläche', () => {
    const w = new VoxelWorld(200, createTerrain(1, true));
    const s = w.surfaceK(2, 200, 200);
    w.setBlock(2, 200, 200, s + 2, STONE);
    expect(w.solidAt({ x: 0, y: 200 + s + 2 + 0.5, z: 0 })).toBe(true);
  });

  it('die Bauobergrenze ist in der Konstante definiert', () => {
    expect(BUILD_HEADROOM).toBe(12);
  });
});

describe('Worker-Edit-Cache', () => {
  const base = {
    type: 'build' as const,
    seed: 1337,
    radius: 300,
    coord: { face: 2 as const, cx: 4, cy: 4, cz: 0 },
  };

  it('ein Request ohne Edits nutzt den Cache derselben Revision', () => {
    const core = new ChunkWorkerCore();
    const withEdits = core.handle({ ...base, id: 1, rev: 3, edits: [] });
    const cached = core.handle({ ...base, id: 2, rev: 3 });
    expect(cached.mesh?.vertexCount ?? 0).toBe(withEdits.mesh?.vertexCount ?? 0);
  });

  it('eine fremde Revision ohne Edits wird als Fehler gemeldet', () => {
    const core = new ChunkWorkerCore();
    core.handle({ ...base, id: 1, rev: 3, edits: [] });
    expect(() => core.handle({ ...base, id: 2, rev: 4 })).toThrow(/veraltet/);
  });
});

describe('SyncBackend Revisionen', () => {
  it('Edit-Snapshot wird nur bei neuer Revision erzeugt', () => {
    const backend = new SyncBackend(1337, 300);
    const results: ChunkResponse[] = [];
    backend.onBuilt((r) => results.push(r));
    let snapshots = 0;
    const get = (): [string, number][] => {
      snapshots++;
      return [];
    };
    const coord = { face: 2 as const, cx: 4, cy: 4, cz: 0 };
    backend.build(1, coord, 7, get);
    backend.build(2, coord, 7, get);
    backend.build(3, coord, 8, get);
    expect(snapshots).toBe(2);
    expect(results.map((r) => r.id)).toEqual([1, 2, 3]);
  });
});
