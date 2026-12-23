import { faceUVToDir, type FaceId, type Vec3 } from '../core/coordinates';
import { CHUNK, type FaceGrid } from './faceGrid';
import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH, baseBlock, type VoxelWorld } from './world';

// Pixel-Atlas (blockTextures.ts): 7 Kacheln nebeneinander, Reihenfolge fix.
// Die Farbe steckt in der Textur; Vertex-Colors sind nur Helligkeits-Tint.
export const ATLAS_TILES = 7;
export const TILE_GRASS_TOP = 0;
export const TILE_GRASS_SIDE = 1;
export const TILE_DIRT = 2;
export const TILE_STONE = 3;
export const TILE_BEDROCK = 4;
export const TILE_ORE = 5;
export const TILE_WORKBENCH = 6;

// Mildes Face-Shading (Minecraft-Anmutung): oben hell, Seiten mittel, unten dunkel.
// Seiten bewusst nah an oben: dunkle Riser lesen sich aus der Höhe sonst als
// schwarze Höhenlinien auf dem Gras.
const SHADE = [0.88, 0.88, 0.94, 0.94, 1.0, 0.72];

function tileFor(id: number, f: number): number {
  if (id === GRASS) return f === 4 ? TILE_GRASS_TOP : f === 5 ? TILE_DIRT : TILE_GRASS_SIDE;
  if (id === BEDROCK) return TILE_BEDROCK;
  if (id === ORE) return TILE_ORE;
  if (id === WORKBENCH) return TILE_WORKBENCH;
  return TILE_STONE;
}

// Deterministische Farbvariation pro Block, damit Flächen nicht einfarbig wirken.
function blockJitter(face: number, i: number, j: number, k: number): number {
  let h = (face * 374761393 + i * 668265263 + j * 2147483647 + k * 1274126177) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return 0.82 + 0.36 * (h / 4294967296);
}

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

export interface ChunkMeshData {
  positions: Float32Array;
  colors: Float32Array;
  uvs: Float32Array;
  vertexCount: number;
}

/**
 * Grober Block [kLo, kLo+step): solide, wenn seine Mitte unter der Geländeoberkante
 * (s+1) liegt; die Oberkante weicht so höchstens step/2 ab. Der oberste solide Block
 * der Säule ist Gras, darunter Stein. Erz-Sprenkel entfallen auf groben Ebenen.
 */
function coarseBlock(face: number, i: number, j: number, kLo: number, s: number, step: number): number {
  const center = kLo + step / 2;
  if (center > s + 1) return AIR;
  if (center + step > s + 1) return GRASS;
  const id = baseBlock(face, i, j, kLo + step - 1, s);
  return id === ORE ? STONE : id;
}

/**
 * Culled Meshing pro Chunk ohne three.js-Abhängigkeit (läuft auch im Worker).
 * Schneller Pfad (S3): erst ein dichtes (CHUNK+2)³-Volume aus Terrain + Edits
 * füllen, dann mit O(1)-Array-Lookups meshen — keine String-Keys pro Zelle.
 * Das Mesh wird pro Vertex auf die Kugel gewarp → identische Boundary-Vertices
 * über Würfelflächen hinweg, keine Cracks.
 */
export function buildChunkMeshData(
  world: VoxelWorld,
  g: FaceGrid,
  face: FaceId,
  cx: number,
  cy: number,
  cz: number,
  /**
   * Blockgröße in Metern (1, 2, 4, 8). Gröbere Ebenen (Voxel-LOD-Ring) spannen
   * CHUNK·step Meter, nutzen Terrain ohne Edits (E7) und tasten die Oberfläche im
   * Schritt ab. Bei 1 identisch zum bisherigen Verhalten.
   */
  step = 1,
): ChunkMeshData | null {
  const P = CHUNK + 2;
  const span = CHUNK * step;
  const i0 = cx * span;
  const j0 = cy * span;
  const k0 = cz * span;
  const vol = new Uint8Array(P * P * P);
  const colOf = new Map<string, number>();

  for (let li = 0; li < P; li++) {
    const i = i0 + (li - 1) * step;
    for (let lj = 0; lj < P; lj++) {
      const j = j0 + (lj - 1) * step;
      // Rand-Chunks ragen bis zu CHUNK Zellen über die Face-Kante; gelesen werden
      // aber nur Nachbarn 1 Zelle hinter den inneren Zellen (also ≤ size). Säulen
      // weiter draußen würden sonst via normalizeCell auf dieselbe Randzelle
      // kollabieren und den Edit-Overlay-Index verfälschen.
      if (i > g.size || j > g.size || i < -step || j < -step) continue;
      // Feine Ebene: Ein-Zellen-Schritt über die Kante (bewährt). Grobe Ebenen ragen
      // über mehrere Zellen hinaus und werden über ihre Richtung exakt zugeordnet.
      const n = step === 1 ? world.normalizeCell(face, i, j) : world.normalizeExact(face, i, j);
      const s = world.surfaceK(n.face, n.i, n.j);
      const base = (li * P + lj) * P;
      colOf.set(`${n.face}:${n.i}:${n.j}`, base);
      for (let lk = 0; lk < P; lk++) {
        const kLo = k0 + (lk - 1) * step;
        vol[base + lk] = step === 1 ? baseBlock(n.face, n.i, n.j, kLo, s) : coarseBlock(n.face, n.i, n.j, kLo, s, step);
      }
    }
  }

  // Edits sparse anwenden (nur feine Ebene); normalisierte Säulen-Keys matchen auch
  // Nachbar-Face-Edits.
  if (step === 1) {
    for (const [key, id] of world.edits) {
      const sep = key.lastIndexOf(':');
      const k = Number(key.slice(sep + 1));
      if (k < k0 - 1 || k > k0 + CHUNK) continue;
      const base = colOf.get(key.slice(0, sep));
      if (base !== undefined) vol[base + (k - k0 + 1)] = id;
    }
  }

  // Richtungsvektoren der Chunk-Eckpunkte einmal vorbereiten (Warp = dir * (R+k)).
  // Identisch zu warp() pro Vertex, aber ohne sqrt/Allokation im heißen Pfad.
  const W = CHUNK + 1;
  const dirs: Vec3[] = new Array(W * W);
  for (let a = 0; a < W; a++) {
    for (let b = 0; b < W; b++) {
      dirs[a * W + b] = faceUVToDir(face, (i0 + a * step - g.half) / g.half, (j0 + b * step - g.half) / g.half);
    }
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  for (let li = 1; li <= CHUNK; li++) {
    const i = i0 + (li - 1) * step;
    // Rand-Chunks können über die Face-Kante hinausragen (size ist kein
    // Vielfaches von CHUNK); diese Zellen gehören zum Chunk der Nachbar-Face.
    if (i < 0 || i >= g.size) continue;
    const a0 = li - 1;
    for (let lj = 1; lj <= CHUNK; lj++) {
      const j = j0 + (lj - 1) * step;
      if (j < 0 || j >= g.size) continue;
      const b0 = lj - 1;
      const colBase = (li * P + lj) * P;
      for (let lk = 1; lk <= CHUNK; lk++) {
        const idx = colBase + lk;
        const id = vol[idx];
        if (id === AIR) continue;
        const rad = g.radius + k0 + (lk - 1) * step;
        const k = k0 + (lk - 1) * step;
        const jitter = blockJitter(face, i, j, k);
        for (let f = 0; f < 6; f++) {
          const { d, quad } = FACES[f];
          if (vol[idx + d[0] * P * P + d[1] * P + d[2]] !== AIR) continue;
          const tint = SHADE[f] * jitter;
          const tile = tileFor(id, f);
          for (const t of [0, 1, 2, 0, 2, 3]) {
            const [qx, qy, qz] = quad[t];
            const dv = dirs[(a0 + qx) * W + (b0 + qy)];
            const r = rad + qz * step;
            positions.push(dv.x * r, dv.y * r, dv.z * r);
            colors.push(tint, tint, tint);
            // Seiten: v = radial (qz), damit das Gras-Band oben sitzt; oben/unten: v = qy.
            const uu = f === 4 || f === 5 ? qx : f === 0 || f === 1 ? qy : qx;
            const vv = f === 4 || f === 5 ? qy : qz;
            uvs.push((tile + uu) / ATLAS_TILES, vv);
          }
        }
      }
    }
  }

  // Skirts (Naht-Schritt): Grobe Ebenen ziehen an jeder Randsäule eine Wand von der
  // Oberkante nach unten. Die Wand schließt Lücken zur angrenzenden, anders getakteten
  // Ebene; sie liegt überwiegend unter der Oberfläche und ist von oben nicht sichtbar.
  if (step > 1) {
    const drop = 2 * step + 2;
    const cx2 = (W - 1) / 2;
    const center = (r: number): Vec3 => {
      const d = dirs[Math.round(cx2) * W + Math.round(cx2)];
      return { x: d.x * r, y: d.y * r, z: d.z * r };
    };
    // Eckpunkt entlang der Randkante: side 0/1 = Kante bei a = 0 / CHUNK, 2/3 = bei b = 0 / CHUNK.
    const cornerOf = (side: number, t: number): Vec3 => {
      if (side < 2) return dirs[(side === 0 ? 0 : CHUNK) * W + t];
      return dirs[t * W + (side === 2 ? 0 : CHUNK)];
    };
    for (let side = 0; side < 4; side++) {
      for (let t = 0; t < CHUNK; t++) {
        // Spalte an dieser Randposition: Randlinie zwischen Ecke t und t+1.
        const li = side === 0 ? 1 : side === 1 ? CHUNK : t + 1;
        const lj = side === 2 ? 1 : side === 3 ? CHUNK : t + 1;
        let top = 0;
        for (let lk = CHUNK; lk >= 1; lk--) {
          if (vol[(li * P + lj) * P + lk] !== AIR) {
            top = lk;
            break;
          }
        }
        if (top === 0) continue;
        const rTop = g.radius + k0 + top * step;
        const rBot = rTop - drop;
        const a = cornerOf(side, t);
        const b = cornerOf(side, t + 1);
        const P0 = { x: a.x * rTop, y: a.y * rTop, z: a.z * rTop };
        const P1 = { x: b.x * rTop, y: b.y * rTop, z: b.z * rTop };
        const P2 = { x: b.x * rBot, y: b.y * rBot, z: b.z * rBot };
        const P3 = { x: a.x * rBot, y: a.y * rBot, z: a.z * rBot };
        const ref = center((rTop + rBot) / 2);
        const outward = {
          x: (P0.x + P1.x + P2.x + P3.x) / 4 - ref.x,
          y: (P0.y + P1.y + P2.y + P3.y) / 4 - ref.y,
          z: (P0.z + P1.z + P2.z + P3.z) / 4 - ref.z,
        };
        for (const tri of [[P0, P1, P2], [P0, P2, P3]]) {
          const [A, B, C] = tri;
          const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z;
          const vx = C.x - A.x, vy = C.y - A.y, vz = C.z - A.z;
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const flip = nx * outward.x + ny * outward.y + nz * outward.z < 0;
          const order = flip ? [A, C, B] : [A, B, C];
          for (const p of order) {
            positions.push(p.x, p.y, p.z);
            colors.push(SHADE[1], SHADE[1], SHADE[1]);
            uvs.push((TILE_GRASS_TOP + 0.5) / ATLAS_TILES, 0.5);
          }
        }
      }
    }
  }

  if (positions.length === 0) return null;
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    uvs: new Float32Array(uvs),
    vertexCount: positions.length / 3,
  };
}
