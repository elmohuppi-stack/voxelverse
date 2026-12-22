import * as THREE from 'three';

/**
 * Himmelsverlauf: Kuppel um die Kamera, Farbe nach Blickwinkel zur lokalen
 * „Oben“-Richtung (vom Planetenmittelpunkt weg). Der Horizont hat dieselbe Farbe
 * wie der Nebel, damit Gelände und Himmel ohne Kante ineinander übergehen.
 */
export const SKY_HORIZON = new THREE.Color(0x8fb8de);
export const SKY_ZENITH = new THREE.Color(0x2e5f9e);

/** Farbmischung wie im Shader: 0 am Horizont, 1 im Zenit. Unterhalb des Horizonts Horizontfarbe. */
export function skyBlend(elevation: number): number {
  const e = Math.min(1, Math.max(0, elevation));
  return Math.sqrt(e);
}

export interface SkyHandle {
  mesh: THREE.Mesh;
  /** Lokale Oben-Richtung (planet-lokal normiert) setzen, z. B. Kamera − Planetenmitte. */
  setUp(x: number, y: number, z: number): void;
}

export function buildSky(radius = 30000): SkyHandle {
  const uniforms = {
    uHorizon: { value: SKY_HORIZON.clone() },
    uZenith: { value: SKY_ZENITH.clone() },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      uniform vec3 uUp;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - cameraPosition);
        float e = clamp(dot(dir, normalize(uUp)), 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, sqrt(e));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return {
    mesh,
    setUp(x, y, z) {
      uniforms.uUp.value.set(x, y, z);
    },
  };
}
