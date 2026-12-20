import * as THREE from 'three';
import { FACES, faceUVToDir, type FaceId } from '../core/coordinates';
import type { Terrain } from './terrain';

const COLOR_LOW = new THREE.Color(0x4a7c3a);
const COLOR_MID = new THREE.Color(0x6b6f5e);
const COLOR_HIGH = new THREE.Color(0x8a8d90);
const COLOR_SNOW = new THREE.Color(0xe8ecef);

// Deterministisches Fleckenmuster, damit Bewegung auf sonst einfarbigem Boden sichtbar wird.
function groundJitter(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return 0.9 + 0.2 * (s - Math.floor(s));
}

function heightColor(h: number, out: THREE.Color): void {
  if (h < 8) out.copy(COLOR_LOW).lerp(COLOR_MID, Math.max(0, h / 8) * 0.4);
  else if (h < 30) out.copy(COLOR_LOW).lerp(COLOR_MID, 0.4 + ((h - 8) / 22) * 0.6);
  else if (h < 45) out.copy(COLOR_MID).lerp(COLOR_HIGH, (h - 30) / 15);
  else out.copy(COLOR_HIGH).lerp(COLOR_SNOW, Math.min(1, (h - 45) / 10));
}

export interface PlanetHandle {
  group: THREE.Group;
  /** Blendet das grobe Heightfield im Nahbereich aus, damit Voxel-Edits (Minen-Löcher) nicht die glatte Kugel freilegen. */
  updateMask(center: { x: number; y: number; z: number }, radius: number): void;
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
): PlanetHandle {
  const group = new THREE.Group();
  const maskUniforms = {
    uMaskCenter: { value: new THREE.Vector3() },
    uMaskRadius: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMaskCenter = maskUniforms.uMaskCenter;
    shader.uniforms.uMaskRadius = maskUniforms.uMaskRadius;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uMaskCenter;\nuniform float uMaskRadius;',
      )
      .replace(
        'void main() {',
        'void main() {\n\tif (distance(vWorldPos, uMaskCenter) < uMaskRadius) discard;',
      );
  };
  const color = new THREE.Color();

  for (const faceId of Object.keys(FACES).map(Number) as FaceId[]) {
    const n = segments + 1;
    const positions = new Float32Array(n * n * 3);
    const colors = new Float32Array(n * n * 3);
    const indices: number[] = [];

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
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }

  return {
    group,
    updateMask(center, radius) {
      maskUniforms.uMaskCenter.value.set(center.x, center.y, center.z);
      maskUniforms.uMaskRadius.value = radius;
    },
  };
}
