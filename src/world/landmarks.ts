import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { groundRadius, type Terrain } from './terrain';

/**
 * Felsen um den Spawn: Orientierung auf dem glatten Heightfield, solange
 * dort noch keine Voxel stehen.
 */
export interface LandmarkHandle {
  group: THREE.Group;
  /** Felsen nur zeigen, solange sie nicht im Voxel-Nahbereich begraben wären. */
  rocks: THREE.InstancedMesh;
}

export function buildLandmarks(
  terrain: Terrain,
  planetRadius: number,
  spawnDir: THREE.Vector3,
  seed: number,
): LandmarkHandle {
  const group = new THREE.Group();
  const rng = mulberry32(seed ^ 0x51ab);
  const up = spawnDir.clone().normalize();
  const ref = Math.abs(up.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const east = new THREE.Vector3().crossVectors(up, ref).normalize();
  const north = new THREE.Vector3().crossVectors(east, up).normalize();

  const dirAt = (a: number, b: number): THREE.Vector3 =>
    up.clone().addScaledVector(east, a / planetRadius).addScaledVector(north, b / planetRadius).normalize();

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8f93, roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 240);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 240; i++) {
    const dir = dirAt((rng() * 2 - 1) * 160, (rng() * 2 - 1) * 160);
    const size = 0.6 + rng() * 2.4;
    p.copy(dir).multiplyScalar(groundRadius(dir, terrain, planetRadius) + size * 0.3);
    q.setFromUnitVectors(yAxis, dir);
    s.set(size, size * (0.6 + rng() * 0.8), size);
    m.compose(p, q, s);
    rocks.setMatrixAt(i, m);
  }
  group.add(rocks);

  return { group, rocks };
}
