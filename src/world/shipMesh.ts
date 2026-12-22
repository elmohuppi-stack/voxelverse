import * as THREE from 'three';
import type { Ship } from '../game/ship';

/** Einfaches Schiffsmodell aus Grundkörpern. Lokale Achsen: +Z = Bug, +Y = oben, Boden bei y = 0. */
export function buildShipMesh(): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xc9d2dc, roughness: 0.6, metalness: 0.1, emissive: 0x333a44 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a434f, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x35b6ff, emissive: 0x0d4f7a, roughness: 0.2 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff5a00, emissiveIntensity: 0.8 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(3, 1.6, 5), hullMat, 0, 1.7, 0);
  const nose = add(new THREE.ConeGeometry(1.5, 2.4, 4), hullMat, 0, 1.7, 3.7);
  nose.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  nose.scale.z = 0.55;
  add(new THREE.BoxGeometry(1.8, 0.8, 1.8), glassMat, 0, 2.7, 1);
  add(new THREE.BoxGeometry(7.5, 0.25, 2.2), darkMat, 0, 1.5, -0.9);
  add(new THREE.BoxGeometry(0.2, 1.4, 1.2), darkMat, 0, 3.1, -1.9);
  for (const x of [-0.8, 0.8]) add(new THREE.BoxGeometry(0.9, 0.9, 0.5), engineMat, x, 1.7, -2.7);
  for (const [x, z] of [[-1.3, 1.7], [1.3, 1.7], [-1.3, -1.7], [1.3, -1.7]]) {
    add(new THREE.BoxGeometry(0.3, 1, 0.3), darkMat, x, 0.5, z);
  }
  return group;
}

/** Stellt das Modell auf den Standplatz (planet-lokal). */
export function placeShipMesh(mesh: THREE.Object3D, ship: Ship, groundRadius: number): void {
  mesh.position.copy(ship.dir).multiplyScalar(groundRadius);
  const x = new THREE.Vector3().crossVectors(ship.dir, ship.heading);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, ship.dir, ship.heading));
}
