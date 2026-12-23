import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPatchGeometry, buildPlanet } from './planetMesh';
import { createTerrain } from './terrain';
import { PATCH_CELLS, rootPatches, selectPatches } from './lodSelection';

const R = 1000;

describe('buildPatchGeometry', () => {
  it('erzeugt gitter- und skirt-Vertices und Normalen nach außen', () => {
    const terrain = createTerrain(1337, true);
    const geo = buildPatchGeometry(rootPatches()[0], terrain, R);
    const n = PATCH_CELLS + 1;
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    // Gitter n² + vier Skirt-Streifen à n Vertices.
    expect(pos.count).toBe(n * n + 4 * n);
    for (let v = 0; v < n * n; v++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, v);
      const q = new THREE.Vector3().fromBufferAttribute(nrm, v);
      expect(q.length()).toBeCloseTo(1, 4);
      // Flacher Testplanet: Normale zeigt radial nach außen.
      expect(q.dot(p.clone().normalize())).toBeGreaterThan(0.999);
      expect(p.length()).toBeCloseTo(R, 2);
    }
  });

  it('zieht die Skirts radial nach innen', () => {
    const terrain = createTerrain(1337, true);
    const geo = buildPatchGeometry(rootPatches()[0], terrain, R);
    const n = PATCH_CELLS + 1;
    const pos = geo.getAttribute('position');
    for (let v = n * n; v < pos.count; v++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, v);
      expect(p.length()).toBeLessThan(R - 1);
    }
  });
});

describe('buildPlanet updateLod', () => {
  it('schaltet erst um, wenn alle gewünschten Patches gebaut sind', () => {
    const terrain = createTerrain(1337, true);
    const planet = buildPlanet(terrain, R);
    const cam = { x: 0, y: R + 2, z: 0 };
    const desired = selectPatches(cam, R).length;
    // Vor dem ersten Update: sechs Wurzel-Patches sichtbar.
    expect(planet.visiblePatches).toBe(6);
    for (let i = 0; i < 2000 && planet.visiblePatches !== desired; i++) planet.updateLod(cam);
    expect(planet.visiblePatches).toBe(desired);
    const shown = planet.group.children.filter((m) => m.visible).length;
    expect(shown).toBe(desired);
  });
});
