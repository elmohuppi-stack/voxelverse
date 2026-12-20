export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type FaceId = 0 | 1 | 2 | 3 | 4 | 5;

export interface FaceFrame {
  normal: Vec3;
  tangentU: Vec3;
  tangentV: Vec3;
}

// cross(tangentU, tangentV) === normal für alle Faces (rechtshändig, outward).
export const FACES: Record<FaceId, FaceFrame> = {
  0: { normal: { x: 1, y: 0, z: 0 }, tangentU: { x: 0, y: 0, z: -1 }, tangentV: { x: 0, y: 1, z: 0 } },
  1: { normal: { x: -1, y: 0, z: 0 }, tangentU: { x: 0, y: 0, z: 1 }, tangentV: { x: 0, y: 1, z: 0 } },
  2: { normal: { x: 0, y: 1, z: 0 }, tangentU: { x: 1, y: 0, z: 0 }, tangentV: { x: 0, y: 0, z: -1 } },
  3: { normal: { x: 0, y: -1, z: 0 }, tangentU: { x: 1, y: 0, z: 0 }, tangentV: { x: 0, y: 0, z: 1 } },
  4: { normal: { x: 0, y: 0, z: 1 }, tangentU: { x: 1, y: 0, z: 0 }, tangentV: { x: 0, y: 1, z: 0 } },
  5: { normal: { x: 0, y: 0, z: -1 }, tangentU: { x: -1, y: 0, z: 0 }, tangentV: { x: 0, y: 1, z: 0 } },
};

export const FACE_NAMES: Record<FaceId, string> = {
  0: '+X',
  1: '-X',
  2: '+Y',
  3: '-Y',
  4: '+Z',
  5: '-Z',
};

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function length(a: Vec3): number {
  return Math.sqrt(dot(a, a));
}

export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return scale(a, 1 / l);
}

/** Cube-Sphere: Face-UV (u, v ∈ [-1, 1]) → Einheits-Richtungsvektor. */
export function faceUVToDir(face: FaceId, u: number, v: number): Vec3 {
  const f = FACES[face];
  return normalize(add(add(f.normal, scale(f.tangentU, u)), scale(f.tangentV, v)));
}

/** Einheits-Richtungsvektor → Face + UV. An Kanten ist die Face-Wahl mehrdeutig; die Projektion bleibt konsistent. */
export function dirToFaceUV(dir: Vec3): { face: FaceId; u: number; v: number } {
  const ax = Math.abs(dir.x);
  const ay = Math.abs(dir.y);
  const az = Math.abs(dir.z);
  let face: FaceId;
  if (ax >= ay && ax >= az) face = dir.x > 0 ? 0 : 1;
  else if (ay >= az) face = dir.y > 0 ? 2 : 3;
  else face = dir.z > 0 ? 4 : 5;
  const f = FACES[face];
  const n = dot(dir, f.normal);
  return { face, u: dot(dir, f.tangentU) / n, v: dot(dir, f.tangentV) / n };
}
