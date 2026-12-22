import * as THREE from 'three';

/**
 * Voxel-Blöcke nur in Bodennähe zeigen. Aus der Höhe sind 1-m-Blöcke kleiner als ein
 * Pixel: die Terrassenkanten flimmern (Moiré), die Atlas-Mipmaps mischen die Kacheln zu
 * Grau und der Voxel-Ausschnitt steht als Fleck auf dem Planeten. Darüber zeigt deshalb
 * allein das Heightfield den Planeten.
 */
export const VOXEL_FULL_ALT_M = 40;
export const VOXEL_HIDDEN_ALT_M = 110;

/** 1 = nur Voxel (Boden), 0 = nur Heightfield (Höhe), dazwischen weicher Übergang. */
export function voxelFade(altitudeM: number): number {
  const t = Math.min(1, Math.max(0, (altitudeM - VOXEL_FULL_ALT_M) / (VOXEL_HIDDEN_ALT_M - VOXEL_FULL_ALT_M)));
  return 1 - t * t * (3 - 2 * t);
}

export interface FadeUniforms {
  uVoxelFade: { value: number };
}

/**
 * GLSL: festes Raster pro Bildschirmpixel (interleaved gradient noise, [0,1)). Voxel und
 * Heightfield nutzen denselben Wert, so gehört jeder Pixel genau einer Darstellung –
 * ohne Transparenz-Sortierung und ohne zeitliches Flackern.
 */
export const DITHER_GLSL =
  'float fadeDither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }';

/** Hängt das Ausblenden an das Voxel-Material (kettet vorhandene Shader-Patches). */
export function applyVoxelFade(material: THREE.MeshStandardMaterial, u: FadeUniforms): void {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.uniforms.uVoxelFade = u.uVoxelFade;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uVoxelFade;\n${DITHER_GLSL}`)
      .replace('void main() {', 'void main() {\n\tif (fadeDither() >= uVoxelFade) discard;');
  };
}
