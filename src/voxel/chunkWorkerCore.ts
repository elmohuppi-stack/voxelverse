import { createTerrain } from '../world/terrain';
import { buildChunkMeshData, type ChunkMeshData } from './meshData';
import { VoxelWorld } from './world';
import type { ChunkRequest, ChunkResponse } from './chunkProtocol';

/**
 * Worker-Logik ohne Worker-Globals, damit Vitest sie headless testen kann.
 * Terrain + Edge-Maps bleiben pro (Seed, Radius) cached. Edits liegen im Cache und
 * werden nur ersetzt, wenn ein Request sie mitbringt (neue Revision).
 */
export class ChunkWorkerCore {
  private world: VoxelWorld | null = null;
  private rev = -1;

  handle(req: ChunkRequest): ChunkResponse {
    const flat = req.flat ?? false;
    if (
      !this.world ||
      this.world.terrain.seed !== req.seed ||
      this.world.terrain.flat !== flat ||
      this.world.grid.radius !== req.radius
    ) {
      this.world = new VoxelWorld(req.radius, createTerrain(req.seed, flat));
      this.rev = -1;
    }
    const world = this.world;
    const t0 = performance.now();
    const step = req.step ?? 1;
    // Grobe Ebenen (LOD-Ring) nutzen nur Terrain: der Edit-Stand des Feinrasters bleibt unberührt.
    if (step === 1) {
      if (req.edits) {
        world.edits.clear();
        for (const [k, v] of req.edits) world.edits.set(k, v);
        this.rev = req.rev;
      } else if (req.rev !== this.rev) {
        // Der Hauptthread schickt Edits bei jeder Revisionsänderung; ohne sie bleibt nur ein Fehler.
        throw new Error(`Edit-Cache veraltet (Worker rev ${this.rev}, Request rev ${req.rev})`);
      }
    }
    const mesh: ChunkMeshData | null = buildChunkMeshData(
      world,
      world.grid,
      req.coord.face,
      req.coord.cx,
      req.coord.cy,
      req.coord.cz,
      step,
    );
    return {
      type: 'built',
      id: req.id,
      coord: req.coord,
      mesh,
      genMs: performance.now() - t0,
    };
  }
}
