import { describe, expect, it } from 'vitest';
import { ChunkManager } from './manager';
import type { ChunkBackend } from './chunkBackend';
import { ChunkWorkerCore } from './chunkWorkerCore';
import { VoxelWorld, type ChunkCoord } from './world';
import { createTerrain } from '../world/terrain';
import { faceUVToDir, scale, type Vec3 } from '../core/coordinates';
import * as THREE from 'three';

const R = 1000;

class RecordingBackend implements ChunkBackend {
  requests: { coord: ChunkCoord; step: number; edits: number }[] = [];
  build(_id: number, coord: ChunkCoord, _rev: number, getEdits: () => [string, number][], step = 1): void {
    this.requests.push({ coord, step, edits: getEdits().length });
  }
  onBuilt(): void {}
  dispose(): void {}
}

function surfacePoint(): Vec3 {
  return scale(faceUVToDir(4, 0.1, 0.1), R + 2);
}

describe('ChunkManager als LOD-Ring', () => {
  it('fordert nur Chunks des eigenen Schritts im Radiusband an', () => {
    const world = new VoxelWorld(R, createTerrain(1337, true));
    const backend = new RecordingBackend();
    const ring = new ChunkManager(world, world.grid, new THREE.Group(), backend, undefined, {
      step: 2,
      innerM: 200,
      outerM: 320,
    });
    ring.update(surfacePoint());
    expect(backend.requests.length).toBeGreaterThan(0);
    expect(backend.requests.every((r) => r.step === 2)).toBe(true);

    // Das innere Band (< 200 m) fehlt: ohne innerM wären es mehr Chunks.
    const solid = new ChunkManager(world, world.grid, new THREE.Group(), new RecordingBackend(), undefined, {
      step: 2,
      outerM: 320,
    });
    solid.update(surfacePoint());
    expect(ring.stats().wanted).toBeGreaterThan(0);
    expect(ring.stats().wanted).toBeLessThan(solid.stats().wanted);
  });

  it('der Standard-Manager bleibt bei Schritt 1 und Edit-Übergabe', () => {
    const world = new VoxelWorld(R, createTerrain(1337, true));
    const backend = new RecordingBackend();
    const fine = new ChunkManager(world, world.grid, new THREE.Group(), backend);
    fine.update(surfacePoint());
    expect(backend.requests.length).toBeGreaterThan(0);
    expect(backend.requests.every((r) => r.step === 1)).toBe(true);
  });

  it('grober Auftrag verlangt keinen Edit-Stand und stört den Feinraster-Cache nicht', () => {
    const core = new ChunkWorkerCore();
    // Feinraster lädt Edit-Stand Revision 5.
    core.handle({ type: 'build', id: 1, seed: 1337, radius: R, flat: true, coord: { face: 4, cx: 3, cy: 3, cz: -1 }, rev: 5, edits: [], step: 1 });
    // Grober Auftrag mit anderer Revision darf nicht werfen.
    expect(() =>
      core.handle({ type: 'build', id: 2, seed: 1337, radius: R, flat: true, coord: { face: 4, cx: 3, cy: 3, cz: -1 }, rev: 9, step: 2 }),
    ).not.toThrow();
    // Feiner Auftrag mit Revision 5 funktioniert weiterhin ohne Edits.
    expect(() =>
      core.handle({ type: 'build', id: 3, seed: 1337, radius: R, flat: true, coord: { face: 4, cx: 3, cy: 3, cz: -1 }, rev: 5, step: 1 }),
    ).not.toThrow();
  });
});
