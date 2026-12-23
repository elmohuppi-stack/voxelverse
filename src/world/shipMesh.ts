// Schiff „Rochen“, übernommen aus ELMOS SKY (src/ship/designs.ts) und auf VOXELVERSE verkleinert.
// Lokale Achsen: +Z = Bug, +Y = oben, Fußsohlen bei y = 0.
import {
  AdditiveBlending, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, Matrix4, Mesh,
  MeshBasicMaterial, MeshToonMaterial, type Material, type Object3D, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import type { Ship } from '../game/ship';

export const SHIP_SCALE = 0.75;
const CENTRE_Y = 1.9;
const GEAR: [number, number][] = [[2.2, 3.4], [-2.2, 3.4], [2.2, -3.0], [-2.2, -3.0]];
const SEAT = new Vector3(0, CENTRE_Y + 0.3, 2.3);
const toon = (p: { color: number }): MeshToonMaterial => new MeshToonMaterial(p);

function sharedMaterials() {
  return {
    glass: new MeshBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0.28, depthWrite: false }),
    glow: new MeshBasicMaterial({ color: 0x8ff0ff }),
    flame: new MeshBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false }),
    core: new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }),
    warm: new MeshBasicMaterial({ color: 0xffb36b }),
    blush: new MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.6 }),
    lightL: new MeshBasicMaterial({ color: 0xff5a5a }),
    lightR: new MeshBasicMaterial({ color: 0x6dff8a }),
  };
}

type Shared = ReturnType<typeof sharedMaterials>;

interface ShipParts {
  upper: Group;
  pods: Group[];
  flames: Mesh[];
  gear: Group[];
  canopy: Group;
  canopyLift: number;
  drops?: readonly number[];
  /** weitere Teile aus dem Entwurf (Kanzel, Lichter, Gesicht), hier nicht animiert */
  [other: string]: unknown;
}

const y = CENTRE_Y;
const add = <T extends Object3D>(o: T, parent: Object3D): T => (parent.add(o), o);
const mesh = (geo: ConstructorParameters<typeof Mesh>[0], mat: Material, parent: Object3D) => add(new Mesh(geo, mat), parent);

/** a flame out of the back (−Z) of a pod, its base at z: a soft outer cone and a bright core */
function flame(pod: Group, z: number, r: number, len: number, m: Shared) {
  const geo = new ConeGeometry(r, len, 14, 1, true);
  geo.translate(0, len / 2, 0);
  const f = mesh(geo, m.flame, pod);
  f.rotation.x = -Math.PI / 2;
  f.position.z = z;
  const cg = new ConeGeometry(r * 0.5, len * 0.55, 10, 1, true);
  cg.translate(0, len * 0.275, 0);
  mesh(cg, m.core, f);
  return f;
}

interface LegStyle {
  strut: Material;
  r: number;
  foot: 'ball' | 'pad' | 'disc';
  footMat: Material;
  coil?: Material;
  /** a thinner second strut sliding out of the first (telescope) */
  telescope?: boolean;
}

/** a leg from the hull at top to the foot at (x, 0, z) */
function leg(x: number, z: number, top: Vector3, s: LegStyle, parent: Object3D) {
  const g = add(new Group(), parent);
  g.position.copy(top);
  const footY = s.foot === 'ball' ? 0.17 : s.foot === 'pad' ? 0.2 : 0.08;
  const along = new Vector3(x, footY, z).sub(top), len = along.length(), dir = along.clone().normalize();
  const strut = mesh(new CylinderGeometry(s.r, s.r, len * (s.telescope ? 0.6 : 1), 10), s.strut, g);
  strut.position.copy(along).multiplyScalar(s.telescope ? 0.3 : 0.5);
  strut.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir);
  if (s.telescope) {
    const inner = mesh(new CylinderGeometry(s.r * 0.6, s.r * 0.6, len * 0.5, 8), s.footMat, g);
    inner.position.copy(along).multiplyScalar(0.75);
    inner.quaternion.copy(strut.quaternion);
  }
  if (s.coil) {
    for (let i = 0; i < 3; i++) {
      const c = mesh(new TorusGeometry(s.r + 0.07, 0.045, 6, 14), s.coil, g);
      c.position.copy(along).multiplyScalar(0.3 + i * 0.16);
      c.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir);
    }
  }
  const foot = s.foot === 'ball' ? mesh(new SphereGeometry(0.3, 14, 10), s.footMat, g)
    : s.foot === 'pad' ? mesh(new SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), s.footMat, g)
    : mesh(new CylinderGeometry(0.42, 0.5, 0.16, 18), s.footMat, g);
  if (s.foot === 'ball') foot.scale.set(1.2, 0.6, 1.2);
  if (s.foot === 'pad') foot.scale.set(1, 0.55, 1.15);
  foot.position.copy(along);
  if (s.foot === 'pad') foot.position.y -= 0.2;
  return g;
}

/** a display face: a dark visor with two glowing eyes and rosy cheeks, looking along +Z of its group */
function face(at: Vector3, tilt: number, size: number, dark: Material, m: Shared, parent: Object3D) {
  const f = add(new Group(), parent);
  f.position.copy(at);
  f.rotation.x = tilt;
  f.scale.setScalar(size);
  const visor = mesh(new SphereGeometry(1, 24, 14), dark, f);
  visor.scale.set(0.56, 0.4, 0.22);
  const eyes: Mesh[] = [];
  for (const x of [-0.19, 0.19]) {
    const eye = mesh(new SphereGeometry(1, 12, 10), m.glow, f);
    eye.scale.set(0.075, 0.12, 0.05);
    eye.position.set(x, 0.05, 0.2);
    eye.userData.y = 0.12;
    eyes.push(eye);
    const cheek = mesh(new SphereGeometry(1, 10, 8), m.blush, f);
    cheek.scale.set(0.075, 0.04, 0.04);
    cheek.position.set(x * 1.75, -0.14, 0.16);
  }
  return eyes;
}

/** an antenna: a thin stalk with a warm light on top, its group's origin at the foot */
function antenna(at: Vector3, height: number, dark: Material, m: Shared, parent: Object3D) {
  const g = add(new Group(), parent);
  g.position.copy(at);
  const stalk = mesh(new CylinderGeometry(0.035, 0.05, height, 6), dark, g);
  stalk.position.y = height / 2;
  const bulb = mesh(new SphereGeometry(0.15, 12, 10), m.warm, g);
  bulb.position.y = height + 0.05;
  return { g, bulb };
}

const navLight = (at: Vector3, left: boolean, m: Shared, parent: Object3D, r = 0.15) => {
  const l = mesh(new SphereGeometry(r, 10, 8), left ? m.lightL : m.lightR, parent);
  l.position.copy(at);
  return l;
};

function cockpit(dark: Material, m: Shared, parent: Object3D, seatY: number, dashY: number) {
  const seatBack = mesh(new CapsuleGeometry(0.32, 0.4, 4, 10), dark, parent);
  seatBack.scale.set(1.2, 1, 0.5);
  seatBack.position.set(0, seatY, SEAT.z - 0.55);
  const dash = mesh(new CapsuleGeometry(0.12, 0.7, 4, 8), dark, parent);
  dash.rotation.z = Math.PI / 2;
  dash.position.set(0, dashY, SEAT.z + 1.1);
  for (const x of [-0.25, 0, 0.25]) {
    const lamp = mesh(new SphereGeometry(0.05, 8, 6), x === 0 ? m.warm : m.glow, parent);
    lamp.position.set(x, dashY + 0.11, SEAT.z + 1.05);
  }
}

function buildRay(upper: Group, m: Shared): Omit<ShipParts, 'upper'> {
  const hull = toon({ color: 0xf0ebe0 });
  const teal = toon({ color: 0x3f9f97 });
  const deep = toon({ color: 0x2d6f73 });
  const coral = toon({ color: 0xe2643c });
  const dark = toon({ color: 0x353a44 });
  const window = toon({ color: 0x24344a });
  // the body: a long flattened egg; the wings: a wide flat one blended into it, darker on top
  const body = mesh(new SphereGeometry(1, 36, 18), hull, upper);
  body.scale.set(2.0, 1.05, 5.5);
  body.position.set(0, y, 0.3);
  const wing = mesh(new SphereGeometry(1, 40, 14), hull, upper);
  wing.scale.set(6.0, 0.36, 2.7);
  wing.position.set(0, y - 0.2, -1.5);
  const top = mesh(new SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), teal, upper);
  top.scale.set(5.6, 0.34, 2.35);
  top.position.set(0, y - 0.13, -1.6);
  // stripes along the back
  for (const x of [-0.75, 0.75]) {
    const s = mesh(new SphereGeometry(1, 20, 10), deep, upper);
    s.scale.set(0.22, 0.4, 3.2);
    s.position.set(x, y + 0.72, -1.2);
  }
  // winglets at the tips, leaning out, with the lights
  const navLights: Mesh[] = [];
  for (const side of [1, -1]) {
    const wl = mesh(new SphereGeometry(1, 16, 10), coral, upper);
    wl.scale.set(0.12, 0.75, 0.9);
    wl.position.set(side * 5.85, y + 0.25, -1.9);
    wl.rotation.z = -side * 0.35;
    navLights.push(navLight(new Vector3(side * 6.05, y - 0.15, -1.1), side > 0, m, upper));
  }
  // two small canted fins at the back
  for (const side of [1, -1]) {
    const f = mesh(new SphereGeometry(1, 16, 10), coral, upper);
    f.scale.set(0.1, 0.8, 0.95);
    f.position.set(side * 0.9, y + 1.1, -4.0);
    f.rotation.set(-0.45, 0, -side * 0.4);
  }
  // the long bubble, hinged at its back
  const canopy = add(new Group(), upper);
  canopy.position.set(0, y + 0.85, SEAT.z - 1.55);
  const bubble = mesh(new SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, canopy);
  bubble.scale.set(1.15, 1.45, 2.3);
  bubble.position.z = 1.7;
  bubble.renderOrder = 2;
  // no frame over the middle: the cockpit camera sits just under the glass and would look through it
  const rim = mesh(new TorusGeometry(1, 0.1, 8, 32), coral, upper);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.15, 2.3, 1);
  rim.position.set(0, y + 0.85, SEAT.z + 0.15);
  cockpit(dark, m, upper, y + 1.15, y + 1.2);
  // a wide, low face at the front edge
  const eyes = face(new Vector3(0, y - 0.15, 5.55), -0.15, 1.15, window, m, upper);
  const ant = antenna(new Vector3(0, y + 0.95, -2.6), 0.75, dark, m, upper);
  // slim nacelles in the trailing edge
  const pods: Group[] = [], flames: Mesh[] = [];
  for (const side of [1, -1]) {
    const pod = add(new Group(), upper);
    pod.position.set(side * 2.7, y - 0.05, -4.2);
    const shell = mesh(new CapsuleGeometry(0.5, 1.5, 6, 16), hull, pod);
    shell.rotation.x = Math.PI / 2;
    const band = mesh(new TorusGeometry(0.52, 0.08, 8, 20), coral, pod);
    band.position.z = 0.4;
    const nozzle = mesh(new CylinderGeometry(0.36, 0.48, 0.4, 16, 1, true), dark, pod);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -1.2;
    flames.push(flame(pod, -1.35, 0.4, 2.4, m));
    pods.push(pod);
  }
  // slim legs with small balls
  const gear = GEAR.map(([x, z]) => leg(x, z, new Vector3(x * 0.75, y - 0.45, z), { strut: dark, r: 0.08, foot: 'ball', footMat: coral }, upper));
  return { canopy, canopyLift: 0.9, pods, flames, gear, legHeight: y - 0.45, antenna: ant.g, bulb: ant.bulb, navLights, eyes };
}


const PARTS = 'shipParts';

export function buildShipMesh(): Group {
  const root = new Group();
  const upper = new Group();
  upper.scale.setScalar(SHIP_SCALE);
  root.add(upper);
  root.userData[PARTS] = { ...buildRay(upper, sharedMaterials()), upper };
  setShipFlying(root, false, 0);
  return root;
}

/** Am Boden: Beine ausgefahren, Triebwerke nach unten, aus. Im Flug: eingezogen, nach hinten, Flammen. */
export function setShipFlying(mesh: Object3D, flying: boolean, throttle: number): void {
  setShipRig(mesh, flying ? 0 : 1, flying ? 0 : 1, flying ? throttle : null);
}

/**
 * Zwischenstellungen für Sinkflug und Landung. `pods`/`gear`: 0 Flug, 1 Stand.
 * `throttle` null = Triebwerke aus. `drops`: Zusatzlänge je Bein in Metern.
 */
export function setShipRig(mesh: Object3D, pods: number, gear: number, throttle: number | null, drops?: readonly number[], sink = 0): void {
  const p = mesh.userData[PARTS] as ShipParts;
  for (const pod of p.pods) pod.rotation.x = (-Math.PI / 2) * pods;
  const legM = (CENTRE_Y - 0.45) * SHIP_SCALE;
  if (drops) p.drops = drops;
  // Einfedern: Rumpf sackt, die Beine werden um dasselbe Stück kürzer.
  p.upper.position.y = -sink;
  p.gear.forEach((g, i) => {
    g.visible = gear > 0.02;
    g.scale.y = Math.max(0.02, gear) * (1 + ((p.drops?.[i] ?? 0) - sink) / legM);
  });
  const time = performance.now() / 1000;
  p.flames.forEach((f, i) => {
    f.visible = throttle !== null && throttle > 0.01;
    const t = throttle ?? 0;
    // leichtes Flackern, in jeder Düse etwas anders
    const flicker = 1 + Math.sin(time * 37 + i * 2.1) * 0.08 + Math.sin(time * 23 + i) * 0.06;
    f.scale.set(0.6 + t * 0.5, (0.4 + t * 1.2) * flicker, 0.6 + t * 0.5);
  });
}

/** Kanzel öffnen (0 zu, 1 offen). */
export function setShipCanopy(mesh: Object3D, open: number): void {
  const p = mesh.userData[PARTS] as ShipParts;
  p.canopy.rotation.x = -open * p.canopyLift;
}

/** Pilotensitz in den Koordinaten, in denen auch das Schiff steht. */
export function shipSeat(mesh: Object3D, out: Vector3): Vector3 {
  return out.copy(SEAT).multiplyScalar(SHIP_SCALE).applyQuaternion(mesh.quaternion).add(mesh.position);
}

/** Stellt das Modell auf den Standplatz (planet-lokal). */
export function placeShipMesh(mesh: Object3D, ship: Ship, groundRadius: number): void {
  mesh.position.copy(ship.dir).multiplyScalar(groundRadius);
  const x = new Vector3().crossVectors(ship.dir, ship.heading);
  mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, ship.dir, ship.heading));
}
