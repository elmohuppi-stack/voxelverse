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

describe('Geomorph-Gitter', () => {
  it('gerade Gitterpunkte bleiben, ungerade liegen auf dem Mittel ihrer Nachbarn', () => {
    const terrain = createTerrain(1337, true);
    const geo = buildPatchGeometry(rootPatches()[0], terrain, R);
    const n = PATCH_CELLS + 1;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const coarse = geo.getAttribute('coarsePos') as THREE.BufferAttribute;
    const at = (a: THREE.BufferAttribute, i: number, j: number) => new THREE.Vector3().fromBufferAttribute(a, j * n + i);
    // Gerade/gerade: identisch.
    expect(at(coarse, 2, 4).distanceTo(at(pos, 2, 4))).toBeLessThan(1e-3);
    // Ungerade i: Mittel der geraden Nachbarn (i-1, i+1) bei gleichem j.
    const mid = at(pos, 2, 4).add(at(pos, 4, 4)).multiplyScalar(0.5);
    expect(at(coarse, 3, 4).distanceTo(mid)).toBeLessThan(1e-3);
    // Ungerade/ungerade: Mittel der vier geraden Eckpunkte.
    const quad = at(pos, 2, 2).add(at(pos, 4, 2)).add(at(pos, 2, 4)).add(at(pos, 4, 4)).multiplyScalar(0.25);
    expect(at(coarse, 3, 3).distanceTo(quad)).toBeLessThan(1e-3);
    expect(geo.getAttribute('morphK').count).toBe(pos.count);
  });
});
