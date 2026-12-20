import { describe, expect, it } from 'vitest';
import {
  FACES,
  dirToFaceUV,
  faceUVToDir,
  length,
  type FaceId,
} from './coordinates';

const FACE_IDS = Object.keys(FACES).map(Number) as FaceId[];
const SAMPLES = [-1, -0.5, 0, 0.37, 1];

describe('faceUVToDir', () => {
  it('liefert Einheitsvektoren für alle Faces', () => {
    for (const face of FACE_IDS) {
      for (const u of SAMPLES) {
        for (const v of SAMPLES) {
          expect(length(faceUVToDir(face, u, v))).toBeCloseTo(1, 12);
        }
      }
    }
  });
});

describe('dirToFaceUV', () => {
  it('Roundtrip: zurückprojiziert ergibt denselben Richtungsvektor', () => {
    for (const face of FACE_IDS) {
      for (const u of SAMPLES) {
        for (const v of SAMPLES) {
          const dir = faceUVToDir(face, u, v);
          const back = dirToFaceUV(dir);
          const dir2 = faceUVToDir(back.face, back.u, back.v);
          expect(dir2.x).toBeCloseTo(dir.x, 10);
          expect(dir2.y).toBeCloseTo(dir.y, 10);
          expect(dir2.z).toBeCloseTo(dir.z, 10);
        }
      }
    }
  });
});

describe('Würfelkanten (S2-Vorarbeit)', () => {
  it('+X bei u=1 und -Z bei u=-1 beschreiben dieselbe Kante', () => {
    for (const t of SAMPLES) {
      const a = faceUVToDir(0, 1, t);
      const b = faceUVToDir(5, -1, t);
      expect(a.x).toBeCloseTo(b.x, 12);
      expect(a.y).toBeCloseTo(b.y, 12);
      expect(a.z).toBeCloseTo(b.z, 12);
    }
  });

  it('+Y bei v=-1 und +Z bei v=1 beschreiben dieselbe Kante', () => {
    for (const t of SAMPLES) {
      const a = faceUVToDir(2, t, -1);
      const b = faceUVToDir(4, t, 1);
      expect(a.x).toBeCloseTo(b.x, 12);
      expect(a.y).toBeCloseTo(b.y, 12);
      expect(a.z).toBeCloseTo(b.z, 12);
    }
  });
});
