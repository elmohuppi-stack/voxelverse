import * as THREE from 'three';
import type { FaceId } from '../core/coordinates';
import { CHUNK, warp, type FaceGrid } from './faceGrid';
import { AIR, GRASS, type VoxelWorld } from './world';

const COLORS: Record<number, [number, number, number]> = {
  1: [0.36, 0.55, 0.28], // GRASS
  2: [0.52, 0.53, 0.55], // STONE
};
const GRASS_SIDE: [number, number, number] = [0.42, 0.48, 0.3];
const DIRT: [number, number, number] = [0.45, 0.36, 0.26];

type Quad = [number, number, number][];

// Quads pro Richtung, Eckpunkte in lokalen Blockkoordinaten (0/1), outward-Winding.
const FACES: { d: [number, number, number]; quad: Quad }[] = [
  { d: [1, 0, 0], quad: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { d: [-1, 0, 0], quad: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { d: [0, 1, 0], quad: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { d: [0, -1, 0], quad: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]] },
  { d: [0, 0, 1], quad: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], quad: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]] },
];

/**
 * Culled Meshing pro Chunk; Mesh entsteht in flachen Face-Koordinaten und
 * wird pro Vertex auf die Kugel gewarp (warp) → identische Boundary-Vertices
 * über Würfelflächen hinweg, keine Cracks.
 */
export function buildChunkGeometry(
  world: VoxelWorld,
  g: FaceGrid,
  face: FaceId,
  cx: number,
  cy: number,
  cz: number,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const colors: number[] = [];
  const i0 = cx * CHUNK;
  const j0 = cy * CHUNK;
  const k0 = cz * CHUNK;

  for (let i = i0; i < i0 + CHUNK; i++) {
    for (let j = j0; j < j0 + CHUNK; j++) {
      for (let k = k0; k < k0 + CHUNK; k++) {
        const id = world.getBlock(face, i, j, k);
        if (id === AIR) continue;
        for (let f = 0; f < 6; f++) {
          const { d, quad } = FACES[f];
          if (world.getBlock(face, i + d[0], j + d[1], k + d[2]) !== AIR) continue;
          const base = COLORS[id] ?? COLORS[2];
          const col = f === 4 ? base : id === GRASS ? (f === 5 ? DIRT : GRASS_SIDE) : base;
          const verts = quad.map(([qx, qy, qz]) =>
            warp(g, face, i + qx - g.half, j + qy - g.half, k + qz),
          );
          for (const idx of [0, 1, 2, 0, 2, 3]) {
            const v = verts[idx];
            positions.push(v.x, v.y, v.z);
            colors.push(col[0], col[1], col[2]);
          }
        }
      }
    }
  }

  if (positions.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
