import { describe, expect, it } from 'vitest';
import { AIR, ORE, STONE } from '../voxel/world';
import { bearingLabel, relativeBearing, scanBlocks } from './scanner';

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
    expect([res.nearestDi, res.nearestDj]).toEqual([1, 0]);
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

describe('Richtungsanzeige', () => {
  // Oben = +y, Rechts = +x, damit vorne = -z (Three.js-Kamera).
  const up = { x: 0, y: 1, z: 0 };
  const right = { x: 1, y: 0, z: 0 };
  const label = (x: number, y: number, z: number) =>
    bearingLabel(relativeBearing(up, right, { x, y, z }));

  it('unterscheidet vorne, rechts, hinten und links', () => {
    expect(label(0, 0, -5)).toBe('vorne');
    expect(label(5, 0, 0)).toBe('rechts');
    expect(label(0, 0, 5)).toBe('hinten');
    expect(label(-5, 0, 0)).toBe('links');
    expect(label(3, 0, -3)).toBe('vorne rechts');
  });

  it('ignoriert den Höhenunterschied', () => {
    expect(label(0, -20, -1)).toBe('vorne');
  });
});
