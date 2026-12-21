import { describe, expect, it } from 'vitest';
import { faceUVToDir, normalize, vec3 } from '../core/coordinates';
import { classifyZone, ZONE_BAND_M } from './zoneOverlay';

const R = 200;

describe('classifyZone (Kanten-/Ecken-Diagnostik)', () => {
  it('Face-Zentrum ist Fläche mit großem Kanten-/Ecken-Abstand', () => {
    const z = classifyZone(faceUVToDir(2, 0, 0), R);
    expect(z.kind).toBe('face');
    expect(z.face).toBe(2);
    expect(z.edgeDist).toBeGreaterThan(ZONE_BAND_M);
    expect(z.cornerDist).toBeGreaterThan(ZONE_BAND_M);
  });

  it('nahe einer Kante (eine UV ≈ 1) → Kante, nicht Ecke', () => {
    const z = classifyZone(faceUVToDir(2, 0.99, 0), R);
    expect(z.kind).toBe('edge');
    expect(z.edgeDist).toBeLessThan(ZONE_BAND_M);
    expect(z.cornerDist).toBeGreaterThan(ZONE_BAND_M);
  });

  it('nahe einer Ecke (beide UV ≈ 1) → Ecke', () => {
    const z = classifyZone(faceUVToDir(2, 0.99, 0.99), R);
    expect(z.kind).toBe('corner');
    expect(z.edgeDist).toBeLessThan(ZONE_BAND_M);
    expect(z.cornerDist).toBeLessThan(ZONE_BAND_M);
  });

  it('exakte Würfel-Ecke (1,1,1) → Ecke mit Abstand 0', () => {
    const z = classifyZone(normalize(vec3(1, 1, 1)), R);
    expect(z.kind).toBe('corner');
    expect(z.edgeDist).toBeCloseTo(0, 6);
    expect(z.cornerDist).toBeCloseTo(0, 6);
  });

  it('Kantenpunkt liefert von beiden angrenzenden Faces dieselbe Zone (Naht-Konsistenz)', () => {
    const dir = normalize(vec3(1, 1, 0)); // +X/+Y-Kante
    const a = classifyZone(dir, R);
    expect(a.kind).toBe('edge');
    expect(a.edgeDist).toBeCloseTo(0, 6);
    // Face-Wahl ist an der Kante mehrdeutig, die Zone darf es nicht sein.
    const b = classifyZone(faceUVToDir(2, 1, 0), R);
    expect(b.kind).toBe('edge');
    expect(b.edgeDist).toBeCloseTo(0, 6);
  });
});
