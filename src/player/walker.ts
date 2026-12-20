import * as THREE from 'three';
import { groundRadius, type Terrain } from '../world/terrain';

export interface WalkerInput {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
}

const GRAVITY = 15;
const WALK_SPEED = 6;
const SPRINT_SPEED = 10;
const ACCEL = 40;
const JUMP_SPEED = 7;
const EYE_HEIGHT = 1.7;
const MAX_PITCH = Math.PI / 2 - 0.02;

/**
 * S1: Läufer mit radialer Gravitation auf der Heightfield-Kugel.
 * Position planet-lokal (E10/E13); "oben" ist immer die Oberflächennormale.
 * Keine Physik-Engine (E8): Tangentialbewegung + Radial-Kollision gegen heightAt.
 */
export class Walker {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  onGround = false;

  private readonly up = new THREE.Vector3();
  private readonly east = new THREE.Vector3();
  private readonly north = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly wish = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(
    private readonly terrain: Terrain,
    readonly planetRadius: number,
    spawnDir: THREE.Vector3,
  ) {
    const dir = spawnDir.clone().normalize();
    this.position.copy(dir).multiplyScalar(groundRadius(dir, terrain, planetRadius) + 0.5);
  }

  look(dx: number, dy: number, sensitivity: number): void {
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - dy * sensitivity));
  }

  /** Ein Substep; dt klein halten (≤ 1/120), Hauptloop teilt auf. */
  update(dt: number, input: WalkerInput): void {
    this.up.copy(this.position).normalize();

    // Stabile Tangentialbasis, auch an den Polen.
    const ref = Math.abs(this.up.y) < 0.99 ? this.tmp.set(0, 1, 0) : this.tmp.set(1, 0, 0);
    this.east.crossVectors(this.up, ref).normalize();
    this.north.crossVectors(this.east, this.up).normalize();
    this.forward.copy(this.north).applyAxisAngle(this.up, this.yaw);
    this.right.crossVectors(this.forward, this.up).normalize();

    this.wish.set(0, 0, 0);
    if (input.forward) this.wish.add(this.forward);
    if (input.back) this.wish.sub(this.forward);
    if (input.right) this.wish.add(this.right);
    if (input.left) this.wish.sub(this.right);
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
    this.position.addScaledVector(this.velocity, dt);

    // Radiale Kollision gegen die Terrain-Funktion.
    const r = this.position.length();
    this.up.copy(this.position).normalize();
    const groundR = groundRadius(this.up, this.terrain, this.planetRadius);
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

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    this.up.copy(this.position).normalize();
    const ref = Math.abs(this.up.y) < 0.99 ? this.tmp.set(0, 1, 0) : this.tmp.set(1, 0, 0);
    this.east.crossVectors(this.up, ref).normalize();
    this.north.crossVectors(this.east, this.up).normalize();
    this.forward.copy(this.north).applyAxisAngle(this.up, this.yaw);
    this.right.crossVectors(this.forward, this.up).normalize();

    camera.position.copy(this.position).addScaledVector(this.up, EYE_HEIGHT);
    camera.up.copy(this.up);
    const lookDir = this.forward
      .clone()
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(this.up, Math.sin(this.pitch));
    camera.lookAt(camera.position.clone().add(lookDir));
  }

  get altitude(): number {
    const dir = this.position.clone().normalize();
    return this.position.length() - groundRadius(dir, this.terrain, this.planetRadius);
  }
}
