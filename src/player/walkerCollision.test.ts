import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cellAt, DEPTH } from '../voxel/faceGrid';
import { AIR, STONE, VoxelWorld } from '../voxel/world';
import { createTerrain } from '../world/terrain';
import { Walker, type WalkerInput } from './walker';

const RADIUS = 200;
const NO_INPUT: WalkerInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
};
const WALK: WalkerInput = { ...NO_INPUT, forward: true };
const JUMP: WalkerInput = { ...NO_INPUT, jump: true };

/** Flaches Testfeld (Höhe 0 überall) mit einem Walker in der Mitte. */
function setup(): { world: VoxelWorld; walker: Walker; cell: { face: 2; i: number; j: number; s: number } } {
  const world = new VoxelWorld(RADIUS, createTerrain(1, true));
  const spawn = new THREE.Vector3(0.2, 1, 0.1);
  const walker = new Walker((d) => world.groundRadiusAt(d), RADIUS, spawn, {
    supportRadius: (p) => world.supportRadius(p),
    solidAt: (p) => world.solidAt(p),
  });
  const c = cellAt(world.grid, walker.position);
  const s = world.surfaceK(2, c.i, c.j);
  return { world, walker, cell: { face: 2, i: c.i, j: c.j, s } };
}

/** Ring aus Blöcken um die Startzelle (Chebyshev-Abstand 3), `height` Blöcke über der Oberfläche. */
function ring(world: VoxelWorld, c: { i: number; j: number; s: number }, height: number): void {
  for (let di = -3; di <= 3; di++) {
    for (let dj = -3; dj <= 3; dj++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== 3) continue;
      for (let h = 1; h <= height; h++) world.setBlock(2, c.i + di, c.j + dj, c.s + h, STONE);
    }
  }
}

function simulate(walker: Walker, seconds: number, input: WalkerInput): number {
  let maxRise = 0;
  const steps = Math.round(seconds * 120);
  for (let n = 0; n < steps; n++) {
    walker.update(1 / 120, input);
    maxRise = Math.max(maxRise, walker.altitude);
  }
  return maxRise;
}

describe('Walker mit Voxel-Kollision', () => {
  it('ohne Wand läuft der Walker frei los', () => {
    const { walker } = setup();
    const start = walker.position.clone();
    simulate(walker, 2, WALK);
    expect(walker.position.distanceTo(start)).toBeGreaterThan(8);
  });

  it('eine 2 Blöcke hohe Wand blockiert den Läufer', () => {
    const { world, walker, cell } = setup();
    ring(world, cell, 2);
    const start = walker.position.clone();
    simulate(walker, 3, WALK);
    expect(walker.position.distanceTo(start)).toBeLessThan(3.5);
  });

  it('schräg gegen eine 2-Block-Wand gedrückt klettert der Läufer nicht hoch', () => {
    // Regression (Browser-Check Phase 1): Seed/Lage aus dem Fund, Walker rutscht an der Wand entlang.
    const world = new VoxelWorld(RADIUS, createTerrain(4242, true));
    for (let di = -3; di <= 3; di++) {
      for (let dj = -3; dj <= 3; dj++) {
        for (const k of [1, 2]) world.setBlock(2, 230 + di, 184 + dj, k, STONE);
      }
    }
    const walker = new Walker((d) => world.groundRadiusAt(d), RADIUS, new THREE.Vector3(0.2, 1, 0.1), {
      supportRadius: (p) => world.supportRadius(p),
      solidAt: (p) => world.solidAt(p),
    });
    expect(simulate(walker, 3, WALK)).toBeLessThan(0.6); // Start liegt 0,5 m über Grund
  });

  it('beim Stufensteigen folgt das Auge ohne Sprung', () => {
    const { world, walker, cell } = setup();
    ring(world, cell, 1);
    const camera = new THREE.PerspectiveCamera();
    walker.applyToCamera(camera);
    let prev = camera.position.length();
    let maxJump = 0;
    for (let frame = 0; frame < 180; frame++) {
      walker.update(1 / 120, WALK);
      walker.update(1 / 120, WALK);
      walker.applyToCamera(camera);
      maxJump = Math.max(maxJump, Math.abs(camera.position.length() - prev));
      prev = camera.position.length();
    }
    expect(maxJump).toBeLessThan(0.2); // vorher ~1 m in einem Bild
  });

  it('eine 1 Block hohe Stufe wird erklommen', () => {
    const { world, walker, cell } = setup();
    ring(world, cell, 1);
    const start = walker.position.clone();
    simulate(walker, 3, WALK);
    expect(walker.position.distanceTo(start)).toBeGreaterThan(4);
  });

  it('unter einer Decke kann man nicht hochspringen', () => {
    const { world, walker, cell } = setup();
    for (let di = -6; di <= 6; di++) {
      for (let dj = -6; dj <= 6; dj++) world.setBlock(2, cell.i + di, cell.j + dj, cell.s + 3, STONE);
    }
    simulate(walker, 0.5, NO_INPUT);
    const maxRise = simulate(walker, 1.5, JUMP);
    expect(maxRise).toBeLessThan(0.5);
  });

  it('ohne Decke springt der Läufer normal hoch', () => {
    const { walker } = setup();
    simulate(walker, 0.5, NO_INPUT);
    const maxRise = simulate(walker, 1.5, JUMP);
    // Sprunghöhe = v²/(2g) = 7²/(2·15) ≈ 1.63 m
    expect(maxRise).toBeGreaterThan(1.4);
  });

  it('fällt in ein gegrabenes Loch bis zum Bedrock', () => {
    const { world, walker, cell } = setup();
    for (let k = cell.s; k >= cell.s - DEPTH; k--) world.setBlock(2, cell.i, cell.j, k, AIR);
    const start = walker.position.length();
    simulate(walker, 2, NO_INPUT);
    expect(walker.position.length()).toBeLessThan(start - 10);
    expect(walker.onGround).toBe(true);
  });
});
