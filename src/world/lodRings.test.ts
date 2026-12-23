import { describe, expect, it } from 'vitest';
import {
  FOG_FAR_NO_RING_M,
  FOG_FAR_RING_M,
  RING_BANDS,
  RING_OUTER_M,
  fogFarBaseM,
  maskCoverageM,
  ringCoveredM,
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

  it('Abdeckung liegt innerhalb des äußeren Bandes und jenseits seines Anfangs', () => {
    const covered = ringCoveredM();
    expect(covered).toBeLessThan(RING_OUTER_M);
    expect(covered).toBeGreaterThan(RING_BANDS[2].innerM);
  });
});

describe('Maske', () => {
  it('ohne Ring bleibt die Feinabdeckung unverändert', () => {
    expect(maskCoverageM(232, false)).toBe(232);
  });

  it('mit Ring nimmt sie die größere Abdeckung (nie kleiner als der Ring)', () => {
    expect(maskCoverageM(232, true)).toBe(ringCoveredM());
    expect(maskCoverageM(900, true)).toBe(900);
  });

  it('Maskenbogen folgt der Abdeckung ohne Übergriff', () => {
    const R = 30000;
    const cov = ringCoveredM();
    const { arcM, maskChordM } = maskRadii(R, 0, cov, 24);
    expect(arcM).toBeCloseTo(coverageArcM(0, cov, R), 6);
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
    expect(fogFarBaseM(true)).toBeGreaterThanOrEqual(ringCoveredM());
  });
});
