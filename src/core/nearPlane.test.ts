import { describe, expect, it } from 'vitest';
import { CHASE_NEAR_MAX_M, nearPlaneM } from './nearPlane';

describe('nearPlaneM', () => {
  it('wächst ohne Schiff im Bild mit der Höhe', () => {
    expect(nearPlaneM(0, false)).toBe(0.1);
    expect(nearPlaneM(30000, false)).toBe(600);
  });

  it('schneidet mit Schiff im Bild nie in das Schiff (Kamera 16 m, Ausdehnung < 8 m)', () => {
    for (const alt of [2, 300, 650, 3000, 30000]) {
      expect(nearPlaneM(alt, true)).toBeLessThanOrEqual(CHASE_NEAR_MAX_M);
    }
    expect(CHASE_NEAR_MAX_M).toBeLessThan(16 - 8);
  });
});
