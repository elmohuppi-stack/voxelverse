import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { ChunkManager } from './manager';
import { SyncBackend, type ChunkBackend } from './chunkBackend';
import type { ChunkResponse } from './chunkProtocol';
import { columnDir } from './faceGrid';
import { VoxelWorld } from './world';
import { scale } from '../core/coordinates';

const SEED = 1337;
const RADIUS = 1000;
const WALK_SPEED = 6; // m/s wie walker.ts
const FRAMES = 3600; // 60 s Spielzeit @ 60 fps
const WARMUP = 600; // erste 10 s = Initialfill, kein Steady-State

/** SyncBackend, der die Worker-seitige Generierungszeit pro Frame mitzählt. */
class AccountingBackend implements ChunkBackend {
  genMsTotal = 0;
  private readonly inner = new SyncBackend(SEED, RADIUS);
  private cb: ((res: ChunkResponse) => void) | null = null;

  constructor() {
    this.inner.onBuilt((res) => {
      this.genMsTotal += res.genMs;
      this.cb?.(res);
    });
  }

  build(id: number, coord: Parameters<ChunkBackend['build']>[1], rev: number, getEdits: Parameters<ChunkBackend['build']>[3]): void {
    this.inner.build(id, coord, rev, getEdits);
  }
  onBuilt(cb: (res: ChunkResponse) => void): void {
    this.cb = cb;
  }
  dispose(): void {
    this.inner.dispose();
  }
}

/**
 * Phase-1-DoD „200 m @ 1 m Voxel, 60 fps“: Steady-State beim LAUFEN, nicht im
 * Stand. Simuliert 60 s Laufen (6 m/s) über Noise-Terrain (R = 1 km, Face 2)
 * und misst die Wandzeit von ChunkManager.update() pro Frame.
 *
 * Wichtige Einordnung: SyncBackend generiert IM Aufruf (Produktion: Worker-Thread).
 * Die Worker-Anteile (genMs) werden daher abgezogen → „Hauptthread-Anteil“ ist die
 * belastbare Zahl für Streaming-Ruckler; die GPU-Renderlast bleibt Browser-Check.
 */
describe('Steady-State beim Laufen (Phase-1-DoD, headless)', () => {
  it('hält das Frame-Budget über 60 s Laufstreaming', () => {
    const world = new VoxelWorld(RADIUS, createTerrain(SEED));
    const scene = new THREE.Scene();
    const backend = new AccountingBackend();
    const manager = new ChunkManager(world, world.grid, scene, backend);

    const dt = 1 / 60;
    const step = WALK_SPEED * dt;
    let i = 1024;
    const j = 1024;
    const frameMs: number[] = [];
    let mainMs = 0;
    let worst = { frame: 0, ms: 0 };

    for (let f = 0; f < FRAMES; f++) {
      const s = world.surfaceK(2, Math.floor(i), j);
      const dir = columnDir(world.grid, 2, i, j);
      const pos = scale(dir, RADIUS + s + 2);
      const genBefore = backend.genMsTotal;
      const t0 = performance.now();
      manager.update(pos);
      const wall = performance.now() - t0;
      const frameMain = wall - (backend.genMsTotal - genBefore);
      if (f >= WARMUP) {
        frameMs.push(wall);
        mainMs += frameMain;
        if (frameMain > worst.ms) worst = { frame: f, ms: frameMain };
      }
      i += step;
    }

    const sorted = [...frameMs].sort((a, b) => a - b);
    const avgWall = frameMs.reduce((a, b) => a + b, 0) / frameMs.length;
    const p95Wall = sorted[Math.floor(sorted.length * 0.95)];
    const maxWall = sorted[sorted.length - 1];
    const avgMain = mainMs / frameMs.length;
    const st = manager.stats();

    console.log(
      `[walk-ss] ${frameMs.length} Frames (nach ${WARMUP} Warmup) · Wandzeit ⌀ ${avgWall.toFixed(2)} · p95 ${p95Wall.toFixed(2)} · max ${maxWall.toFixed(2)} ms · Hauptthread-Anteil ⌀ ${avgMain.toFixed(2)} ms · max ${worst.ms.toFixed(2)} ms (Frame ${worst.frame})`,
    );
    console.log(
      `[walk-ss] Ende: geladen ${st.loaded}/${st.wanted} · Queue ${st.queued} · inFlight ${st.inFlight} · ${st.builtPerSec} Chunks/s · Gen ⌀ ${st.genAvgMs.toFixed(2)} max ${st.genMaxMs.toFixed(2)} ms · Maske ${st.coveredRadius.toFixed(0)} m`,
    );

    // CI-Guard bewusst locker (Last auf shared Runners); die Zahlen oben sind das Protokoll.
    // Hauptthread: Budget 16,7 ms; Produktion hat zusätzlich Worker-Parallelität.
    expect(avgMain).toBeLessThan(16.7);
    expect(worst.ms).toBeLessThan(60);
    // Steady-State: Radius bleibt gefüllt, Streaming hält mit (Queue läuft nicht weg).
    expect(st.loaded).toBeGreaterThan(200);
    expect(st.queued).toBeLessThan(60);
    expect(Number.isFinite(st.coveredRadius)).toBe(true);
  }, 60_000); // 60 s Simulation brauchen auf shared Runnern > 5 s (Vitest-Default)
});
