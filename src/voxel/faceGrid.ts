import {
  FACES,
  dirToFaceUV,
  dot,
  faceUVToDir,
  length,
  normalize,
  scale,
  type FaceId,
  type Vec3,
} from '../core/coordinates';

// 32³-Chunks: Entscheidung in S3 (Spec §1, Fallback 16³ nur bei > 10 ms/Chunk).
export const CHUNK = 32;
export const DEPTH = 16;

export interface FaceGrid {
  radius: number;
  half: number;
  size: number;
}

export function createFaceGrid(radius: number): FaceGrid {
  return { radius, half: radius, size: Math.round(radius * 2) };
}

export function columnDir(g: FaceGrid, face: FaceId, i: number, j: number): Vec3 {
  return faceUVToDir(face, (i + 0.5) / g.half - 1, (j + 0.5) / g.half - 1);
}

/**
 * Flat Face-Koordinaten (x, y in Metern, k = Radialindex) → Kugelposition.
 * Boundary-Vertices benachbarter Faces projizieren auf denselben Punkt
 * (Würfelkanten-Identität) → keine Cracks an den 12 Kanten / 8 Ecken.
 */
export function warp(g: FaceGrid, face: FaceId, x: number, y: number, k: number): Vec3 {
  const dir = faceUVToDir(face, x / g.half, y / g.half);
  return scale(dir, g.radius + k);
}

export function cellAt(g: FaceGrid, p: Vec3): { face: FaceId; i: number; j: number; k: number } {
  const dir = normalize(p);
  const f = dirToFaceUV(dir);
  const i = Math.min(g.size - 1, Math.max(0, Math.floor(f.u * g.half + g.half)));
  const j = Math.min(g.size - 1, Math.max(0, Math.floor(f.v * g.half + g.half)));
  return { face: f.face, i, j, k: Math.floor(length(p) - g.radius) };
}

export type Dir2 = readonly [number, number];
export const DIRS2: Dir2[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Affine Abbildung einer Face-Kante auf die Nachbar-Face (Rotationstabelle). */
export interface EdgeMap {
  face: FaceId;
  fixedAxis: 'i' | 'j';
  fixedVal: number;
  s: number;
  t: number;
}

function projectCell(g: FaceGrid, face: FaceId, i: number, j: number): { face: FaceId; i: number; j: number } {
  const f = FACES[face];
  const a = (i + 0.5) / g.half - 1;
  const b = (j + 0.5) / g.half - 1;
  const c: Vec3 = {
    x: f.normal.x + f.tangentU.x * a + f.tangentV.x * b,
    y: f.normal.y + f.tangentU.y * a + f.tangentV.y * b,
    z: f.normal.z + f.tangentU.z * a + f.tangentV.z * b,
  };
  const ax = Math.abs(c.x);
  const ay = Math.abs(c.y);
  const az = Math.abs(c.z);
  let faceB: FaceId;
  if (ax >= ay && ax >= az) faceB = c.x > 0 ? 0 : 1;
  else if (ay >= az) faceB = c.y > 0 ? 2 : 3;
  else faceB = c.z > 0 ? 4 : 5;
  const fb = FACES[faceB];
  const n = dot(c, fb.normal);
  const u = dot(c, fb.tangentU) / n;
  const v = dot(c, fb.tangentV) / n;
  return {
    face: faceB,
    i: Math.floor(u * g.half + g.half),
    j: Math.floor(v * g.half + g.half),
  };
}

/** 24 Einträge: pro Face × 4 Richtungen die affine Kantenabbildung. */
export function buildEdgeMaps(g: FaceGrid): Map<string, EdgeMap> {
  const maps = new Map<string, EdgeMap>();
  for (const face of Object.keys(FACES).map(Number) as FaceId[]) {
    for (const [di, dj] of DIRS2) {
      const boundaryI = di === 1 ? g.size - 1 : di === -1 ? 0 : 0;
      const boundaryJ = dj === 1 ? g.size - 1 : dj === -1 ? 0 : 0;
      const at = (t: number): { face: FaceId; i: number; j: number } =>
        di !== 0
          ? projectCell(g, face, boundaryI + di, t)
          : projectCell(g, face, t, boundaryJ + dj);
      const p0 = at(0);
      const p1 = at(1);
      // Welche Zielkoordinate entlang der Kante konstant ist, hängt vom Face-Paar ab.
      if (p0.i === p1.i) {
        maps.set(`${face}:${di},${dj}`, {
          face: p0.face,
          fixedAxis: 'i',
          fixedVal: p0.i,
          s: p1.j - p0.j,
          t: p0.j,
        });
      } else {
        maps.set(`${face}:${di},${dj}`, {
          face: p0.face,
          fixedAxis: 'j',
          fixedVal: p0.j,
          s: p1.i - p0.i,
          t: p0.i,
        });
      }
    }
  }
  return maps;
}

export function neighborCell(
  g: FaceGrid,
  maps: Map<string, EdgeMap>,
  face: FaceId,
  i: number,
  j: number,
  di: number,
  dj: number,
): { face: FaceId; i: number; j: number } {
  const ni = i + di;
  const nj = j + dj;
  if (ni >= 0 && ni < g.size && nj >= 0 && nj < g.size) return { face, i: ni, j: nj };
  const m = maps.get(`${face}:${di},${dj}`)!;
  const free = di !== 0 ? j : i;
  const mapped = m.s * free + m.t;
  return m.fixedAxis === 'i'
    ? { face: m.face, i: m.fixedVal, j: mapped }
    : { face: m.face, i: mapped, j: m.fixedVal };
}
