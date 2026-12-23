import { describe, expect, it } from 'vitest';
import { ATLAS_TILES, TILE_GRASS_TOP, buildChunkMeshData } from './meshData';
import { columnDir, createFaceGrid } from './faceGrid';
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

  it('Oberseite grober Säulen ist Gras, auch wenn die Höhe nicht ins Raster passt', () => {
    // Regression: früher wurde die oberste Zelle des Blocks abgetastet, dadurch lag auf
    // den meisten Säulen Stein oder Erz offen (graue Flecken im Anflug).
    for (const step of [2, 4, 8]) {
      for (const s of [-1, 0, 1, 2, 3, 4, 5, 6]) {
        const world = new VoxelWorld(R, createTerrain(1337, true));
        world.surfaceK = () => s;
        const data = buildChunkMeshData(world, world.grid, 4, 1, 1, 0, step)
          ?? buildChunkMeshData(world, world.grid, 4, 1, 1, -1, step)!;
        const r = radii(data);
        const top = Math.max(...r);
        expect(Math.abs(top - (s + 1))).toBeLessThanOrEqual(step / 2 + 1e-3);
        // Alle Dreiecke auf der Oberkante nutzen die Gras-Oberseite.
        for (let v = 0; v < data.vertexCount; v += 3) {
          if ([0, 1, 2].every((o) => Math.abs(r[v + o] - top) < 1e-3)) {
            expect(data.uvs[v * 2] * ATLAS_TILES).toBeLessThanOrEqual(TILE_GRASS_TOP + 1 + 1e-3);
          }
        }
      }
    }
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

describe('exakte Randzuordnung für grobe Ebenen', () => {
  it('Säule außerhalb der Face liegt auf der Nachbarfläche am selben Ort', () => {
    const world = new VoxelWorld(R, createTerrain(1337, true));
    const g = world.grid;
    for (const [i, j] of [[-3, 10], [-7, 40], [g.size + 4, 20], [30, -5]] as const) {
      const n = world.normalizeExact(4, i, j);
      expect(n.face).not.toBe(4);
      // Richtung der Zielzelle liegt nahe an der Richtung der Ausgangssäule.
      const a = columnDir(g, 4, i, j);
      const b = columnDir(g, n.face, n.i, n.j);
      const dot = a.x * b.x + a.y * b.y + a.z * b.z;
      expect(dot).toBeGreaterThan(Math.cos((4 / g.half) * 2));
    }
  });

  it('Zelle innerhalb der Face bleibt unverändert', () => {
    const world = new VoxelWorld(R, createTerrain(1337, true));
    expect(world.normalizeExact(2, 5, 9)).toEqual({ face: 2, i: 5, j: 9 });
  });
});

describe('Skirts grober Ebenen', () => {
  it('Randwände liegen unter der Oberkante und reichen bis zur Unterkante', () => {
    const world = new VoxelWorld(R, createTerrain(1337, true));
    const g = world.grid;
    const withSkirts = buildChunkMeshData(world, g, 4, 3, 3, -1, 2);
    expect(withSkirts).not.toBeNull();
    // Flache Kugel: Oberkante bei Radius R; Wände reichen bis R − drop (= R − 6).
    const r = radii(withSkirts!);
    expect(Math.max(...r)).toBeCloseTo(0, 3);
    // Erdschicht 16 m (DEPTH), darunter Luft: tiefster sichtbarer Punkt ≈ −18 m.
    expect(Math.min(...r)).toBeGreaterThanOrEqual(-18.01);
    // Wandunterkanten existieren bei R − drop (drop = 2·step + 2 = 6 m).
    expect(r.some((x) => Math.abs(x + 6) < 1e-3)).toBe(true);
  });
});
