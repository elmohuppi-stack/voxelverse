import * as THREE from 'three';
import { offsetDir } from '../game/landing';

const SEGMENTS = 48;
const INNER_M = 4.6;
const OUTER_M = 5.3;

const OK = 0x7dff9a;
const NO = 0xff5a4a;

/** Kreis auf dem Gelände unter dem schwebenden Schiff: grün = hier kann man landen, rot = zu uneben. */
export function createLandingRing(groundAt: (dir: THREE.Vector3) => number, radius: number) {
  const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const index: number[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(
    geo,
    // depthTest aus: an Stufen und Hängen soll der Kreis nicht im Block verschwinden.
    new THREE.MeshBasicMaterial({ color: OK, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false }),
  );
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    show(dir: THREE.Vector3, heading: THREE.Vector3, ok: boolean): void {
      mesh.material.color.setHex(ok ? OK : NO);
      for (let i = 0; i <= SEGMENTS; i++) {
        const a = (i / SEGMENTS) * Math.PI * 2;
        [INNER_M, OUTER_M].forEach((r, j) => {
          const d = offsetDir(dir, heading, Math.cos(a) * r, Math.sin(a) * r, radius);
          d.multiplyScalar(groundAt(d) + 0.15).toArray(positions, (i * 2 + j) * 3);
        });
      }
      geo.attributes.position.needsUpdate = true;
      mesh.visible = true;
    },
    hide(): void {
      mesh.visible = false;
    },
  };
}
