import * as THREE from 'three';
import type { Vec3 } from '../core/coordinates';
import { initEast, radialBasis } from './radialBasis';

export interface WalkerInput {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
}

/**
 * Voxel-Kollision für den Läufer. `supportRadius` liefert die Oberseite des
 * höchsten soliden Blocks unter einem Punkt, `solidAt` ob ein Punkt in einem
 * soliden Block liegt. Ohne Collider läuft der Walker nur über die Terrainhöhe
 * (S1-Verhalten, headless getestet).
 */
export interface Collider {
  supportRadius(p: Vec3): number;
  solidAt(p: Vec3): boolean;
}

const GRAVITY = 15;
const WALK_SPEED = 6;
const SPRINT_SPEED = 10;
/** A/D drehen den Blick auf der Stelle (rad/s), kein Seitwärtslaufen mehr. */
const TURN_RATE = 2.2;
const ACCEL = 40;
const JUMP_SPEED = 7;
export const EYE_HEIGHT = 1.7;
const MAX_PITCH = Math.PI / 2 - 0.02;

// Körper-Modell für die Voxel-Kollision (Meter über den Füßen).
const KNEE = 0.3; // Stufen-Höhe: ein Block hier darf erklommen werden
const BODY = 1.2; // Körper-Höhe: ein Block hier blockiert seitlich
const HEAD = 1.8; // Kopf: blockiert Sprünge unter Decken
const STEP_MAX = 1.05; // maximal erklimmbare Stufe (ein Block)
const HALF_WIDTH = 0.3; // Seitenabstand der Körper-Samples
// Die Füße springen beim Stufensteigen sofort auf den Block, das Auge zieht weich nach.
const EYE_CATCHUP = 10; // 1/s
const MAX_EYE_LAG = 1.2;

/**
 * S1: Läufer mit radialer Gravitation auf der Kugel.
 * Position planet-lokal (E10/E13); "oben" ist immer die Oberflächennormale.
 * Keine Physik-Engine (E8): Tangentialbewegung, Voxel-Kollision (Wände, Stufen,
 * Decken) und radiale Stützsuche über den Collider.
 */
export class Walker {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  onGround = false;
  /** Rückstand des Auges unter der Sollhöhe nach einem Stufenschritt (m). */
  private eyeLag = 0;

  private readonly up = new THREE.Vector3();
  private readonly east = new THREE.Vector3();
  private readonly north = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly wish = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  // Scratch-Vektoren: getrennt halten, sonst überschreiben sich Zielpunkt und Hilfsrechnung.
  private readonly probe = new THREE.Vector3();
  private readonly sample = new THREE.Vector3();
  private readonly stepPoint = new THREE.Vector3();
  private readonly dirScratch = new THREE.Vector3();

  constructor(
    private readonly groundRadiusAt: (dir: Vec3) => number,
    readonly planetRadius: number,
    spawnDir: THREE.Vector3,
    private readonly collider?: Collider,
  ) {
    const dir = spawnDir.clone().normalize();
    this.position.copy(dir).multiplyScalar(this.groundRadiusAt(dir) + 0.5);
    initEast(this.position, this.east);
  }

  /** Fußposition mit derselben Stufen-Glättung wie das Auge (für Figur und 3.-Person-Kamera). */
  visualFeet(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.position).addScaledVector(this.tmp.copy(this.position).normalize(), -this.eyeLag);
  }

  /**
   * Anti-Softlock: setzt den Läufer auf die oberste Blockfläche über sich selbst
   * (z. B. aus einem tiefen Loch oder Tunnel) und stoppt die Bewegung.
   */
  unstuck(): void {
    const dir = this.position.clone().normalize();
    this.position.copy(dir).multiplyScalar(this.groundRadiusAt(dir) + 0.5);
    this.velocity.set(0, 0, 0);
    this.onGround = false;
    this.eyeLag = 0;
  }

  look(dx: number, dy: number, sensitivity: number): void {
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - dy * sensitivity));
  }

  /** Ein Substep; dt klein halten (≤ 1/120), Hauptloop teilt auf. */
  update(dt: number, input: WalkerInput): void {
    this.eyeLag *= Math.exp(-EYE_CATCHUP * dt);
    radialBasis(this.position, this.east, this.up, this.north);
    this.forward.copy(this.north).applyAxisAngle(this.up, this.yaw);
    this.right.crossVectors(this.forward, this.up).normalize();

    this.wish.set(0, 0, 0);
    if (input.forward) this.wish.add(this.forward);
    if (input.back) this.wish.sub(this.forward);
    // A/D drehen die Umgebung statt seitlich zu laufen (Yaw wie bei der Maus).
    if (input.left) this.yaw += TURN_RATE * dt;
    if (input.right) this.yaw -= TURN_RATE * dt;
    const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
    if (this.wish.lengthSq() > 0) this.wish.normalize().multiplyScalar(speed);

    // Tangentiale Beschleunigung Richtung Wunschgeschwindigkeit.
    const vTan = this.tmp.copy(this.velocity).addScaledVector(this.up, -this.velocity.dot(this.up));
    const dv = this.wish.clone().sub(vTan);
    const maxDv = ACCEL * dt;
    if (dv.length() > maxDv) dv.setLength(maxDv);
    this.velocity.add(dv);

    if (input.jump && this.onGround) {
      this.velocity.addScaledVector(this.up, JUMP_SPEED);
      this.onGround = false;
    }

    this.velocity.addScaledVector(this.up, -GRAVITY * dt);

    if (this.collider) this.stepWithCollision(dt);
    else this.stepOnTerrain(dt);
  }

  /** S1-Pfad ohne Voxel: Terrainhöhe als Boden, für headless Tests. */
  private stepOnTerrain(dt: number): void {
    this.position.addScaledVector(this.velocity, dt);
    const r = this.position.length();
    this.up.copy(this.position).normalize();
    const groundR = this.groundRadiusAt(this.up);
    const vRad = this.velocity.dot(this.up);
    // Ground-Snap mit Toleranz: bergab fällt der Boden pro Substep schneller,
    // als die Gravitation zieht – ohne Toleranz schwebt der Läufer und kann nicht springen.
    if (r <= groundR || (r - groundR <= 0.1 && vRad <= 0)) {
      this.position.copy(this.up).multiplyScalar(groundR);
      if (vRad < 0) this.velocity.addScaledVector(this.up, -vRad);
      this.onGround = true;
    } else {
      this.onGround = false;
    }
  }

  /**
   * Voxel-Schritt: Decke (Kopf), dann seitlich getrennt nach Tangentialachsen
   * (Wände gleiten ab statt zu blockieren), dann radial mit Stützsuche.
   */
  private stepWithCollision(dt: number): void {
    const col = this.collider!;
    let vUp = this.velocity.dot(this.up);
    if (vUp > 0 && col.solidAt(this.probe.copy(this.position).addScaledVector(this.up, HEAD))) {
      this.velocity.addScaledVector(this.up, -vUp);
      vUp = 0;
    }

    const vx = this.velocity.dot(this.right);
    const vy = this.velocity.dot(this.forward);
    this.moveAxis(this.right, vx * dt, vx);
    this.moveAxis(this.forward, vy * dt, vy);

    vUp = this.velocity.dot(this.up);
    this.position.addScaledVector(this.up, vUp * dt);

    const r = this.position.length();
    const dir = this.dirScratch.copy(this.position).normalize();
    const support = col.supportRadius(this.position);
    // Ground-Snap mit Toleranz (siehe stepOnTerrain): Treppen abwärts und Kanten.
    if (r <= support || (r - support <= 0.1 && vUp <= 0)) {
      if (support - r > 0.1) this.lagEye(support - r);
      this.position.copy(dir).multiplyScalar(support);
      if (vUp < 0) this.velocity.addScaledVector(this.up, -vUp);
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    this.up.copy(dir);
    this.dirScratch.set(0, 0, 0);
  }

  /** Bewegt entlang einer Tangentialachse; bei Blockade wird die Geschwindigkeit in dieser Achse gekappt. */
  private moveAxis(axis: THREE.Vector3, dist: number, v: number): void {
    if (Math.abs(dist) < 1e-9) return;
    const target = this.probe.copy(this.position).addScaledVector(axis, dist);
    const free = this.tryMove(target);
    if (free) this.position.copy(free);
    else this.velocity.addScaledVector(axis, -v);
  }

  /** Zielpunkt, wenn frei oder über eine Stufe erreichbar; sonst null. */
  private tryMove(target: THREE.Vector3): THREE.Vector3 | null {
    if (this.bodyBlocked(target, BODY)) return null;
    const top = this.kneeTop(target);
    if (top === null) return target.clone();
    // Block auf Knöchelhöhe, Körper frei: Stufe erklimmen, falls ≤ STEP_MAX.
    const rise = top - target.length();
    if (rise > STEP_MAX || rise <= 0) return null;
    const stepped = this.stepPoint.copy(this.dirOf(target)).multiplyScalar(top + 0.01);
    if (this.bodyBlocked(stepped, BODY)) return null;
    this.lagEye(stepped.length() - target.length());
    return stepped.clone();
  }

  private lagEye(rise: number): void {
    this.eyeLag = Math.min(MAX_EYE_LAG, this.eyeLag + rise);
  }

  /** Körper-Samples: Mitte + vier Ecken, je Seitenabstand HALF_WIDTH. */
  private static readonly OFFSETS: readonly [number, number][] = [
    [0, 0],
    [HALF_WIDTH, HALF_WIDTH],
    [-HALF_WIDTH, HALF_WIDTH],
    [HALF_WIDTH, -HALF_WIDTH],
    [-HALF_WIDTH, -HALF_WIDTH],
  ];

  /**
   * Körper-Sample: Versatz (r, f) in Fußhöhe, dann radial um h angehoben. So liegen alle
   * Höhen eines Samples in derselben Voxel-Säule. Parallel zum „Oben“ der Mitte versetzt
   * wichen sie durch die Kugelkrümmung um Millimeter ab: Knie traf die Wand, der Körper
   * nicht, und eine 2-Block-Wand wurde in zwei Schritten erklommen.
   */
  private samplePoint(p: THREE.Vector3, r: number, f: number, h: number): THREE.Vector3 {
    const height = p.length() + h;
    return this.sample
      .copy(p)
      .addScaledVector(this.right, r)
      .addScaledVector(this.forward, f)
      .setLength(height);
  }

  /** Prüft die Körper-Samples auf der Höhe h über p auf soliden Voxel. */
  private bodyBlocked(p: THREE.Vector3, h: number): boolean {
    const col = this.collider!;
    for (const [r, f] of Walker.OFFSETS) {
      if (col.solidAt(this.samplePoint(p, r, f, h))) return true;
    }
    return false;
  }

  /**
   * Oberkante des höchsten Blocks, der auf Knöchelhöhe einen Körper-Sample trifft.
   * Nur die Mitte zu prüfen reicht nicht: am Stufenrand trifft oft nur eine Ecke.
   */
  private kneeTop(p: THREE.Vector3): number | null {
    const col = this.collider!;
    let best: number | null = null;
    for (const [r, f] of Walker.OFFSETS) {
      const q = this.samplePoint(p, r, f, KNEE);
      if (!col.solidAt(q)) continue;
      const t = col.supportRadius(q);
      if (best === null || t > best) best = t;
    }
    return best;
  }

  /** Richtung (normiert) von p, in eigenem Scratch-Vektor. */
  private dirOf(p: THREE.Vector3): THREE.Vector3 {
    return this.dirScratch.copy(p).normalize();
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    radialBasis(this.position, this.east, this.up, this.north);
    this.forward.copy(this.north).applyAxisAngle(this.up, this.yaw);
    this.right.crossVectors(this.forward, this.up).normalize();

    camera.position.copy(this.position).addScaledVector(this.up, EYE_HEIGHT - this.eyeLag);
    camera.up.copy(this.up);
    const lookDir = this.forward
      .clone()
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(this.up, Math.sin(this.pitch));
    camera.lookAt(camera.position.clone().add(lookDir));
  }

  get altitude(): number {
    const dir = this.position.clone().normalize();
    const support = this.collider
      ? this.collider.supportRadius(this.position)
      : this.groundRadiusAt(dir);
    return this.position.length() - support;
  }
}
