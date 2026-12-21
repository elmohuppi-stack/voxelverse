import * as THREE from 'three';
import { dirToFaceUV, type FaceId, type Vec3 } from '../core/coordinates';

/** Breite des Kanten-/Ecken-Bandes in Metern (Abstand zur Würfelkante). */
export const ZONE_BAND_M = 6;

export type ZoneKind = 'face' | 'edge' | 'corner';

export interface ZoneInfo {
  face: FaceId;
  kind: ZoneKind;
  /** Abstand zur nächsten Würfelkante in Metern (über die Face-UV projiziert). */
  edgeDist: number;
  /** Abstand zur nächsten Würfel-Ecke in Metern. */
  cornerDist: number;
}

/**
 * Zonen-Klassifikation aus der Radialrichtung – identische Formel wie das
 * Shader-Overlay (zoneColor), damit HUD-Diagnostik und Färbung übereinstimmen.
 * Kante = eine Face-UV nahe ±1; Ecke = beide nahe ±1.
 */
export function classifyZone(dir: Vec3, radius: number, band: number = ZONE_BAND_M): ZoneInfo {
  const { face, u, v } = dirToFaceUV(dir);
  const au = Math.abs(u);
  const av = Math.abs(v);
  const edgeDist = (1 - Math.max(au, av)) * radius;
  const cornerDist = (1 - Math.min(au, av)) * radius;
  const kind: ZoneKind = edgeDist < band ? (cornerDist < band ? 'corner' : 'edge') : 'face';
  return { face, kind, edgeDist, cornerDist };
}

export interface ZoneUniforms {
  uZoneMix: { value: number };
  uZoneRadius: { value: number };
  uZoneBand: { value: number };
  uZoneFaceMix: { value: number };
}

export function createZoneUniforms(radius: number, enabled: boolean): ZoneUniforms {
  return {
    uZoneMix: { value: enabled ? 1 : 0 },
    uZoneRadius: { value: radius },
    uZoneBand: { value: ZONE_BAND_M },
    uZoneFaceMix: { value: 0.16 },
  };
}

// Fragment-Funktion: planet-lokale Position → Radialrichtung → Face-UV → Zone.
// Kante rot, Ecke gelb (voll); Fläche nur dezenter Hue-Tint (uZoneFaceMix).
// Alpha kodiert die Mischstärke, damit Flächen subtil bleiben, Kanten/Ecken aber
// deckend markiert sind. position ist planet-lokal (worldRoot rebased nur die Gruppe).
// Per-Pixel statt pro Vertex: scharfe Bandkanten ohne Treppchen/Interpolations-
// Saum, der sonst fälschlich als Naht gelesen würde.
const ZONE_FUNC = /* glsl */ `
vec4 zoneColor(vec3 pos) {
  vec3 d = normalize(pos);
  vec3 a = abs(d);
  float m = max(a.x, max(a.y, a.z));
  vec2 uv;
  int face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.zy / m; face = d.x > 0.0 ? 0 : 1; }
  else if (a.y >= a.z) { uv = d.xz / m; face = d.y > 0.0 ? 2 : 3; }
  else { uv = d.xy / m; face = d.z > 0.0 ? 4 : 5; }
  vec2 auv = abs(uv);
  float edgeDist = (1.0 - max(auv.x, auv.y)) * uZoneRadius;
  float cornerDist = (1.0 - min(auv.x, auv.y)) * uZoneRadius;
  if (edgeDist < uZoneBand) {
    return cornerDist < uZoneBand ? vec4(1.0, 0.85, 0.1, 1.0) : vec4(1.0, 0.12, 0.1, 1.0);
  }
  vec3 fc =
    face == 0 ? vec3(0.95, 0.62, 0.62) :
    face == 1 ? vec3(0.62, 0.90, 0.90) :
    face == 2 ? vec3(0.62, 0.90, 0.62) :
    face == 3 ? vec3(0.90, 0.62, 0.90) :
    face == 4 ? vec3(0.62, 0.72, 0.95) :
                vec3(0.95, 0.90, 0.60);
  return vec4(fc, uZoneFaceMix);
}
`;

/**
 * Hängt das Zonen-Overlay an ein MeshStandardMaterial (Heightfield oder Voxel).
 * Kettenfähig: ein bereits gesetzter onBeforeCompile (z. B. die Mining-Maske)
 * bleibt erhalten. Toggle zur Laufzeit nur über uZoneMix – kein Remeshing nötig.
 */
export function applyZoneOverlay(material: THREE.MeshStandardMaterial, u: ZoneUniforms): void {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer);
    shader.uniforms.uZoneMix = u.uZoneMix;
    shader.uniforms.uZoneRadius = u.uZoneRadius;
    shader.uniforms.uZoneBand = u.uZoneBand;
    shader.uniforms.uZoneFaceMix = u.uZoneFaceMix;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vZonePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZonePos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vZonePos;\nuniform float uZoneMix;\nuniform float uZoneRadius;\nuniform float uZoneBand;\nuniform float uZoneFaceMix;\n' +
          ZONE_FUNC,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nvec4 zc = zoneColor(vZonePos);\ndiffuseColor.rgb = mix(diffuseColor.rgb, zc.rgb, zc.a * uZoneMix);',
      );
  };
}
