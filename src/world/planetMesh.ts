import * as THREE from 'three';
import { faceUVToDir, type Vec3 } from '../core/coordinates';
import type { Terrain } from './terrain';
import { DITHER_GLSL, type FadeUniforms } from './voxelFade';
import { applyZoneOverlay, type ZoneUniforms } from './zoneOverlay';
import {
  cellSizeM,
  patchId,
  MORPH_END,
  MORPH_START,
  patchEdgeM,
  patchUV,
  PATCH_CELLS,
  rootPatches,
  selectPatches,
  type PatchKey,
} from './lodSelection';

const COLOR_LOW = new THREE.Color(0x4a7c3a);
const COLOR_MID = new THREE.Color(0x6b6f5e);
const COLOR_HIGH = new THREE.Color(0x8a8d90);
const COLOR_SNOW = new THREE.Color(0xe8ecef);

/** Frame-Budget für den Aufbau neuer Patches (ms). Mindestens ein Patch pro Frame. */
const LOD_BUILD_BUDGET_MS = 6;
/** Obergrenze gecachter Patch-Meshes; ältere, nicht sichtbare werden verworfen. */
const LOD_CACHE_MAX = 700;

// Deterministisches Fleckenmuster, damit Bewegung auf sonst einfarbigem Boden sichtbar wird.
function groundJitter(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return 0.9 + 0.2 * (s - Math.floor(s));
}

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_C = new THREE.Vector3();
const TMP_D = new THREE.Vector3();
const TMP_E = new THREE.Vector3();

/**
 * Analytische Normale aus dem Terrain-Gradienten (nur von dir abhängig).
 * Wird nur am Patch-Rand gebraucht; im Inneren genügt die Gitter-Normale.
 * computeVertexNormals wäre pro Patch einseitig → sichtbare Lighting-Naht an Patch-
 * und Face-Grenzen.
 */
function terrainNormal(dir: Vec3, terrain: Terrain, radius: number, out: THREE.Vector3): void {
  const d = TMP_E.set(dir.x, dir.y, dir.z);
  const ref = Math.abs(d.y) < 0.99 ? UP : RIGHT;
  const t1 = TMP_A.crossVectors(d, ref).normalize();
  const t2 = TMP_B.crossVectors(d, t1).normalize();
  const eps = 1e-3;
  const h = terrain.heightAt(d);
  const dh1 =
    (terrain.heightAt(TMP_C.copy(d).addScaledVector(t1, eps).normalize()) -
      terrain.heightAt(TMP_D.copy(d).addScaledVector(t1, -eps).normalize())) /
    (2 * eps);
  const dh2 =
    (terrain.heightAt(TMP_C.copy(d).addScaledVector(t2, eps).normalize()) -
      terrain.heightAt(TMP_D.copy(d).addScaledVector(t2, -eps).normalize())) /
    (2 * eps);
  out.copy(d).multiplyScalar(radius + h).addScaledVector(t1, -dh1).addScaledVector(t2, -dh2).normalize();
}

function heightColor(h: number, out: THREE.Color): void {
  if (h < 8) out.copy(COLOR_LOW).lerp(COLOR_MID, Math.max(0, h / 8) * 0.4);
  else if (h < 30) out.copy(COLOR_LOW).lerp(COLOR_MID, 0.4 + ((h - 8) / 22) * 0.6);
  else if (h < 45) out.copy(COLOR_MID).lerp(COLOR_HIGH, (h - 30) / 15);
  else out.copy(COLOR_HIGH).lerp(COLOR_SNOW, Math.min(1, (h - 45) / 10));
}

export interface PlanetHandle {
  group: THREE.Group;
  /**
   * Blendet das grobe Heightfield im Nahbereich aus, damit Voxel-Edits (Minen-Löcher)
   * nicht die glatte Kugel freilegen. Beide Radien sind Sehnenlängen (3D-Abstand zum
   * Bodenpunkt) – Umrechnung aus der Planar-Abdeckung via `core/maskMetric.ts`.
   */
  updateMask(
    center: { x: number; y: number; z: number },
    radius: number,
    centerLocal?: { x: number; y: number; z: number },
    blendRing?: number,
  ): void;
  /**
   * LOD-Auswahl für die Kameraposition (planet-lokal). Baut fehlende Patches im
   * Frame-Budget auf und wechselt erst, wenn die gewünschte Zerlegung vollständig ist.
   */
  updateLod(camLocal: Vec3): void;
  /** Anzahl sichtbarer Patches (Debug-HUD). */
  readonly visiblePatches: number;
}

/**
 * Baut ein Patch-Mesh: (C+1)² Gitterpunkte über dem Face-UV-Rechteck, plus Skirts
 * (nach unten gezogene Randstreifen). Die Skirts überdecken T-Junctions zwischen
 * Patches unterschiedlicher Tiefe und an Face-Kanten (Spec §3).
 */
export function buildPatchGeometry(k: PatchKey, terrain: Terrain, radius: number): THREE.BufferGeometry {
  const C = PATCH_CELLS;
  const n = C + 1;
  const { u0, v0, w } = patchUV(k);
  const cell = cellSizeM(k.depth, radius);
  const drop = 4 + 4 * cell;

  const positions = new Float32Array(n * n * 3);
  const colors = new Float32Array(n * n * 3);
  const normals = new Float32Array(n * n * 3);
  const dirs = new Float32Array(n * n * 3);
  const color = new THREE.Color();
  const nrm = new THREE.Vector3();

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const dir = faceUVToDir(k.face, u0 + w * (i / C), v0 + w * (j / C));
      const h = terrain.heightAt(dir);
      const r = radius + h;
      const idx = j * n + i;
      positions[idx * 3] = dir.x * r;
      positions[idx * 3 + 1] = dir.y * r;
      positions[idx * 3 + 2] = dir.z * r;
      dirs[idx * 3] = dir.x;
      dirs[idx * 3 + 1] = dir.y;
      dirs[idx * 3 + 2] = dir.z;
      heightColor(h, color);
      color.multiplyScalar(groundJitter(dir.x * 40, dir.y * 40, dir.z * 40));
      colors[idx * 3] = color.r;
      colors[idx * 3 + 1] = color.g;
      colors[idx * 3 + 2] = color.b;
    }
  }

  // Normalen: im Inneren aus den Gitter-Nachbarn (kein Aufruf des Terrains), am Rand
  // über den Terrain-Gradienten – so ist die Normale über Patch-Grenzen hinweg stetig.
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const idx = j * n + i;
      if (i > 0 && i < C && j > 0 && j < C) {
        const pe = (idx + 1) * 3;
        const pw = (idx - 1) * 3;
        const pn = (idx + n) * 3;
        const ps = (idx - n) * 3;
        const tu = TMP_A.set(positions[pe] - positions[pw], positions[pe + 1] - positions[pw + 1], positions[pe + 2] - positions[pw + 2]);
        const tv = TMP_B.set(positions[pn] - positions[ps], positions[pn + 1] - positions[ps + 1], positions[pn + 2] - positions[ps + 2]);
        nrm.crossVectors(tu, tv).normalize();
        if (nrm.x * dirs[idx * 3] + nrm.y * dirs[idx * 3 + 1] + nrm.z * dirs[idx * 3 + 2] < 0) nrm.negate();
      } else {
        terrainNormal({ x: dirs[idx * 3], y: dirs[idx * 3 + 1], z: dirs[idx * 3 + 2] }, terrain, radius, nrm);
      }
      normals[idx * 3] = nrm.x;
      normals[idx * 3 + 1] = nrm.y;
      normals[idx * 3 + 2] = nrm.z;
    }
  }

  // Grobes Gitter der Elternstufe (CDLOD-Morph): gerade Gitterpunkte bleiben, ungerade
  // liegen auf der Kante bzw. Diagonale des Elterndreiecks, also auf dem Mittel zweier
  // gerader Nachbarn. Normale und Farbe ebenso, sonst springt die Beleuchtung.
  const coarse = new Float32Array(n * n * 3);
  const coarseNrm = new Float32Array(n * n * 3);
  const coarseCol = new Float32Array(n * n * 3);
  const pairs = [[positions, coarse], [normals, coarseNrm], [colors, coarseCol]];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const idx = j * n + i;
      const oddI = i % 2;
      const oddJ = j % 2;
      // Ungerade/ungerade: die Elterndiagonale läuft von (i+1, j−1) nach (i−1, j+1).
      const step = oddI && oddJ ? n - 1 : oddI ? 1 : oddJ ? n : 0;
      for (const [fine, out] of pairs) {
        for (let c = 0; c < 3; c++) {
          out[idx * 3 + c] = (fine[(idx - step) * 3 + c] + fine[(idx + step) * 3 + c]) / 2;
        }
      }
    }
  }

  const indices: number[] = [];
  for (let j = 0; j < C; j++) {
    for (let i = 0; i < C; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Skirts: je Randkante ein Streifen, der radial nach innen gezogen wird.
  const edges: number[][] = [];
  const bottom: number[] = [];
  const top: number[] = [];
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < n; i++) {
    bottom.push(i);
    top.push(C * n + i);
  }
  for (let j = 0; j < n; j++) {
    left.push(j * n);
    right.push(j * n + C);
  }
  edges.push(bottom, top, left, right);

  const allPos: number[] = Array.from(positions);
  const allNrm: number[] = Array.from(normals);
  const allCol: number[] = Array.from(colors);
  const allCoarse: number[] = Array.from(coarse);
  const allCoarseNrm: number[] = Array.from(coarseNrm);
  const allCoarseCol: number[] = Array.from(coarseCol);
  for (const edge of edges) {
    const map = new Map<number, number>();
    for (const g of edge) {
      const newIdx = allPos.length / 3;
      map.set(g, newIdx);
      const dx = dirs[g * 3];
      const dy = dirs[g * 3 + 1];
      const dz = dirs[g * 3 + 2];
      const r = radius + terrain.heightAt({ x: dx, y: dy, z: dz }) - drop;
      allPos.push(dx * r, dy * r, dz * r);
      allNrm.push(normals[g * 3], normals[g * 3 + 1], normals[g * 3 + 2]);
      allCol.push(colors[g * 3], colors[g * 3 + 1], colors[g * 3 + 2]);
      for (let c = 0; c < 3; c++) {
        allCoarseNrm.push(coarseNrm[g * 3 + c]);
        allCoarseCol.push(coarseCol[g * 3 + c]);
      }
      // Skirt-Vertex folgt dem Morph seines Gitterpunkts mit gleichem Versatz.
      for (let c = 0; c < 3; c++) {
        allCoarse.push(coarse[g * 3 + c] + (allPos[newIdx * 3 + c] - positions[g * 3 + c]));
      }
    }
    for (let e = 0; e < edge.length - 1; e++) {
      const a = edge[e];
      const b = edge[e + 1];
      const a2 = map.get(a)!;
      const b2 = map.get(b)!;
      indices.push(a, b, b2, a, b2, a2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(allPos), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(allCol), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(allNrm), 3));
  geometry.setAttribute('coarsePos', new THREE.BufferAttribute(new Float32Array(allCoarse), 3));
  geometry.setAttribute('coarseNormal', new THREE.BufferAttribute(new Float32Array(allCoarseNrm), 3));
  geometry.setAttribute('coarseColor', new THREE.BufferAttribute(new Float32Array(allCoarseCol), 3));
  // Kantenlänge für das Morph-Fenster im Shader; Wurzeln so groß, dass sie nie morphen.
  const edgeM = k.depth === 0 ? 1e9 : patchEdgeM(k.depth, radius);
  geometry.setAttribute('patchEdge', new THREE.BufferAttribute(new Float32Array(allPos.length / 3).fill(edgeM), 1));
  geometry.setIndex(indices);
  return geometry;
}


/**
 * Heightfield-Planet als Quadtree-LOD (Spec §3). Patches werden aus derselben
 * Terrain-Funktion wie die Voxel gesampelt (E3/E4); der Voxel-Nahbereich wird per
 * Shader-Maske ausgeblendet (S3-Nachzug).
 */
export function buildPlanet(
  terrain: Terrain,
  planetRadius: number,
  zone?: ZoneUniforms,
  /** Anteil der Voxel im Nahbereich (voxelFade); ohne Angabe maskiert die Kugel voll. */
  fade: FadeUniforms = { uVoxelFade: { value: 1 } },
): PlanetHandle {
  const group = new THREE.Group();
  const maskUniforms = {
    uMaskCenter: { value: new THREE.Vector3() },
    uMaskRadius: { value: 0 },
    // Stitching: planet-lokales Mask-Zentrum + Radius + Blend-Ring für die
    // Vertex-Displacement von Block-Oberkante (bündig mit Voxel-Top) auf glatt.
    uMaskCenterLocal: { value: new THREE.Vector3() },
    uRadius: { value: planetRadius },
    uBlendRing: { value: 24 },
    uCamLocal: { value: new THREE.Vector3() },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    // Skirts und Patch-Rückseiten: Winkel-Reihenfolge nicht erzwingen.
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMaskCenter = maskUniforms.uMaskCenter;
    shader.uniforms.uMaskRadius = maskUniforms.uMaskRadius;
    shader.uniforms.uMaskCenterLocal = maskUniforms.uMaskCenterLocal;
    shader.uniforms.uRadius = maskUniforms.uRadius;
    shader.uniforms.uBlendRing = maskUniforms.uBlendRing;
    shader.uniforms.uCamLocal = maskUniforms.uCamLocal;
    shader.uniforms.uVoxelFade = fade.uVoxelFade;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uMaskCenterLocal;\nuniform float uRadius;\nuniform float uBlendRing;\nuniform float uMaskRadius;\nuniform vec3 uCamLocal;\nattribute vec3 coarsePos;\nattribute vec3 coarseNormal;\nattribute vec3 coarseColor;\nattribute float patchEdge;',
      )
      // Geomorph pro Vertex (siehe lodSelection.vertexMorph): Nachbar-Patches rechnen
      // am gemeinsamen Rand denselben Wert, die Ränder passen also exakt.
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\n' +
          `float morphK = smoothstep(${MORPH_START.toFixed(2)}, ${MORPH_END.toFixed(2)}, distance(uCamLocal, normalize(position) * uRadius) / patchEdge);\n` +
          'vColor.rgb = mix(color, coarseColor, morphK);',
      )
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n' +
          'objectNormal = mix(normal, coarseNormal, smoothstep(' +
          `${MORPH_START.toFixed(2)}, ${MORPH_END.toFixed(2)}, distance(uCamLocal, normalize(position) * uRadius) / patchEdge));`,
      )
      .replace(
        '#include <begin_vertex>',
        // Stitching: außerhalb der Maske Radialhöhe von Block-Oberkante−ε (bündig
        // mit Voxel-Top am Mask-Rand) über einen Ring auf die glatte Höhe blenden →
        // die 1-m-Treppenstufe am Patch-Rand wird zur flachen Rampe (kein Karomuster).
        // Geomorph: vor dem Stitching auf das grobe Gitter der Elternstufe blenden.
        '#include <begin_vertex>\n' +
          'transformed = mix(transformed, coarsePos, morphK);\n' +
          'float zh = length(transformed) - uRadius;\n' +
          'float zd = distance(transformed, uMaskCenterLocal);\n' +
          'float zblend = smoothstep(uMaskRadius, uMaskRadius + uBlendRing, zd);\n' +
          'float ztop = floor(zh + 0.5) + 1.0 - 0.02;\n' +
          'transformed = normalize(transformed) * (uRadius + mix(ztop, zh, zblend));\n' +
          'vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uMaskCenter;\nuniform float uMaskRadius;\nuniform float uVoxelFade;\n' + DITHER_GLSL,
      )
      .replace(
        'void main() {',
        'void main() {\n\tfloat maskD = distance(vWorldPos, uMaskCenter);\n\tif (maskD < uMaskRadius && fadeDither() < uVoxelFade) discard;',
      );
  };
  if (zone) applyZoneOverlay(material, zone);

  // Patch-Cache: Meshes bleiben nach dem Verlassen der Auswahl erhalten, bis das
  // Budget sie verwirft. `visible` ist immer eine gültige Zerlegung der Kugel.
  const cache = new Map<string, { key: PatchKey; mesh: THREE.Mesh; used: number }>();
  let visible = new Set<string>();
  let frame = 0;

  const addPatch = (k: PatchKey): void => {
    const mesh = new THREE.Mesh(buildPatchGeometry(k, terrain, planetRadius), material);
    mesh.visible = false;
    group.add(mesh);
    cache.set(patchId(k), { key: k, mesh, used: frame });
  };

  for (const k of rootPatches()) {
    addPatch(k);
    visible.add(patchId(k));
    cache.get(patchId(k))!.mesh.visible = true;
  }

  const evict = (keep: Set<string>): void => {
    if (cache.size <= LOD_CACHE_MAX) return;
    const candidates = [...cache.entries()]
      .filter(([id]) => !keep.has(id) && !visible.has(id))
      .sort((a, b) => a[1].used - b[1].used);
    for (const [id, entry] of candidates) {
      if (cache.size <= LOD_CACHE_MAX) break;
      group.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      cache.delete(id);
    }
  };

  return {
    group,
    updateMask(center, radius, centerLocal, blendRing) {
      maskUniforms.uMaskCenter.value.set(center.x, center.y, center.z);
      maskUniforms.uMaskRadius.value = radius;
      if (blendRing !== undefined) maskUniforms.uBlendRing.value = blendRing;
      if (centerLocal) maskUniforms.uMaskCenterLocal.value.set(centerLocal.x, centerLocal.y, centerLocal.z);
    },
    updateLod(camLocal) {
      frame++;
      maskUniforms.uCamLocal.value.set(camLocal.x, camLocal.y, camLocal.z);
      const desired = selectPatches(camLocal, planetRadius);
      const deadline = performance.now() + LOD_BUILD_BUDGET_MS;
      let built = 0;
      let complete = true;
      for (const k of desired) {
        const id = patchId(k);
        const entry = cache.get(id);
        if (entry) {
          entry.used = frame;
          continue;
        }
        if (built > 0 && performance.now() >= deadline) {
          complete = false;
          continue;
        }
        addPatch(k);
        built++;
      }
      if (!complete) return;

      // Alle gewünschten Patches stehen bereit → atomar umschalten.
      const next = new Set(desired.map(patchId));
      for (const id of visible) {
        if (!next.has(id)) {
          const e = cache.get(id);
          if (e) e.mesh.visible = false;
        }
      }
      for (const id of next) {
        const e = cache.get(id)!;
        e.mesh.visible = true;
      }
      visible = next;
      evict(next);
    },
    get visiblePatches() {
      return visible.size;
    },
  };
}
