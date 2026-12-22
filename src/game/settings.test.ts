import { describe, expect, it } from 'vitest';
import { parseQuality, pixelRatioFor } from './settings';

describe('settings', () => {
  it('parst Qualität mit Standard Hoch', () => {
    expect(parseQuality('low')).toBe('low');
    expect(parseQuality('high')).toBe('high');
    expect(parseQuality('kaputt')).toBe('high');
    expect(parseQuality(null)).toBe('high');
  });

  it('begrenzt die Pixeldichte je Qualität', () => {
    expect(pixelRatioFor('low', 3)).toBe(1);
    expect(pixelRatioFor('high', 3)).toBe(2);
    expect(pixelRatioFor('high', 1.5)).toBe(1.5);
  });
});
