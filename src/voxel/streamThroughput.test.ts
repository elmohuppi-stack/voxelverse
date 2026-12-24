import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { ChunkManager, VIEW_RADIUS_M } from './manager';
import { SyncBackend } from './chunkBackend';
import { columnDir } from './faceGrid';
import { VoxelWorld } from './world';
import { scale } from '../core/coordinates';

/**
 * Misst den Streaming-Durchsatz über simulierte Frames (SyncBackend = gleiche
 * Logik wie der Worker, ohne Message-Passing). Soll zeigen, ob der Manager
 * selbst bremst (Budget/Queue) oder ob es am Worker-Transport liegt.
 */
describe('Streaming-Durchsatz (simulierte Frames)', () => {
  it('füllt den 200-m-Radius in wenigen Sekunden', () => {
    const world = new VoxelWorld(1000, createTerrain(1337));
    const scene = new THREE.Scene();
    const backend = new SyncBackend(1337, 1000);
    const manager = new ChunkManager(world, world.grid, scene, backend);
    const dir = columnDir(world.grid, 2, 1000, 1000);
    const pos = scale(dir, 1000 + world.surfaceK(2, 1000, 1000) + 2);

    const t0 = performance.now();
    let frames = 0;
    // 300 Frames à 16,7 ms = 5 s Spielzeit; SyncBackend beantwortet sofort.
    while (frames < 300) {
      manager.update(pos);
      frames++;
    }
    const wall = performance.now() - t0;
    const s = manager.stats();
    console.log(
      `[S3-stream] Frames ${frames} · Wandzeit ${(wall / 1000).toFixed(2)} s · geladen ${s.loaded} · Queue ${s.queued} · inFlight ${s.inFlight} · Radius ${VIEW_RADIUS_M} m`,
    );
    // Nach 300 Frames muss der Radius praktisch voll sein (Sync = sofortige Antwort).
    expect(s.queued).toBe(0);
    expect(s.loaded).toBeGreaterThan(100);
  }, 30_000); // 300 Frames + Mesh-Aufbau brauchen auf shared Runnern und unter Last > 5 s
});
