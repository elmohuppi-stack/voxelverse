import * as THREE from 'three';
import { FACES, faceUVToDir, type FaceId } from '../core/coordinates';
import type { Terrain } from './terrain';
import { DITHER_GLSL, type FadeUniforms } from './voxelFade';
import { applyZoneOverlay, type ZoneUniforms } from './zoneOverlay';

const COLOR_LOW = new THREE.Color(0x4a7c3a);
const COLOR_MID = new THREE.Color(0x6b6f5e);
const COLOR_HIGH = new THREE.Color(0x8a8d90);
const COLOR_SNOW = new THREE.Color(0xe8ecef);

// Deterministisches Fleckenmuster, damit Bewegung auf sonst einfarbigem Boden sichtbar wird.
function groundJitter(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return 0.9 + 0.2 * (s - Math.floor(s));
}

/**
 * Analytische Normale aus dem Terrain-Gradienten (nur von dir abhängig).
 * computeVertexNormals wäre pro Face einseitig → sichtbare Lighting-Naht an
 * den 12 Cube-Sphere-Kanten.
 */
function terrainNormal(
  dir: { x: number; y: number; z: number },
  terrain: Terrain,
  radius: number,
  out: THREE.Vector3,
): void {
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

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_C = new THREE.Vector3();
const TMP_D = new THREE.Vector3();
const TMP_E = new THREE.Vector3();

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
}

/**
 * S1: Heightfield-Kugel aus 6 Cube-Sphere-Faces, verschoben durch dieselbe
 * Terrain-Funktion, die später die Voxel-Chunks speist (E3). Keine Voxel.
 * Im Voxel-Nahbereich wird die Kugel per Fragment-Discard maskiert (S3-Nachzug),
 * sonst scheinen Minen-Löcher auf das glatte Heightfield durch.
 */
export function buildPlanet(
  terrain: Terrain,
  planetRadius: number,
  segments: number,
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
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMaskCenter = maskUniforms.uMaskCenter;
    shader.uniforms.uMaskRadius = maskUniforms.uMaskRadius;
    shader.uniforms.uMaskCenterLocal = maskUniforms.uMaskCenterLocal;
    shader.uniforms.uRadius = maskUniforms.uRadius;
    shader.uniforms.uBlendRing = maskUniforms.uBlendRing;
    shader.uniforms.uVoxelFade = fade.uVoxelFade;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uMaskCenterLocal;\nuniform float uRadius;\nuniform float uBlendRing;\nuniform float uMaskRadius;',
      )
      .replace(
        '#include <begin_vertex>',
        // Stitching: außerhalb der Maske Radialhöhe von Block-Oberkante−ε (bündig
        // mit Voxel-Top am Mask-Rand) über einen Ring auf die glatte Höhe blenden →
        // die 1-m-Treppenstufe am Patch-Rand wird zur flachen Rampe (kein Karomuster).
        '#include <begin_vertex>\n' +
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
        'void main() {\n\tif (distance(vWorldPos, uMaskCenter) < uMaskRadius && fadeDither() < uVoxelFade) discard;',
      );
  };
  if (zone) applyZoneOverlay(material, zone);
  const color = new THREE.Color();

  for (const faceId of Object.keys(FACES).map(Number) as FaceId[]) {
    const n = segments + 1;
    const positions = new Float32Array(n * n * 3);
    const colors = new Float32Array(n * n * 3);
    const normals = new Float32Array(n * n * 3);
    const indices: number[] = [];
    const nrm = new THREE.Vector3();

    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const u = (i / segments) * 2 - 1;
        const v = (j / segments) * 2 - 1;
        const dir = faceUVToDir(faceId, u, v);
        const h = terrain.heightAt(dir);
        const r = planetRadius + h;
        const idx = j * n + i;
        positions[idx * 3] = dir.x * r;
        positions[idx * 3 + 1] = dir.y * r;
        positions[idx * 3 + 2] = dir.z * r;
        heightColor(h, color);
        color.multiplyScalar(groundJitter(dir.x * 40, dir.y * 40, dir.z * 40));
        colors[idx * 3] = color.r;
        colors[idx * 3 + 1] = color.g;
        colors[idx * 3 + 2] = color.b;
        terrainNormal(dir, terrain, planetRadius, nrm);
        normals[idx * 3] = nrm.x;
        normals[idx * 3 + 1] = nrm.y;
        normals[idx * 3 + 2] = nrm.z;
      }
    }

    for (let j = 0; j < segments; j++) {
      for (let i = 0; i < segments; i++) {
        const a = j * n + i;
        const b = a + 1;
        const c = a + n;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    group.add(new THREE.Mesh(geometry, material));
  }

  return {
    group,
    updateMask(center, radius, centerLocal, blendRing) {
      maskUniforms.uMaskCenter.value.set(center.x, center.y, center.z);
      maskUniforms.uMaskRadius.value = radius;
      if (blendRing !== undefined) maskUniforms.uBlendRing.value = blendRing;
      if (centerLocal) maskUniforms.uMaskCenterLocal.value.set(centerLocal.x, centerLocal.y, centerLocal.z);
    },
  };
}
