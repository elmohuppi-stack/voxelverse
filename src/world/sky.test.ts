import { describe, expect, it } from 'vitest';
import {
  SPACE_FULL_M,
  SPACE_START_M,
  limbElevation,
  skyBlend,
  spaceFactor,
  starBrightness,
} from './sky';

describe('skyBlend', () => {
  it('ist am Horizont 0 und im Zenit 1', () => {
    expect(skyBlend(0)).toBe(0);
    expect(skyBlend(1)).toBe(1);
  });
  it('bleibt unterhalb des Horizonts beim Horizontfarbton', () => {
    expect(skyBlend(-0.5)).toBe(0);
  });
  it('wächst monoton mit der Höhe', () => {
    let prev = -1;
    for (let e = 0; e <= 1; e += 0.05) {
      const b = skyBlend(e);
      expect(b).toBeGreaterThanOrEqual(prev);
      prev = b;
    }
  });
});

describe('Weg ins All', () => {
  it('bleibt in Bodennähe Atmosphäre ohne Sterne und wird oben zum All', () => {
    expect(spaceFactor(SPACE_START_M)).toBe(0);
    expect(starBrightness(100)).toBe(0);
    expect(spaceFactor(SPACE_FULL_M)).toBe(1);
    expect(starBrightness(30000)).toBe(1);
  });
  it('dunkelt und leuchtet monoton auf', () => {
    for (let h = SPACE_START_M; h < SPACE_FULL_M; h += 50) {
      expect(spaceFactor(h + 50)).toBeGreaterThanOrEqual(spaceFactor(h));
      expect(starBrightness(h + 50)).toBeGreaterThanOrEqual(starBrightness(h));
    }
  });
  it('senkt den Planetenrand mit der Höhe ab', () => {
    expect(limbElevation(0, 1000)).toBeCloseTo(0, 6);
    expect(limbElevation(1000, 1000)).toBeCloseTo(-Math.sin(Math.PI / 3), 6);
  });
});
