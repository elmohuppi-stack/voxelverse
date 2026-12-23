import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { VoxelWorld } from '../voxel/world';
import { cellAt } from '../voxel/faceGrid';
import { FloatingOrigin } from '../core/floatingOrigin';
import { Flight, type FlightInput } from './flight';
import { EYE_HEIGHT } from './walker';

const SEED = 1337;
const RADIUS = 1000;

const NO_INPUT: FlightInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  up: false,
  down: false,
};

function setup(): { world: VoxelWorld; flight: Flight; target: THREE.Vector3 } {
  const world = new VoxelWorld(RADIUS, createTerrain(SEED));
  const flight = new Flight((dir) => world.groundRadiusAt(dir), RADIUS);
  const target = new THREE.Vector3(0.2, 1, 0.1).normalize();
  return { world, flight, target };
}

/** Substeps wie in der Hauptloop (≤ 1/120); optional mit Origin-Rebasing. */
function simulate(
  flight: Flight,
  frame: FloatingOrigin | null,
  pattern: number[],
  input: FlightInput = NO_INPUT,
  maxSeconds = 180,
): number {
  let t = 0;
  let i = 0;
  while (!flight.landed && t < maxSeconds) {
    const dt = pattern[i % pattern.length];
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const sub = dt / steps;
    for (let s = 0; s < steps && !flight.landed; s++) flight.update(sub, input);
    frame?.update(flight.position);
    t += dt;
    i++;
  }
  return t;
}

describe('Flight (S4-Testvehikel)', () => {
  it('Start im Orbit: 30 km über Grund, Blick nach unten', () => {
    const { flight, target } = setup();
    flight.startInOrbit(target, 30_000, 0);
    expect(flight.altitude).toBeCloseTo(30_000 + EYE_HEIGHT, 6);
    expect(flight.pitch).toBeLessThan(0);
    expect(flight.landed).toBe(false);
  });

  it('Takeoff steigt auf und landet nicht sofort wieder', () => {
    const { world, flight, target } = setup();
    const feet = target.clone().multiplyScalar(world.groundRadiusAt(target));
    flight.takeoff(feet, 0, 0);
    for (let i = 0; i < 240; i++) flight.update(1 / 120, NO_INPUT);
    expect(flight.altitude).toBeGreaterThan(5);
    expect(flight.landed).toBe(false);
  });

  it('Touchdown übergibt eine Fußposition exakt auf dem Boden', () => {
    const { world, flight, target } = setup();
    flight.position.copy(target).multiplyScalar(world.groundRadiusAt(target) + 6);
    flight.velocity.copy(target).multiplyScalar(-3);
    simulate(flight, null, [1 / 60], { ...NO_INPUT, down: true }, 15);
    expect(flight.landed).toBe(true);
    const feet = new THREE.Vector3();
    flight.landingFeet(feet);
    const soll = target.clone().multiplyScalar(world.groundRadiusAt(target));
    expect(feet.distanceTo(soll)).toBeLessThan(0.01);
  });

  it('Auto-Landung: Landepunkt reproduzierbar (≤ 1 Block) bei verschiedenen dt-Mustern und Rebase-Historien', () => {
    const approach = (
      pattern: number[],
      threshold: number,
    ): { cell: { face: number; i: number; j: number; k: number }; feet: THREE.Vector3; rebases: number } => {
      const { world, flight, target } = setup();
      const frame = new FloatingOrigin(threshold);
      // Start im Orbit über einem ~13 km seitlich versetzten Punkt.
      flight.startInOrbit(new THREE.Vector3(0.5, 1, -0.3), 30_000, 0);
      flight.beginApproach(target);
      simulate(flight, frame, pattern);
      expect(flight.landed).toBe(true);
      const feet = new THREE.Vector3();
      flight.landingFeet(feet);
      return { cell: cellAt(world.grid, feet), feet, rebases: frame.rebases };
    };

    const a = approach([1 / 60], 10_000);
    const b = approach([1 / 30, 1 / 144, 1 / 50, 1 / 90], 2000);

    const { world, target } = setup();
    const targetFeet = target.clone().multiplyScalar(world.groundRadiusAt(target));
    // Gleiche Konvention wie die Walker-Übergabe: Landepunkt = Fußposition.
    const targetCell = cellAt(world.grid, targetFeet);

    // DoD ≤ 1 Block: face/i/j exakt; k darf an der Ganzzahl-Grenze durch
    // Float-Rundung um 1 kippen (Fußposition liegt exakt auf der Blockgrenze,
    // cellAt = floor). Der physikalische Landepunkt ist identisch.
    const sameCell = (x: typeof a.cell, y: typeof a.cell): void => {
      expect(x.face).toBe(y.face);
      expect(x.i).toBe(y.i);
      expect(x.j).toBe(y.j);
      expect(Math.abs(x.k - y.k)).toBeLessThanOrEqual(1);
    };
    sameCell(a.cell, b.cell);
    sameCell(a.cell, targetCell);
    expect(a.feet.distanceTo(b.feet)).toBeLessThan(0.01);
    expect(a.feet.distanceTo(targetFeet)).toBeLessThanOrEqual(1);
    expect(b.feet.distanceTo(targetFeet)).toBeLessThanOrEqual(1);
    // Unterschiedliche Rebase-Historien dürfen die Landung nicht beeinflussen.
    expect(a.rebases).toBeGreaterThan(0);
    expect(b.rebases).toBeGreaterThan(a.rebases);
  });

  it('Auto-Landung konvergiert horizontal vor dem Aufsetzen (< 0.5 m bei < 5 m Höhe)', () => {
    const { flight, target } = setup();
    flight.startInOrbit(new THREE.Vector3(0.5, 1, -0.3), 30_000, 0);
    flight.beginApproach(target);
    let checked = false;
    for (let t = 0; t < 180 && !flight.landed; t += 1 / 60) {
      flight.update(1 / 120, NO_INPUT);
      flight.update(1 / 120, NO_INPUT);
      const alt = flight.altitude;
      if (alt < 5) {
        const dir = flight.position.clone().normalize();
        const offset = dir.distanceTo(target) * flight.position.length();
        expect(offset).toBeLessThan(0.5);
        checked = true;
      }
    }
    expect(flight.landed).toBe(true);
    expect(checked).toBe(true);
  });

  it('Tangentialflug mit hohem Tempo bleibt stabil (kein Basis-Flip beim Achsenkreuzen)', () => {
    // Regression: Der alte Referenzvektor-Wechsel bei |up.y| ≥ 0.99 ließ die
    // Wish-Richtung kippen und bremste den Flug von ~2400 auf ~220 m/s aus.
    const { flight, target } = setup();
    flight.startInOrbit(target, 30_000, 0);
    flight.pitch = 0;
    for (let i = 0; i < 600; i++) flight.update(1 / 120, { ...NO_INPUT, forward: true });
    expect(flight.velocity.length()).toBeGreaterThan(2000);
  });

  it('manuelle Eingabe bricht die Auto-Landung ab', () => {
    const { flight, target } = setup();
    flight.startInOrbit(target, 500, 0);
    flight.beginApproach(target);
    flight.update(1 / 120, { ...NO_INPUT, forward: true });
    expect(flight.approach).toBe(false);
  });

  it('Freiflug-Geschwindigkeit skaliert mit der Höhe (Orbit schnell, Boden langsam)', () => {
    const { flight, target } = setup();
    flight.startInOrbit(target, 30_000, 0);
    // Radial nach außen: Höhe steigt, das Speed-Limit bleibt bei 2500.
    // (Radial nach innen würde die Höhe und damit das Limit senken.)
    flight.pitch = Math.PI / 2;
    for (let i = 0; i < 600; i++) flight.update(1 / 120, { ...NO_INPUT, forward: true });
    expect(flight.velocity.length()).toBeGreaterThan(2000);
    expect(flight.velocity.length()).toBeLessThanOrEqual(2500 + 1e-6);

    const second = setup();
    second.flight.startInOrbit(second.target, 10, 0);
    second.flight.pitch = 0;
    for (let i = 0; i < 60; i++) second.flight.update(1 / 120, { ...NO_INPUT, forward: true });
    expect(second.flight.velocity.length()).toBeLessThanOrEqual(8 + 1e-6);
    expect(second.flight.velocity.length()).toBeGreaterThan(4);
  });
});

describe('Flight – Kamera im Anflug', () => {
  it('dreht sich von 30 km bis zum Aufsetzen ohne Sprünge', () => {
    const world = new VoxelWorld(1000, createTerrain(1337));
    const flight = new Flight((d) => world.groundRadiusAt(d), 1000);
    const spawn = new THREE.Vector3(0.2, 1, 0.1).normalize();
    flight.startInOrbit(spawn, 30000, 0);
    flight.beginApproach(spawn);
    const camera = new THREE.PerspectiveCamera();
    const prev = new THREE.Quaternion();
    const idle = { forward: false, back: false, left: false, right: false, up: false, down: false };
    let maxDeg = 0;
    for (let frame = 0; frame < 3000 && !flight.landed; frame++) {
      flight.update(1 / 120, idle);
      flight.update(1 / 120, idle);
      flight.applyToCamera(camera);
      if (frame > 0) maxDeg = Math.max(maxDeg, THREE.MathUtils.radToDeg(prev.angleTo(camera.quaternion)));
      prev.copy(camera.quaternion);
    }
    expect(flight.landed).toBe(true);
    expect(maxDeg).toBeLessThan(3);
    expect(flight.pitch).toBeGreaterThan(-0.5); // Aufsetzen mit Blick nach vorn
  });
});

describe('lookAt (Debug-Blick)', () => {
  it('Kamera zeigt danach auf den Zielpunkt', () => {
    const R = 1000;
    const flight = new Flight(() => R, R);
    flight.startInOrbit(new THREE.Vector3(0, 1, 0), 600, 0);
    const dirT = new THREE.Vector3(Math.sin(0.32), Math.cos(0.32), 0);
    const target = dirT.clone().multiplyScalar(R);
    flight.lookAt(target);
    const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 50000);
    flight.applyToCamera(cam);
    const want = target.clone().sub(flight.position).normalize();
    const got = new THREE.Vector3();
    cam.getWorldDirection(got);
    expect(got.dot(want)).toBeGreaterThan(0.999);
  });
});

describe('Notbremse im Flug', () => {
  const R = 1000;
  const idle = { forward: false, back: false, left: false, right: false, up: false, down: false };
  const make = () => {
    const f = new Flight(() => R, R);
    f.startInOrbit(new THREE.Vector3(0, 1, 0), 100, 0);
    f.pitch = 0;
    return f;
  };

  it('begrenzt Vorwärts- und Sinkflug, aber nicht das Steigen', () => {
    for (const [key, limited] of [['forward', true], ['down', true], ['up', false]] as const) {
      const f = make();
      f.speedLimit = 10;
      for (let i = 0; i < 120; i++) f.update(1 / 120, { ...idle, [key]: true });
      const v = f.velocity.length();
      if (limited) expect(v).toBeLessThanOrEqual(10.01);
      else expect(v).toBeGreaterThan(30);
    }
  });

  it('verlangsamt die Auto-Landung', () => {
    const f = make();
    f.speedLimit = 10;
    f.beginApproach(new THREE.Vector3(0, 1, 0));
    f.update(1 / 120, idle);
    expect(f.velocity.length()).toBeCloseTo(10, 5);
  });
});
