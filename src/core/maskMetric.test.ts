import { describe, expect, it } from 'vitest';
import { arcToChordM, coverageArcM, maskRadii } from './maskMetric';

const near = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('maskMetric: Planar-Abdeckung -> Bogen -> Sehne', () => {
  it('Testplanet R=200: UV-Radius 232 m ist nur 172 m Bogen, nicht 247 m', () => {
    const arc = coverageArcM(0, 232, 200);
    near(arc, 200 * Math.atan(232 / 200));
    expect(arc).toBeLessThan(172.5);
    expect(arc).toBeGreaterThan(171.5);
    // Unumgerechnet ging Planar 232 m direkt als Sehne ins Uniform – das ist
    // Bogen 2·R·asin(232/2R) = 247 m, also 75 m außerhalb der Voxel-Abdeckung.
    const arcOfOldMask = 2 * 200 * Math.asin(232 / (2 * 200));
    expect(arcOfOldMask).toBeGreaterThan(247);
    expect(arcOfOldMask).toBeLessThan(248);
    expect(arc).toBeLessThan(arcOfOldMask);
  });

  it('1-km-Planet: Umrechnung fast identisch (kein Regressionsrisiko für die Hauptwelt)', () => {
    const m = maskRadii(1000, 0, 232, 24);
    expect(m.arcM).toBeGreaterThan(227);
    expect(m.maskChordM).toBeGreaterThan(227);
    expect(m.maskChordM).toBeLessThan(228.5);
  });

  it('Maske bleibt immer unterhalb der Planar-Abdeckung (niemals Himmels-Ring)', () => {
    for (const R of [200, 400, 1000, 5000]) {
      for (const rhoP of [0, R * 0.3, R * 0.7, R]) {
        for (const cov of [0, 32, 128, 232, 400]) {
          const m = maskRadii(R, rhoP, cov, 24);
          expect(m.maskChordM).toBeLessThanOrEqual(cov + 1e-9);
          expect(m.arcM).toBeLessThanOrEqual(cov + 1e-9);
          expect(m.blendChordM).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('wächst monoton mit der Abdeckung und schrumpft mit der Krümmung', () => {
    const small = maskRadii(200, 0, 232, 24).maskChordM;
    const big = maskRadii(1000, 0, 232, 24).maskChordM;
    expect(big).toBeGreaterThan(small);
    const half = maskRadii(1000, 0, 116, 24).maskChordM;
    expect(half).toBeLessThan(big);
  });

  it('Spieler nahe Face-Rand: Maske kleiner als in Face-Mitte (konservativ)', () => {
    const center = maskRadii(200, 0, 232, 24);
    const edge = maskRadii(200, 180, 232, 24);
    expect(edge.arcM).toBeLessThan(center.arcM);
    expect(edge.maskChordM).toBeLessThan(center.maskChordM);
  });

  it('ohne Abdeckung = Maske 0, Blend-Ring bleibt positiv', () => {
    const m = maskRadii(1000, 0, 0, 24);
    near(m.maskChordM, 0);
    near(m.arcM, 0);
    expect(m.blendChordM).toBeGreaterThan(23);
    expect(m.blendChordM).toBeLessThan(24.000001);
  });

  it('Blend-Ring-Außenkante entspricht Bogen cov+ring', () => {
    const m = maskRadii(200, 0, 232, 24);
    near(m.maskChordM + m.blendChordM, arcToChordM(m.arcM + 24, 200));
  });

  it('Sättigung: über den Halbkreis hinaus klemmt die Sehne beim Durchmesser', () => {
    expect(arcToChordM(Math.PI * 1000, 1000)).toBeCloseTo(2000, 6);
    expect(arcToChordM(99999, 1000)).toBeCloseTo(2000, 6);
  });
});
