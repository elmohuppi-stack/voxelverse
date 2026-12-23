import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPatchGeometry, buildPlanet } from './planetMesh';
import { createTerrain } from './terrain';
import {
  PATCH_CELLS,
  SPLIT_FACTOR,
  patchCenterDir,
  patchEdgeM,
  patchUV,
  rootPatches,
  selectPatches,
  vertexMorph,
} from './lodSelection';
import { faceUVToDir } from '../core/coordinates';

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
    // Ungerade/ungerade: Mitte der Elterndiagonale.
    const diag = at(pos, 4, 2).add(at(pos, 2, 4)).multiplyScalar(0.5);
    expect(at(coarse, 3, 3).distanceTo(diag)).toBeLessThan(1e-3);
    expect(geo.getAttribute('patchEdge').count).toBe(pos.count);
  });
});

describe('Geomorph-Nähte', () => {
  it('am Stufenübergang ist die feine Seite ganz gemorpht und die grobe gar nicht', () => {
    const cams = [
      [0, 1, 0, 2],
      [0.3, 1, 0.2, 40],
      [1, 1, 1, 150],
      [1, 0.02, 0.4, 600],
      [0.5, -0.8, 1, 2500],
    ];
    let checked = 0;
    for (const [x, y, z, alt] of cams) {
      const len = Math.hypot(x, y, z);
      const cam = { x: (x / len) * (R + alt), y: (y / len) * (R + alt), z: (z / len) * (R + alt) };
      const leaves = selectPatches(cam, R);
      // Randpunkte je Patch als Einheitsrichtungen.
      const rims = leaves.map((k) => {
        const { u0, v0, w } = patchUV(k);
        const out: { key: string; morph: number }[] = [];
        for (let t = 0; t <= PATCH_CELLS; t++) {
          const f = t / PATCH_CELLS;
          for (const [u, v] of [[f, 0], [f, 1], [0, f], [1, f]]) {
            const d = faceUVToDir(k.face, u0 + w * u, v0 + w * v);
            const dist = Math.hypot(cam.x - d.x * R, cam.y - d.y * R, cam.z - d.z * R);
            const key = `${Math.round(d.x * 1e7)},${Math.round(d.y * 1e7)},${Math.round(d.z * 1e7)}`;
            out.push({ key, morph: vertexMorph(dist, k.depth, R) });
          }
        }
        return out;
      });
      const byKey = new Map<string, { depth: number; morph: number; patch: number }[]>();
      rims.forEach((rim, patch) => {
        for (const p of rim) {
          const list = byKey.get(p.key) ?? [];
          list.push({ depth: leaves[patch].depth, morph: p.morph, patch });
          byKey.set(p.key, list);
        }
      });
      for (const list of byKey.values()) {
        const min = Math.min(...list.map((p) => p.depth));
        const max = Math.max(...list.map((p) => p.depth));
        if (min === max) continue;
        expect(max - min).toBe(1);
        for (const p of list) {
          expect(p.morph).toBeCloseTo(p.depth === max ? 1 : 0, 6);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('beim Teilen starten die Kinder auf dem Gitter der Elternstufe', () => {
    // Elternmitte genau an der Teilungsdistanz: alle Kind-Vertices voll gemorpht,
    // alle Eltern-Vertices ungemorpht.
    for (const depth of [1, 3, 5]) {
      const k = { face: 4 as const, depth, i: 0, j: 1 };
      const c = patchCenterDir(k);
      const alt = SPLIT_FACTOR * patchEdgeM(depth, R);
      const cam = { x: c.x * (R + alt), y: c.y * (R + alt), z: c.z * (R + alt) };
      const { u0, v0, w } = patchUV(k);
      for (let a = 0; a <= 8; a++) {
        for (let b = 0; b <= 8; b++) {
          const d = faceUVToDir(k.face, u0 + (w * a) / 8, v0 + (w * b) / 8);
          const dist = Math.hypot(cam.x - d.x * R, cam.y - d.y * R, cam.z - d.z * R);
          expect(vertexMorph(dist, depth, R)).toBe(0);
          expect(vertexMorph(dist, depth + 1, R)).toBe(1);
        }
      }
    }
  });
});
