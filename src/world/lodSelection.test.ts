import { describe, expect, it } from 'vitest';
import {
  cellSizeM,
  MIN_CELL_M,
  patchCenterDir,
  patchEdgeM,
  patchId,
  patchMorph,
  patchUV,
  rootPatches,
  selectPatches,
  SPLIT_FACTOR,
  type PatchKey,
} from './lodSelection';

const R = 1000;

function uvArea(leaves: PatchKey[]): number[] {
  const area = [0, 0, 0, 0, 0, 0];
  for (const k of leaves) {
    const { w } = patchUV(k);
    area[k.face] += w * w;
  }
  return area;
}

describe('selectPatches', () => {
  it('liefert bei großer Distanz nur die sechs Wurzel-Patches', () => {
    const leaves = selectPatches({ x: 1e7, y: 0, z: 0 }, R);
    expect(leaves).toHaveLength(6);
    expect(leaves.every((k) => k.depth === 0)).toBe(true);
    expect(new Set(leaves.map((k) => k.face)).size).toBe(6);
  });

  it('zerlegt jede Face lückenlos und überschneidungsfrei', () => {
    for (const cam of [
      { x: 0, y: R, z: 0 },
      { x: R * 0.7, y: R * 0.7, z: 0 },
      { x: 0, y: 0, z: R + 50 },
      { x: 0, y: 30000, z: 0 },
    ]) {
      const leaves = selectPatches(cam, R);
      const ids = new Set(leaves.map(patchId));
      expect(ids.size).toBe(leaves.length);
      // Jede Face hat UV-Fläche 4 (Kantenlänge 2 × 2).
      for (const a of uvArea(leaves)) expect(a).toBeCloseTo(4, 9);
    }
  });

  it('verfeinert nahe der Kamera und hält die Mindest-Zellgröße ein', () => {
    const cam = { x: 0, y: R, z: 0 };
    const leaves = selectPatches(cam, R);
    const maxDepth = Math.max(...leaves.map((k) => k.depth));
    expect(maxDepth).toBeGreaterThanOrEqual(4);
    for (const k of leaves) expect(cellSizeM(k.depth, R)).toBeGreaterThanOrEqual(MIN_CELL_M * 0.999);
    // Das Patch unter der Kamera ist feiner als eines in der Ferne.
    const near = leaves.filter((k) => k.face === 2).reduce((m, k) => Math.max(m, k.depth), 0);
    const far = selectPatches({ x: 0, y: -1e6, z: 0 }, R).find((k) => k.face === 2)!;
    expect(near).toBeGreaterThan(far.depth);
  });

  it('bleibt bei Orbit-Abstand grob und nahe am Boden fein', () => {
    const orbit = selectPatches({ x: 0, y: R + 30000, z: 0 }, R);
    const ground = selectPatches({ x: 0, y: R + 2, z: 0 }, R);
    expect(orbit.length).toBeLessThan(ground.length);
    expect(orbit.length).toBeLessThan(200);
    expect(ground.length).toBeLessThan(1500);
  });

  it('rootPatches deckt die sechs Faces ab', () => {
    const roots = rootPatches();
    expect(roots).toHaveLength(6);
    for (const a of uvArea(roots)) expect(a).toBeCloseTo(4, 9);
  });
});

describe('patchMorph', () => {
  it('Wurzeln morphen nie', () => {
    const k = rootPatches()[2];
    expect(patchMorph(k, { x: 0, y: 0, z: 0 }, R)).toBe(0);
  });

  it('ist bei der eigenen Teilungsdistanz 0 und bei 2T gleich 1', () => {
    const k: PatchKey = { face: 4, depth: 3, i: 2, j: 5 };
    const c = patchCenterDir(k);
    const T = SPLIT_FACTOR * patchEdgeM(k.depth, R);
    const at = (d: number) => ({ x: c.x * (R + d), y: c.y * (R + d), z: c.z * (R + d) });
    expect(patchMorph(k, at(T), R)).toBeCloseTo(0, 9);
    expect(patchMorph(k, at(2 * T), R)).toBeCloseTo(1, 9);
    expect(patchMorph(k, at(1.5 * T), R)).toBeGreaterThan(0.2);
    expect(patchMorph(k, at(1.5 * T), R)).toBeLessThan(0.8);
    expect(patchMorph(k, at(10 * T), R)).toBe(1);
  });
});
