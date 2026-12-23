import { describe, expect, it } from 'vitest';
import { BRAKE_ALT_M, BRAKE_COVER_M, BRAKE_MAX_MS, BRAKE_MIN_MS, brakeLimit } from './approachBrake';

describe('Notbremse', () => {
  it('bremst nicht in der Höhe und nicht bei voller Abdeckung', () => {
    expect(brakeLimit(0, BRAKE_ALT_M)).toBe(Infinity);
    expect(brakeLimit(BRAKE_COVER_M, 20)).toBe(Infinity);
  });

  it('bremst umso stärker, je weniger geladen ist', () => {
    expect(brakeLimit(0, 50)).toBe(BRAKE_MIN_MS);
    expect(brakeLimit(BRAKE_COVER_M / 2, 50)).toBe((BRAKE_MIN_MS + BRAKE_MAX_MS) / 2);
  });
});
