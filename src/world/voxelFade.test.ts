import { describe, expect, it } from 'vitest';
import { voxelFade, VOXEL_FULL_ALT_M, VOXEL_HIDDEN_ALT_M } from './voxelFade';

describe('voxelFade', () => {
  it('zeigt am Boden nur Voxel, aus der Höhe nur das Heightfield', () => {
    expect(voxelFade(0)).toBe(1);
    expect(voxelFade(VOXEL_FULL_ALT_M)).toBe(1);
    expect(voxelFade(VOXEL_HIDDEN_ALT_M)).toBe(0);
    expect(voxelFade(30000)).toBe(0);
  });

  it('blendet dazwischen monoton und ohne Sprung', () => {
    let prev = 1;
    for (let alt = 0; alt <= 200; alt++) {
      const f = voxelFade(alt);
      expect(f).toBeLessThanOrEqual(prev);
      expect(prev - f).toBeLessThan(0.03);
      prev = f;
    }
  });
});
