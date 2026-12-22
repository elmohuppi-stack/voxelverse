import { describe, expect, it } from 'vitest';
import { AIR, ORE, STONE } from '../voxel/world';
import { scanBlocks } from './scanner';

describe('Scanner', () => {
  it('zählt nur die gesuchte Art und findet das nächste Vorkommen', () => {
    const cells = new Map<string, number>([
      ['0,0,3', ORE],
      ['-2,1,0', ORE],
      ['1,0,0', STONE],
    ]);
    const res = scanBlocks((dk, di, dj) => cells.get(`${dk},${di},${dj}`) ?? AIR, ORE, 5);
    expect(res.count).toBe(2);
    expect(res.nearest).toBeCloseTo(Math.sqrt(5), 6);
    expect(res.nearestDk).toBe(-2);
  });

  it('meldet nichts, wenn kein Vorkommen im Radius liegt', () => {
    const res = scanBlocks(() => AIR, ORE, 4);
    expect(res.count).toBe(0);
    expect(res.nearest).toBe(Infinity);
  });

  it('ignoriert Blöcke außerhalb des Radius', () => {
    const res = scanBlocks((dk, di, dj) => (dk === 6 && di === 0 && dj === 0 ? ORE : AIR), ORE, 5);
    expect(res.count).toBe(0);
  });
});
