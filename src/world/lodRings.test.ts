import { describe, expect, it } from 'vitest';
import {
  FOG_FAR_NO_RING_M,
  FOG_FAR_RING_M,
  RING_BANDS,
  RING_OUTER_M,
  fogFarBaseM,
  maskCoverageM,
} from './lodRings';
import { maskRadii, coverageArcM } from '../core/maskMetric';
import { FINE_OUTER_M } from '../voxel/manager';

describe('Ring-Bänder', () => {
  it('lückenlos und mit 2/4/8 m aufsteigend', () => {
    expect(RING_BANDS.map((b) => b.step)).toEqual([2, 4, 8]);
    expect(RING_BANDS[0].innerM).toBe(FINE_OUTER_M);
    expect(RING_BANDS[0].innerM).toBeGreaterThan(200);
    for (let i = 1; i < RING_BANDS.length; i++) {
      expect(RING_BANDS[i].innerM).toBe(RING_BANDS[i - 1].outerM);
    }
    expect(RING_OUTER_M).toBe(800);
  });
});

/** Abdeckung eines vollständig geladenen Rings entspricht seinem Außenrand. */
const FULL = RING_BANDS.map((b) => b.outerM);

describe('Maske', () => {
  it('ohne Ringe bleibt die Feinabdeckung unverändert', () => {
    expect(maskCoverageM(232, [])).toBe(232);
  });

  it('geladene Ringe erweitern die Abdeckung bis zum äußeren Rand', () => {
    expect(maskCoverageM(FINE_OUTER_M, FULL)).toBe(RING_OUTER_M);
  });

  it('nicht geladene Ringe und Lücken darunter bleiben unmaskiert (kein Loch)', () => {
    // Feine Ebene streamt noch: fertige Ringe außen zählen nicht.
    expect(maskCoverageM(100, FULL)).toBe(100);
    // Ring 1 halb geladen: Abdeckung endet dort, Ring 2 und 3 zählen nicht.
    expect(maskCoverageM(FINE_OUTER_M, [260, FULL[1], FULL[2]])).toBe(260);
    expect(maskCoverageM(FINE_OUTER_M, [0, 0, 0])).toBe(FINE_OUTER_M);
  });

  it('Maskenbogen folgt der Abdeckung ohne Übergriff', () => {
    const R = 30000;
    const { arcM, maskChordM } = maskRadii(R, 0, RING_OUTER_M, 24);
    expect(arcM).toBeCloseTo(coverageArcM(0, RING_OUTER_M, R), 6);
    expect(maskChordM).toBeGreaterThan(0);
  });
});

describe('Fog', () => {
  it('Fog-Ende folgt dem äußeren Ring, sonst dem heutigen Wert', () => {
    expect(fogFarBaseM(false)).toBe(FOG_FAR_NO_RING_M);
    expect(fogFarBaseM(true)).toBe(FOG_FAR_RING_M);
    expect(fogFarBaseM(true)).toBeGreaterThan(fogFarBaseM(false));
  });

  it('Fog-Ende liegt nie vor der Maskenabdeckung', () => {
    expect(fogFarBaseM(true)).toBeGreaterThanOrEqual(RING_OUTER_M);
  });
});
