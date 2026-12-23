import { faceUVToDir, type FaceId, type Vec3 } from '../core/coordinates';

/**
 * Impliziter Quadtree für das Heightfield (Spec §3, E5): jede Cube-Sphere-Face wird
 * top-down pro Frame nach Kameradistanz in Patches zerlegt. Nie materialisiert – nur
 * die Blätter (sichtbare Patches) werden berechnet.
 *
 * Reine Logik ohne three.js, damit sie headless testbar ist.
 */

/** Gitterzellen pro Patch-Kante. Jeder Patch hat PATCH_CELLS² Zellen. */
export const PATCH_CELLS = 32;
/** Ein Patch wird geteilt, wenn die Kamera näher als SPLIT_FACTOR × Kantenlänge ist. */
export const SPLIT_FACTOR = 3;
/** Kleinste zulässige Zellgröße (m). Die Voxel-Stufe (1 m) übernimmt darunter. */
export const MIN_CELL_M = 1;
/** Sicherheitsgrenze für die Rekursion. */
export const MAX_DEPTH = 14;

export interface PatchKey {
  face: FaceId;
  depth: number;
  /** Index im Raster der Tiefe `depth` (0 … 2^depth − 1) auf u und v. */
  i: number;
  j: number;
}

export function patchId(k: PatchKey): string {
  return `${k.face}/${k.depth}/${k.i}/${k.j}`;
}

/** Kantenlänge eines Patches auf der Kugeloberfläche (m). Face ≈ 90° Bogen auf Tiefe 0. */
export function patchEdgeM(depth: number, radius: number): number {
  return ((Math.PI / 2) * radius) / 2 ** depth;
}

/** Zellgröße eines Patches auf der gegebenen Tiefe (m). */
export function cellSizeM(depth: number, radius: number): number {
  return patchEdgeM(depth, radius) / PATCH_CELLS;
}

/** Face-UV-Rechteck eines Patches: linke untere Ecke (u0, v0) und Breite w. */
export function patchUV(k: PatchKey): { u0: number; v0: number; w: number } {
  const w = 2 / 2 ** k.depth;
  return { u0: -1 + k.i * w, v0: -1 + k.j * w, w };
}

/** Richtung zum Mittelpunkt eines Patches. */
export function patchCenterDir(k: PatchKey): Vec3 {
  const { u0, v0, w } = patchUV(k);
  return faceUVToDir(k.face, u0 + w / 2, v0 + w / 2);
}

/** Abstand der Kamera zum Mittelpunkt eines Patches (Kugeloberfläche, planet-lokal). */
export function patchDistance(k: PatchKey, cam: Vec3, radius: number): number {
  const c = patchCenterDir(k);
  const dx = cam.x - c.x * radius;
  const dy = cam.y - c.y * radius;
  const dz = cam.z - c.z * radius;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Geomorph-Fenster in Vielfachen der Patch-Kantenlänge (CDLOD). Gemessen pro Vertex.
 * Ein Patch wird geteilt, wenn seine Mitte näher als SPLIT_FACTOR = 3 Kanten ist; seine
 * Ecken liegen bis 0,71 Kanten weiter weg, also darf bis 3,75 nichts morphen. Am Übergang
 * zur gröberen Stufe liegen die Vertices mindestens 6 − 1,41 = 4,59 Kanten entfernt,
 * dort muss der Morph fertig sein. So passen Nachbarn und Elternstufe exakt aufeinander.
 */
export const MORPH_START = 3.75;
export const MORPH_END = 4.5;

/**
 * Morph-Faktor 0…1 eines Vertex im Abstand `dist` (Kamera → Vertex-Richtung auf der
 * Kugel): 0 = eigenes Gitter, 1 = Gitter der Elternstufe. Wurzeln morphen nie.
 * Der Vertex-Shader in planetMesh.ts rechnet dasselbe.
 */
export function vertexMorph(dist: number, depth: number, radius: number): number {
  if (depth === 0) return 0;
  const e = patchEdgeM(depth, radius);
  const x = Math.min(1, Math.max(0, (dist / e - MORPH_START) / (MORPH_END - MORPH_START)));
  return x * x * (3 - 2 * x);
}

/**
 * Wählt die sichtbaren Patches (Blätter des Quadtrees) für eine Kameraposition.
 * `cam` liegt planet-lokal (Mittelpunkt = Ursprung). Die Blätter bilden immer eine
 * lückenlose, überschneidungsfreie Zerlegung der Kugel.
 */
export function selectPatches(cam: Vec3, radius: number): PatchKey[] {
  const out: PatchKey[] = [];
  const visit = (k: PatchKey): void => {
    const edge = patchEdgeM(k.depth, radius);
    const dist = patchDistance(k, cam, radius);
    const canSplit = k.depth < MAX_DEPTH && cellSizeM(k.depth + 1, radius) >= MIN_CELL_M;
    if (canSplit && dist < SPLIT_FACTOR * edge) {
      const d = k.depth + 1;
      for (let dj = 0; dj < 2; dj++) {
        for (let di = 0; di < 2; di++) {
          visit({ face: k.face, depth: d, i: k.i * 2 + di, j: k.j * 2 + dj });
        }
      }
    } else {
      out.push(k);
    }
  };
  for (let f = 0; f < 6; f++) visit({ face: f as FaceId, depth: 0, i: 0, j: 0 });
  return out;
}

/** Die sechs Wurzel-Patches (Tiefe 0) – eine grobe Kugel. */
export function rootPatches(): PatchKey[] {
  return ([0, 1, 2, 3, 4, 5] as FaceId[]).map((face) => ({ face, depth: 0, i: 0, j: 0 }));
}
