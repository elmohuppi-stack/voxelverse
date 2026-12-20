import { describe, expect, it } from 'vitest';
import { faceUVToDir, normalize, vec3 } from '../core/coordinates';
import { createTerrain, groundRadius } from './terrain';

const DIRS = Array.from({ length: 50 }, (_, i) =>
  normalize(vec3(Math.sin(i * 1.7), Math.cos(i * 0.9), Math.sin(i * 2.3 + 1))),
);

describe('createTerrain', () => {
  it('ist deterministisch für denselben Seed', () => {
    const a = createTerrain(42);
    const b = createTerrain(42);
    for (const dir of DIRS) {
      expect(a.heightAt(dir)).toBe(b.heightAt(dir));
    }
  });

  it('unterscheidet Seeds', () => {
    const a = createTerrain(42);
    const b = createTerrain(43);
    expect(DIRS.some((dir) => a.heightAt(dir) !== b.heightAt(dir))).toBe(true);
  });

  it('bleibt im Höhenbudget (|h| < 100 m)', () => {
    const t = createTerrain(1337);
    for (const dir of DIRS) {
      expect(Math.abs(t.heightAt(dir))).toBeLessThan(100);
    }
  });

  it('hat keine Naht an der Würfelflächen-Kante (+X/-Z)', () => {
    const t = createTerrain(1337);
    for (const v of [-1, -0.4, 0, 0.6, 1]) {
      const h1 = t.heightAt(faceUVToDir(0, 1, v));
      const h2 = t.heightAt(faceUVToDir(5, -1, v));
      expect(h1).toBeCloseTo(h2, 10);
    }
  });

  it('groundRadius = Planetenradius + Höhe', () => {
    const t = createTerrain(7);
    const dir = faceUVToDir(2, 0.2, -0.3);
    expect(groundRadius(dir, t, 1000)).toBeCloseTo(1000 + t.heightAt(dir), 12);
  });
});
