import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FloatingOrigin } from './floatingOrigin';
import { createTerrain } from '../world/terrain';
import { VoxelWorld } from '../voxel/world';
import { buildChunkMeshData } from '../voxel/meshData';
import { cellAt } from '../voxel/faceGrid';

const SEED = 1337;
const RADIUS = 1000;

function surfaceDir(): THREE.Vector3 {
  return new THREE.Vector3(0.2, 1, 0.1).normalize();
}

/** Kamera planet-lokal setzen, dann in den Render-Raum (−origin) verschieben. */
function placeCamera(
  camera: THREE.PerspectiveCamera,
  planetLocal: THREE.Vector3,
  targetPlanetLocal: THREE.Vector3,
  origin: THREE.Vector3,
): void {
  camera.position.copy(planetLocal).sub(origin);
  camera.up.copy(planetLocal).normalize();
  camera.lookAt(targetPlanetLocal.clone().sub(origin));
  camera.updateMatrixWorld(true);
}

function chunkScene(): { root: THREE.Group; mesh: THREE.Mesh; world: VoxelWorld } {
  const world = new VoxelWorld(RADIUS, createTerrain(SEED));
  const c = cellAt(world.grid, surfaceDir().multiplyScalar(RADIUS + 50));
  const s = world.surfaceK(c.face, c.i, c.j);
  const chunk = world.chunkOf(c.face, c.i, c.j, s);
  const data = buildChunkMeshData(world, world.grid, chunk.face, chunk.cx, chunk.cy, chunk.cz);
  if (!data) throw new Error('Chunk leer');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  const mesh = new THREE.Mesh(geo);
  const root = new THREE.Group();
  root.add(mesh);
  return { root, mesh, world };
}

describe('Kamera-relative Matrizen (S4, E13)', () => {
  it('Rebase lässt die modelViewMatrix unverändert (kein Sprung im Bild)', () => {
    const { root, mesh } = chunkScene();
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 50000);
    const camPlanet = surfaceDir().multiplyScalar(31_000);
    const target = new THREE.Vector3(0.3, 1, 0.15).normalize().multiplyScalar(RADIUS + 50);
    const zero = new THREE.Vector3();

    // Vor dem Rebase: Origin = Planetenmittelpunkt.
    placeCamera(camera, camPlanet, target, zero);
    root.updateMatrixWorld(true);
    const mvA = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);

    // Nach dem Rebase: Origin = Kamera, worldRoot und Kamera verschoben.
    const frame = new FloatingOrigin(10_000);
    expect(frame.update(camPlanet)).toBe(true);
    const origin = new THREE.Vector3(frame.origin.x, frame.origin.y, frame.origin.z);
    root.position.copy(origin).multiplyScalar(-1);
    root.updateMatrixWorld(true);
    placeCamera(camera, camPlanet, target, origin);
    const mvB = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);

    for (let i = 0; i < 16; i++) {
      expect(mvB.elements[i]).toBeCloseTo(mvA.elements[i], 8);
    }
  });

  it('float32-Upload der modelViewMatrix ist submillimeter-genau, auch wenn der Origin ~10 km entfernt ist', () => {
    const { root, mesh } = chunkScene();
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 50000);
    const dir = surfaceDir();
    const groundR = RADIUS + 40;
    const camPlanet = dir.clone().multiplyScalar(groundR + 1.7);
    const target = dir.clone().multiplyScalar(groundR);

    // Schlechtester Fall zwischen zwei Rebases: Origin knapp 10 km entfernt.
    const frame = new FloatingOrigin(10_000);
    frame.origin = { x: camPlanet.x, y: camPlanet.y + 9999, z: camPlanet.z };
    expect(frame.update(camPlanet)).toBe(false);
    const origin = new THREE.Vector3(frame.origin.x, frame.origin.y, frame.origin.z);
    root.position.copy(origin).multiplyScalar(-1);
    root.updateMatrixWorld(true);
    placeCamera(camera, camPlanet, target, origin);
    const mv = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);

    // modelMatrix allein trägt große Koordinaten (~10 km) …
    const modelTranslation = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    expect(modelTranslation.length()).toBeGreaterThan(5000);
    // … aber die transformierten Vertices liegen kamera-relativ nah (< 500 m).
    const pos = mesh.geometry.getAttribute('position');
    const v = new THREE.Vector3();
    let maxViewDist = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mv);
      maxViewDist = Math.max(maxViewDist, v.length());
    }
    expect(maxViewDist).toBeLessThan(500);

    // float32-Rundung des Uploads: Fehler < 0.1 mm → kein sichtbares Jittern.
    let maxErr = 0;
    for (const e of mv.elements) maxErr = Math.max(maxErr, Math.abs(Math.fround(e) - e));
    expect(maxErr).toBeLessThan(1e-4);
  });

  it('Vertex-Buffer bleiben planet-lokal (≤ Radius + Ausbau), nie Weltkoordinaten', () => {
    const { mesh } = chunkScene();
    const pos = mesh.geometry.getAttribute('position');
    let maxAbs = 0;
    for (let i = 0; i < pos.count * 3; i++) {
      maxAbs = Math.max(maxAbs, Math.abs((pos.array as Float32Array)[i]));
    }
    expect(maxAbs).toBeLessThan(RADIUS + 100);
  });

  it('dynamische Near-Plane hält die Tiefenauflösung unter 1 Block (Orbit wie Oberfläche)', () => {
    // Näherung für 24-bit-Depth bei Perspektivprojektion: Δz ≈ z² / (near · 2²⁴).
    const resolution = (z: number, near: number): number => (z * z) / (near * 2 ** 24);
    const nearFor = (alt: number): number => Math.max(0.1, alt * 0.02);

    // Alte fixe Near-Plane 0.1 wäre im Orbit katastrophal (> 100 m Auflösung).
    expect(resolution(31_000, 0.1)).toBeGreaterThan(100);

    for (const alt of [1.7, 50, 500, 5000, 30_000]) {
      const z = alt + RADIUS; // Blick auf die Oberfläche
      expect(resolution(z, nearFor(alt))).toBeLessThan(1);
    }
  });
});
