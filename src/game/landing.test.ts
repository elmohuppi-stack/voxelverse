import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { checkLandingSite, LAND_S, landingPose, offsetDir } from './landing';

const R = 1000;
const dir = new THREE.Vector3(0, 1, 0);
const heading = new THREE.Vector3(0, 0, 1);
/** Gelände aus einer Höhenfunktion über den Metern quer (x) und voraus (z). */
const ground = (h: (x: number, z: number) => number) => (d: THREE.Vector3) => R + h((d.x / d.y) * R, (d.z / d.y) * R);

describe('checkLandingSite', () => {
  it('nimmt ebenen Boden an', () => {
    const s = checkLandingSite(ground(() => 0), dir, heading, R);
    expect(s).toEqual({ flat: true, rest: R, drops: [0, 0, 0, 0] });
  });

  it('gleicht eine Stufe von 1 m mit den Beinen aus', () => {
    const s = checkLandingSite(ground((_, z) => (z > 1 ? 1 : 0)), dir, heading, R);
    expect(s.flat).toBe(true);
    expect(s.rest).toBe(R + 1);
    expect(s.drops).toEqual([0, 0, 1, 1]);
  });

  it('lehnt 2 m Höhenunterschied zwischen den Beinen ab', () => {
    expect(checkLandingSite(ground((_, z) => (z > 1 ? 2 : 0)), dir, heading, R).flat).toBe(false);
  });

  it('lehnt eine Wand neben den Flügeln ab', () => {
    expect(checkLandingSite(ground((x) => (Math.abs(x) > 4 ? 3 : 0)), dir, heading, R).flat).toBe(false);
  });

  it('rechnet quer in der Modellachse (oben × Bug)', () => {
    expect(offsetDir(dir, heading, 2, 0, R).x).toBeGreaterThan(0);
  });
});

describe('landingPose', () => {
  it('beginnt schwebend mit Düsen hinten und ohne Fahrwerk', () => {
    expect(landingPose(0)).toMatchObject({ pods: 0, gear: 0, height: 1, done: false });
  });

  it('hat Düsen und Fahrwerk draußen, bevor es aufsetzt', () => {
    const p = landingPose(1.7);
    expect(p.pods).toBe(1);
    expect(p.gear).toBe(1);
    expect(p.height).toBeGreaterThan(0);
  });

  it('steht am Ende ohne Schub', () => {
    expect(landingPose(LAND_S)).toEqual({ pods: 1, gear: 1, height: 0, thrust: 0, done: true });
  });
});
