import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { GRASS, ORE, VoxelWorld } from './world';

describe('Erz im Gestein', () => {
  const world = new VoxelWorld(1000, createTerrain(1337));

  it('kommt im Gestein vor, aber nie an der Oberfläche', () => {
    let ores = 0;
    let surfaceOre = 0;
    for (let i = 300; i < 360; i++) {
      for (let j = 300; j < 360; j++) {
        const s = world.surfaceK(2, i, j);
        for (let k = s - 16; k <= s; k++) {
          if (world.getBlock(2, i, j, k) !== ORE) continue;
          ores++;
          if (k > s - 4) surfaceOre++;
        }
        expect(world.getBlock(2, i, j, s)).toBe(GRASS);
      }
    }
    expect(ores).toBeGreaterThan(0);
    expect(surfaceOre).toBe(0);
  });

  it('ist deterministisch (gleicher Seed, gleiche Zelle)', () => {
    const other = new VoxelWorld(1000, createTerrain(1337));
    for (const [i, j, k] of [[310, 320, 1], [330, 301, 1], [355, 340, 1]]) {
      const s = world.surfaceK(2, i, j);
      expect(other.getBlock(2, i, j, s - 6 + k)).toBe(world.getBlock(2, i, j, s - 6 + k));
    }
  });
});
