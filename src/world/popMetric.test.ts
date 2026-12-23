import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPatchGeometry } from './planetMesh';
import { createTerrain } from './terrain';
import { patchDistance, patchEdgeM, patchId, patchMorph, selectPatches, type PatchKey } from './lodSelection';
import type { Vec3 } from '../core/coordinates';

const R = 1000;

/** Größter Höhenversatz zwischen Gitter- und Elternlage eines Patches (m). */
function maxDeviation(k: PatchKey, terrain: ReturnType<typeof createTerrain>): number {
  const geo = buildPatchGeometry(k, terrain, R);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const co = geo.getAttribute('coarsePos') as THREE.BufferAttribute;
  let m = 0;
  for (let v = 0; v < pos.count; v++) {
    const d = Math.hypot(pos.getX(v) - co.getX(v), pos.getY(v) - co.getY(v), pos.getZ(v) - co.getZ(v));
    if (d > m) m = d;
  }
  return m;
}

describe('Pop-Metrik beim Absteigen', () => {
  it('misst den Restsprung an jedem Umschalten entlang eines Abstiegs', () => {
    const terrain = createTerrain(1337);
    const dir = { x: 0.2, y: 1, z: 0.1 };
    const len = Math.hypot(dir.x, dir.y, dir.z);
    const at = (h: number): Vec3 => ({ x: (dir.x / len) * (R + h), y: (dir.y / len) * (R + h), z: (dir.z / len) * (R + h) });
    let prev = new Set(selectPatches(at(2000), R).map(patchId));
    let worst = 0;
    const devCache = new Map<string, number>();
    for (let h = 1990; h >= 2; h -= 10) {
      const cam = at(h);
      const leaves = selectPatches(cam, R);
      const ids = new Set(leaves.map(patchId));
      for (const k of leaves) {
        const id = patchId(k);
        if (prev.has(id)) continue;
        // Neu sichtbarer Patch: Restsprung = (1 − Morph) · Gitterversatz.
        if (!devCache.has(id)) devCache.set(id, maxDeviation(k, terrain));
        const residual = (1 - patchMorph(k, cam, R)) * devCache.get(id)!;
        // Sichtbarkeit in Pixeln: 1080 px bei 75° vertikal → px = rad · 1080 / (2·tan(37,5°)).
        // Konservativ: nächster Punkt des Patches liegt höchstens eine Halbdiagonale näher am Mittelpunkt.
        const near = Math.max(1, patchDistance(k, cam, R) - patchEdgeM(k.depth, R) * 0.71);
        const px = (residual / near) * (1080 / (2 * Math.tan((37.5 * Math.PI) / 180)));
        if (px > worst) worst = px;
      }
      prev = ids;
    }
    console.log(`MAX_POP_PX ${worst.toFixed(3)}`);
    // Schwelle: unter einem Pixel bei 1080p – Stufenwechsel sind dann nicht sichtbar.
    expect(worst).toBeLessThan(1);
  });
});
