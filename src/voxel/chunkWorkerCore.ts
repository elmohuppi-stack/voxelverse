import { createTerrain } from '../world/terrain';
import { buildChunkMeshData, type ChunkMeshData } from './meshData';
import { VoxelWorld } from './world';
import type { ChunkRequest, ChunkResponse } from './chunkProtocol';

/**
 * Worker-Logik ohne Worker-Globals, damit Vitest sie headless testen kann.
 * Terrain + Edge-Maps bleiben pro (Seed, Radius) cached; jeder Request bringt
 * den vollständigen Edit-Stand mit → kein veralteter Zustand zwischen Requests.
 */
export class ChunkWorkerCore {
  private world: VoxelWorld | null = null;

  handle(req: ChunkRequest): ChunkResponse {
    const flat = req.flat ?? false;
    if (
      !this.world ||
      this.world.terrain.seed !== req.seed ||
      this.world.terrain.flat !== flat ||
      this.world.grid.radius !== req.radius
    ) {
      this.world = new VoxelWorld(req.radius, createTerrain(req.seed, flat));
    }
    const world = this.world;
    const t0 = performance.now();
    world.edits.clear();
    for (const [k, v] of req.edits) world.edits.set(k, v);
    const mesh: ChunkMeshData | null = buildChunkMeshData(
      world,
      world.grid,
      req.coord.face,
      req.coord.cx,
      req.coord.cy,
      req.coord.cz,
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
