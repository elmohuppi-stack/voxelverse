import { describe, expect, it } from 'vitest';
import { skyBlend } from './sky';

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
