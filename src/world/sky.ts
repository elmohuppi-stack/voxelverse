import * as THREE from 'three';

/**
 * Himmelsverlauf: Kuppel um die Kamera, Farbe nach Blickwinkel zur lokalen
 * „Oben“-Richtung (vom Planetenmittelpunkt weg). Der Horizont hat dieselbe Farbe
 * wie der Nebel, damit Gelände und Himmel ohne Kante ineinander übergehen.
 */
export const SKY_HORIZON = new THREE.Color(0x8fb8de);
export const SKY_ZENITH = new THREE.Color(0x2e5f9e);

export const SKY_SPACE = new THREE.Color(0x02030a);

/** Höhe (m), ab der die Atmosphäre dünner wird, und ab der man im All ist. */
export const SPACE_START_M = 250;
export const SPACE_FULL_M = 1500;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 = in der Atmosphäre, 1 = im All. */
export function spaceFactor(altitudeM: number): number {
  return smoothstep(SPACE_START_M, SPACE_FULL_M, altitudeM);
}

/** Sterne leuchten erst auf, wenn der Himmel schon merklich dunkel ist. */
export function starBrightness(altitudeM: number): number {
  return smoothstep(0.25, 1, spaceFactor(altitudeM));
}

/** Höhe (Sinus) des Planetenrands unter der Waagrechten, für den Dunstsaum im All. */
export function limbElevation(altitudeM: number, planetRadius: number): number {
  const c = planetRadius / (planetRadius + Math.max(0, altitudeM));
  return -Math.sqrt(1 - c * c);
}

/** Feste Sternrichtungen mit Helligkeit (deterministisch, kein Flimmern). */
function buildStars(radius: number, count: number): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = rnd() * 2 - 1;
    const phi = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    positions.set([r * Math.cos(phi) * radius, y * radius, r * Math.sin(phi) * radius], i * 3);
    const b = 0.25 + 0.75 * rnd() ** 3;
    colors.set([b, b, Math.min(1, b * 1.1)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Nicht `transparent`: sonst würden die Sterne nach dem Planeten gezeichnet. Additiv
  // im opaken Durchgang, vor dem Gelände und ohne Tiefe zu schreiben.
  const material = new THREE.PointsMaterial({
    size: 2.5,
    sizeAttenuation: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -0.5;
  stars.frustumCulled = false;
  return stars;
}

/** Farbmischung wie im Shader: 0 am Horizont, 1 im Zenit. Unterhalb des Horizonts Horizontfarbe. */
export function skyBlend(elevation: number): number {
  const e = Math.min(1, Math.max(0, elevation));
  return Math.sqrt(e);
}

export interface SkyHandle {
  mesh: THREE.Mesh;
  /** Lokale Oben-Richtung (planet-lokal normiert) setzen, z. B. Kamera − Planetenmitte. */
  setUp(x: number, y: number, z: number): void;
  /** Himmel, Dunstsaum und Sterne an die Flughöhe anpassen. */
  setAltitude(altitudeM: number, planetRadius: number): void;
}

export function buildSky(radius = 30000): SkyHandle {
  const uniforms = {
    uHorizon: { value: SKY_HORIZON.clone() },
    uZenith: { value: SKY_ZENITH.clone() },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uSpaceColor: { value: SKY_SPACE.clone() },
    uSpace: { value: 0 },
    uLimb: { value: 0 },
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
      uniform vec3 uSpaceColor;
      uniform float uSpace;
      uniform float uLimb;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - cameraPosition);
        float h = dot(dir, normalize(uUp));
        vec3 air = mix(uHorizon, uZenith, sqrt(clamp(h, 0.0, 1.0)));
        // Im All bleibt nur ein dünner blauer Saum über dem Planetenrand.
        float rim = exp(-max(h - uLimb, 0.0) / 0.035);
        vec3 space = mix(uSpaceColor, uHorizon, rim);
        vec3 col = mix(air, space, uSpace);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  const stars = buildStars(radius * 0.95, 2500);
  stars.visible = false;
  mesh.add(stars);
  return {
    mesh,
    setUp(x, y, z) {
      uniforms.uUp.value.set(x, y, z);
    },
    setAltitude(altitudeM, planetRadius) {
      uniforms.uSpace.value = spaceFactor(altitudeM);
      uniforms.uLimb.value = limbElevation(altitudeM, planetRadius);
      const b = starBrightness(altitudeM);
      stars.visible = b > 0;
      stars.material.color.setScalar(b);
    },
  };
}
