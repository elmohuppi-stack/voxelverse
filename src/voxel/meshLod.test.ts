import { describe, expect, it } from 'vitest';
import { buildChunkMeshData } from './meshData';
import { createFaceGrid } from './faceGrid';
import { VoxelWorld } from './world';
import { createTerrain } from '../world/terrain';

const R = 1000;

function flatWorld(): { world: VoxelWorld; grid: ReturnType<typeof createFaceGrid> } {
  const world = new VoxelWorld(R, createTerrain(1337, true));
  return { world, grid: world.grid };
}

/** Radialer Abstand aller Vertices (Positionen liegen auf der Kugel-Schale). */
function radii(data: NonNullable<ReturnType<typeof buildChunkMeshData>>): number[] {
  const out: number[] = [];
  for (let v = 0; v < data.vertexCount; v++) {
    const x = data.positions[v * 3];
    const y = data.positions[v * 3 + 1];
    const z = data.positions[v * 3 + 2];
    out.push(Math.hypot(x, y, z) - R);
  }
  return out;
}

describe('Mesher mit Blockgröße (Voxel-LOD)', () => {
  it('step 1 ist identisch zum Standardaufruf', () => {
    const { world, grid } = flatWorld();
    const a = buildChunkMeshData(world, grid, 4, 3, 3, -1);
    const b = buildChunkMeshData(world, grid, 4, 3, 3, -1, 1);
    expect(a).not.toBeNull();
    expect(b!.vertexCount).toBe(a!.vertexCount);
    expect(Array.from(b!.positions.slice(0, 60))).toEqual(Array.from(a!.positions.slice(0, 60)));
  });

  it('grober Chunk liegt in seinem Höhenbereich und trifft die Oberfläche genau', () => {
    const { world, grid } = flatWorld();
    // Flache Kugel (Höhe 0): Chunk cz = -1 mit step 2 deckt Radien [R−64, R) ab.
    const data = buildChunkMeshData(world, grid, 4, 3, 3, -1, 2);
    expect(data).not.toBeNull();
    const r = radii(data!);
    expect(Math.min(...r)).toBeGreaterThanOrEqual(-64 - 1e-3);
    expect(Math.max(...r)).toBeCloseTo(0, 3);
  });

  it('grober Chunk übernimmt keine Edits (E7)', () => {
    const { world, grid } = flatWorld();
    const before = buildChunkMeshData(world, grid, 4, 3, 3, -1, 2);
    const cell = { face: 4 as const, i: 3 * 64 + 5, j: 3 * 64 + 5 };
    world.setBlock(cell.face, cell.i, cell.j, -1, 0);
    const after = buildChunkMeshData(world, grid, 4, 3, 3, -1, 2);
    expect(after!.vertexCount).toBe(before!.vertexCount);
  });
});
