import type { ChunkCoord } from './world';
import type { ChunkMeshData } from './meshData';

/**
 * Nachrichten Hauptthread → Worker (E11: Transferable ArrayBuffers).
 * Edits werden nur gesendet, wenn sich die Revision seit dem letzten Request an
 * diesen Worker geändert hat; sonst nutzt der Worker seinen Cache (`edits` fehlt).
 */
export interface ChunkRequest {
  type: 'build';
  id: number;
  seed: number;
  radius: number;
  /** Testplanet: glattes Terrain (konstante Höhe). Default false. */
  flat?: boolean;
  coord: ChunkCoord;
  /** Blockgröße in m (1 = Voxel-Nahbereich, 2/4/8 = LOD-Ring). Default 1. */
  step?: number;
  /** Edit-Revision, zu der `edits` gehört bzw. die der Worker bereits hält. */
  rev: number;
  edits?: [string, number][];
}

/** Nachrichten Worker → Hauptthread; Buffer werden als Transferables übergeben. */
export type ChunkResponse = {
  type: 'built';
  id: number;
  coord: ChunkCoord;
  mesh: ChunkMeshData | null;
  genMs: number;
};

export function transferablesOf(mesh: ChunkMeshData | null): Transferable[] {
  return mesh ? [mesh.positions.buffer, mesh.colors.buffer, mesh.uvs.buffer] : [];
}
