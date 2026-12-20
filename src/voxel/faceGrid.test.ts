import { describe, expect, it } from 'vitest';
import { FACES, type FaceId } from '../core/coordinates';
import {
  DIRS2,
  buildEdgeMaps,
  createFaceGrid,
  neighborCell,
  warp,
} from './faceGrid';

const g = createFaceGrid(1000);
const maps = buildEdgeMaps(g);
const FACE_IDS = Object.keys(FACES).map(Number) as FaceId[];

describe('Kanten-Adjazenz (Rotationstabellen)', () => {
  it('bildet jede Boundary-Zelle auf eine gültige Nachbarzelle ab und ist involutiv', () => {
    for (const face of FACE_IDS) {
      for (const [di, dj] of DIRS2) {
        for (let t = 0; t < g.size; t += 137) {
          const i = di !== 0 ? (di === 1 ? g.size - 1 : 0) : t;
          const j = dj !== 0 ? (dj === 1 ? g.size - 1 : 0) : t;
          const nb = neighborCell(g, maps, face, i, j, di, dj);
          expect(nb.face).not.toBe(face);
          expect(nb.i).toBeGreaterThanOrEqual(0);
          expect(nb.i).toBeLessThan(g.size);
          expect(nb.j).toBeGreaterThanOrEqual(0);
          expect(nb.j).toBeLessThan(g.size);
          // Die Rückrichtung hängt von der Kantenachse des Face-Paars ab
          // (nicht simpel -dir): genau eine der 4 Richtungen führt zurück.
          const backs = DIRS2.map(([bi, bj]) => neighborCell(g, maps, nb.face, nb.i, nb.j, bi, bj));
          expect(backs.filter((b) => b.face === face && b.i === i && b.j === j)).toHaveLength(1);
        }
      }
    }
  });

  it('liefert für alle 12 Kanten identische Warp-Vertices (0 Cracks)', () => {
    const k = 3;
    for (const face of FACE_IDS) {
      for (const [di, dj] of DIRS2) {
        for (let t = 0; t < g.size; t += 211) {
          const i = di !== 0 ? (di === 1 ? g.size - 1 : 0) : t;
          const j = dj !== 0 ? (dj === 1 ? g.size - 1 : 0) : t;
          const nb = neighborCell(g, maps, face, i, j, di, dj);
          const y = j + 0.5 - g.half;
          const x = i + 0.5 - g.half;
          const a =
            di !== 0
              ? warp(g, face, di * g.half, y, k)
              : warp(g, face, x, dj * g.half, k);
          // Gemeinsame Kantenfläche geometrisch bestimmen: von der Nachbarzelle
          // aus zurück zur Ursprungszelle liegen (Cube-Sphere-Ecken rotieren die Achse).
          const backDir = DIRS2.find(([bi, bj]) => {
            const b = neighborCell(g, maps, nb.face, nb.i, nb.j, bi, bj);
            return b.face === face && b.i === i && b.j === j;
          })!;
          const b =
            backDir[0] !== 0
              ? warp(g, nb.face, backDir[0] * g.half, nb.j + 0.5 - g.half, k)
              : warp(g, nb.face, nb.i + 0.5 - g.half, backDir[1] * g.half, k);
          expect(a.x).toBeCloseTo(b.x, 9);
          expect(a.y).toBeCloseTo(b.y, 9);
          expect(a.z).toBeCloseTo(b.z, 9);
        }
      }
    }
  });

  it('liefert für alle 8 Ecken identische Warp-Vertices dreier Faces', () => {
    const k = -2;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const fx: FaceId = sx > 0 ? 0 : 1;
          const fy: FaceId = sy > 0 ? 2 : 3;
          const fz: FaceId = sz > 0 ? 4 : 5;
          const px = warp(g, fx, (sx > 0 ? -sz : sz) * g.half, sy * g.half, k);
          const py = warp(g, fy, sx * g.half, (sy > 0 ? -sz : sz) * g.half, k);
          const pz = warp(g, fz, (sz > 0 ? sx : -sx) * g.half, sy * g.half, k);
          expect(px.x).toBeCloseTo(py.x, 9);
          expect(px.y).toBeCloseTo(py.y, 9);
          expect(px.z).toBeCloseTo(py.z, 9);
          expect(px.x).toBeCloseTo(pz.x, 9);
          expect(px.y).toBeCloseTo(pz.y, 9);
          expect(px.z).toBeCloseTo(pz.z, 9);
        }
      }
    }
  });
});
