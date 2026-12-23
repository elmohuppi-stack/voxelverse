/**
 * Harte Bandgrenzen für Voxel-Materialien: Fragmente außerhalb [inner, outer] werden
 * verworfen. Abstand ist die Sehne vom Bodenpunkt des Spielers (Render-Raum), also
 * dieselbe Metrik für alle Bänder. Die Grenzen werden pro Material gesetzt; der
 * Mittelpunkt ist ein geteiltes Objekt, das pro Frame aktualisiert wird.
 */
import * as THREE from 'three';

export interface BandHoleCenter {
  value: THREE.Vector3;
}

export interface BandHoleRange {
  inner: { value: number };
  outer: { value: number };
}

export function createBandHoleCenter(): BandHoleCenter {
  return { value: new THREE.Vector3() };
}

/** Fügt einem Material die Bandgrenzen hinzu. Ketten, wie zone/fade es ebenfalls tun. */
export function applyBandHole(
  material: THREE.Material,
  center: BandHoleCenter,
  range: BandHoleRange,
): void {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.uniforms.uHoleCenter = center;
    shader.uniforms.uHoleInner = range.inner;
    shader.uniforms.uHoleOuter = range.outer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHoleW;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHoleW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vHoleW;\nuniform vec3 uHoleCenter;\nuniform float uHoleInner;\nuniform float uHoleOuter;',
      )
      .replace(
        'void main() {',
        'void main() {\n\tfloat holeD = distance(vHoleW, uHoleCenter);\n\tif (holeD < uHoleInner || holeD > uHoleOuter) discard;',
      );
  };
}
