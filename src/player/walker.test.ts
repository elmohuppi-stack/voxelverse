import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createTerrain, groundRadius } from '../world/terrain';
import { Walker, type WalkerInput } from './walker';

const groundOf = (terrain: ReturnType<typeof createTerrain>) => (dir: { x: number; y: number; z: number }) =>
  groundRadius(dir, terrain, 1000);

const NO_INPUT: WalkerInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
};

function simulate(walker: Walker, seconds: number, input: WalkerInput): void {
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps; i++) walker.update(1 / 120, input);
}

describe('Walker (S1 Bewegungs-Mathematik)', () => {
  it('läuft bei Vorwärts-Input tangential über die Kugel und bleibt am Boden', () => {
    const terrain = createTerrain(7);
    const walker = new Walker(groundOf(terrain), 1000, new THREE.Vector3(0.2, 1, 0.1));
    simulate(walker, 0.5, NO_INPUT); // einschwingen
    const start = walker.position.clone();
    simulate(walker, 2, { ...NO_INPUT, forward: true });
    const displacement = walker.position.clone().sub(start).length();
    expect(displacement).toBeGreaterThan(8);
    expect(walker.altitude).toBeLessThan(0.05);
    expect(walker.onGround).toBe(true);
  });

  it('springt und landet wieder', () => {
    const terrain = createTerrain(7);
    const walker = new Walker(groundOf(terrain), 1000, new THREE.Vector3(0.2, 1, 0.1));
    simulate(walker, 0.5, NO_INPUT);
    simulate(walker, 1 / 120, { ...NO_INPUT, jump: true });
    simulate(walker, 0.3, NO_INPUT);
    expect(walker.altitude).toBeGreaterThan(0.5);
    simulate(walker, 2, NO_INPUT);
    expect(walker.altitude).toBeLessThan(0.05);
  });

  it('ohne Input bleibt die Position stehen', () => {
    const terrain = createTerrain(7);
    const walker = new Walker(groundOf(terrain), 1000, new THREE.Vector3(0.2, 1, 0.1));
    simulate(walker, 0.5, NO_INPUT);
    const start = walker.position.clone();
    simulate(walker, 1, NO_INPUT);
    expect(walker.position.distanceTo(start)).toBeLessThan(0.01);
  });

  it('Mausblick ändert yaw/pitch', () => {
    const terrain = createTerrain(7);
    const walker = new Walker(groundOf(terrain), 1000, new THREE.Vector3(0.2, 1, 0.1));
    walker.look(100, 50, 0.0022);
    expect(walker.yaw).toBeCloseTo(-0.22, 10);
    expect(walker.pitch).toBeCloseTo(-0.11, 10);
  });
});

describe('unstuck (Anti-Softlock)', () => {
  it('setzt den Läufer auf die Oberfläche über sich und stoppt ihn', () => {
    const terrain = createTerrain(7);
    const walker = new Walker(groundOf(terrain), 1000, new THREE.Vector3(0.2, 1, 0.1));
    simulate(walker, 0.5, NO_INPUT);
    walker.position.multiplyScalar(0.9); // tief in den Boden gesetzt
    walker.velocity.set(3, 3, 3);
    walker.unstuck();
    const dir = walker.position.clone().normalize();
    expect(walker.position.length()).toBeCloseTo(groundOf(terrain)(dir) + 0.5, 6);
    expect(walker.velocity.length()).toBe(0);
  });
});

describe('A/D drehen statt seitlich laufen', () => {
  it('ändert den Blickwinkel und bewegt die Position nicht seitlich', () => {
    const walker = new Walker(groundOf(createTerrain(7)), 1000, new THREE.Vector3(0.2, 1, 0.1));
    simulate(walker, 0.5, NO_INPUT);
    const start = walker.position.clone();
    const yaw0 = walker.yaw;
    simulate(walker, 1, { ...NO_INPUT, right: true });
    expect(walker.yaw).not.toBeCloseTo(yaw0, 3);
    expect(walker.position.distanceTo(start)).toBeLessThan(0.5);
  });
});
