import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EXIT_OFFSET_M, Ship } from './ship';

describe('Ship', () => {
  it('parkt auf der Oberfläche mit tangentialer Bugrichtung', () => {
    const s = new Ship();
    s.park(new THREE.Vector3(0, 0, 500), new THREE.Vector3(1, 0, 3));
    expect(s.dir.z).toBeCloseTo(1, 9);
    expect(s.heading.dot(s.dir)).toBeCloseTo(0, 9);
    expect(s.heading.length()).toBeCloseTo(1, 9);
  });

  it('bleibt auch bei senkrechtem Blick gültig', () => {
    const s = new Ship();
    s.park(new THREE.Vector3(0, 100, 0), new THREE.Vector3(0, -1, 0));
    expect(s.heading.length()).toBeCloseTo(1, 9);
    expect(s.heading.dot(s.dir)).toBeCloseTo(0, 9);
  });

  it('setzt den Spieler neben das Schiff', () => {
    const s = new Ship();
    s.park(new THREE.Vector3(0, 1000, 0), new THREE.Vector3(1, 0, 0));
    expect(s.exitDir(1000).distanceTo(s.dir) * 1000).toBeCloseTo(EXIT_OFFSET_M, 2);
  });

  it('speichert und lädt, kaputte Daten werden verworfen', () => {
    const a = new Ship();
    a.park(new THREE.Vector3(3, 4, 5), new THREE.Vector3(1, 0, 0));
    const b = new Ship();
    expect(b.fromJSON(JSON.parse(JSON.stringify(a.toJSON())))).toBe(true);
    expect(b.dir.distanceTo(a.dir)).toBeCloseTo(0, 9);
    expect(b.fromJSON({ dir: [0, 0, 0], heading: [1, 0, 0] })).toBe(false);
    expect(b.fromJSON('kaputt')).toBe(false);
  });
});
