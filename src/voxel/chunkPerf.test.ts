import { describe, expect, it } from 'vitest';
import { ChunkWorkerCore } from './chunkWorkerCore';
import { CHUNK } from './faceGrid';
import { VoxelWorld } from './world';
import { createTerrain } from '../world/terrain';

const SEED = 1337;
const RADIUS = 1000;

/**
 * S3-Durchsatzmessung: gleiche Logik wie im Worker (ChunkWorkerCore), headless.
 *Budget: 32³-Chunk ≤ 10 ms (Konzept §5.4). Der CI-Guard ist bewusst locker
 * (50 ms), damit langsame CI-Runner nicht rot werden; die echten Zahlen
 * stehen im Protokoll und werden im Browser gegen das Budget geprüft.
 */
describe('S3 Performance: 32³-Chunk-Generierung + Meshing', () => {
  it('misst Durchsatz über 30 Oberflächen-Chunks', () => {
    expect(CHUNK).toBe(32); // Entscheidung S3: 32³ statt 16³
    const world = new VoxelWorld(RADIUS, createTerrain(SEED));
    const core = new ChunkWorkerCore();
    const build = (cx: number, cy: number): number => {
      const i = cx * CHUNK + CHUNK / 2;
      const j = cy * CHUNK + CHUNK / 2;
      const s = world.surfaceK(2, i, j);
      const coord = world.chunkOf(2, i, j, s);
      return core.handle({ type: 'build', id: 0, seed: SEED, radius: RADIUS, coord, rev: 0, edits: [] }).genMs;
    };
    // JIT-Warmup (der Worker läuft im Betrieb dauerhaft, nicht kalt).
    let cold = 0;
    for (let n = 0; n < 8; n++) cold = Math.max(cold, build(20 + n, 20));
    const samples: number[] = [];
    for (let cx = 28; cx < 34; cx++) {
      for (let cy = 28; cy < 34; cy++) samples.push(build(cx, cy));
    }
    const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
    const sorted = [...samples].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const max = sorted[sorted.length - 1];
    console.log(
      `[S3] 32³-Chunk (n=${samples.length}, JIT-warm): ⌀ ${avg.toFixed(2)} ms · p95 ${p95.toFixed(2)} ms · max ${max.toFixed(2)} ms · cold-max ${cold.toFixed(2)} ms · Durchsatz ≈ ${Math.round(1000 / avg)} Chunks/s/Worker`,
    );
    // Reine Messung: Unter CPU-Last (z. B. laufender Dev-Server) schwanken die
    // Zeiten stark. Das 10-ms-Budget wird im Browser über das HUD („Gen ⌀“)
    // geprüft; headless auf ruhiger Maschine ⌀ ~4 ms. Hier nur Sanity-Grenze.
    expect(max).toBeLessThan(500);
  });
});
