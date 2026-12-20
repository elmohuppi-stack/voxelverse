import * as THREE from 'three';
import type { FaceId } from '../core/coordinates';
import type { FaceGrid } from './faceGrid';
import { buildChunkMeshData } from './meshData';
import type { VoxelWorld } from './world';

/** three.js-Wrapper um das Worker-fähige Culled Meshing (meshData.ts). */
export function buildChunkGeometry(
  world: VoxelWorld,
  g: FaceGrid,
  face: FaceId,
  cx: number,
  cy: number,
  cz: number,
): THREE.BufferGeometry | null {
  const data = buildChunkMeshData(world, g, face, cx, cy, cz);
  if (!data) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
