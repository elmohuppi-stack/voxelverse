import * as THREE from 'three';
import type { Vec3 } from '../core/coordinates';
import { EYE_HEIGHT } from './walker';
import { initEast, radialBasis } from './radialBasis';

export interface FlightInput {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

const MIN_SPEED = 8;
const MAX_SPEED = 2500;
const SPEED_PER_ALT = 0.6;
const RESPONSE = 3;
const TAKEOFF_SPEED = 15;
const APPROACH_CONVERGE = 2;
const APPROACH_MIN_DESCENT = 2;
const MAX_PITCH = Math.PI / 2 - 0.02;
// Kameraführung der Auto-Landung: weich nachführen; unter FLARE_ALT_M richtet sich der
// Blick auf LANDING_PITCH auf, damit man nicht auf die eigenen Füße schauend aufsetzt.
const AIM_RESPONSE = 4;
const AIM_MIN_OFFSET_M = 5;
const FLARE_ALT_M = 60;
const LANDING_PITCH = -0.2;

/**
 * S4-Testvehikel für Orbit → Landung (kein Phase-2-Schiff): Arcade-Freiflug
 * mit höhenabhängiger Geschwindigkeit plus deterministische Auto-Landung.
 * Position planet-lokal auf Augenhöhe (Kamera); Rebasing betrifft nur das
 * Rendering (FloatingOrigin), nie die Flugbahn.
 *
 * Die Auto-Landung konvergiert horizontal exponentiell gegen die Zielradiale
 * und steigt dann rein radial ab. Exponentielle Konvergenz mit
 * 1 - exp(-rate·dt) ist unabhängig von der Substep-Aufteilung → gleicher
 * Landepunkt bei wiederholtem Anflug (DoD ≤ 1 Block).
 */
export class Flight {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  approach = false;
  landed = false;
  /** > 0: nie von selbst aufsetzen, sondern in dieser Höhe schweben (das Spiel landet dann). */
  hoverAlt = 0;
  /** Wird gesetzt, wenn in Schwebehöhe gelandet werden soll; der Aufrufer setzt es zurück. */
  wantsLanding = false;
  /** Höchsttempo (m/s) der Notbremse beim Streaming; Steigen bleibt frei. */
  speedLimit = Infinity;

  private readonly targetDir = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly east = new THREE.Vector3();
  private readonly north = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly wish = new THREE.Vector3();
  private readonly lookDir = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();

  constructor(
    private readonly groundRadiusAt: (dir: Vec3) => number,
    readonly planetRadius: number,
  ) {}

  /** Start im Orbit: Augenhöhe über Grund + orbitAltitude, Blick nach unten. */
  startInOrbit(dir: THREE.Vector3, orbitAltitude: number, yaw: number): void {
    const d = this.tmp.copy(dir).normalize();
    this.position.copy(d).multiplyScalar(this.groundRadiusAt(d) + orbitAltitude + EYE_HEIGHT);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = -0.9;
    this.approach = false;
    this.landed = false;
    this.wantsLanding = false;
    initEast(this.position, this.east);
  }

  /** Blick auf einen planet-lokalen Punkt richten (Gier und Nick setzen). Debug-Hilfe. */
  lookAt(target: THREE.Vector3): void {
    this.basis();
    const v = new THREE.Vector3().copy(target).sub(this.position);
    const vUp = v.dot(this.up);
    const vh = v.clone().addScaledVector(this.up, -vUp);
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.asin(vUp / v.length())));
    // forward = north um up gedreht um yaw: cos·north + sin·(up × north).
    const side = new THREE.Vector3().crossVectors(this.up, this.north);
    this.yaw = Math.atan2(vh.dot(side), vh.dot(this.north));
  }

  takeoff(feetPos: THREE.Vector3, yaw: number, pitch: number): void {
    this.up.copy(feetPos).normalize();
    this.position.copy(feetPos).addScaledVector(this.up, EYE_HEIGHT);
    this.velocity.copy(this.up).multiplyScalar(TAKEOFF_SPEED);
    this.yaw = yaw;
    this.pitch = pitch;
    this.approach = false;
    this.landed = false;
    this.wantsLanding = false;
    initEast(this.position, this.east);
  }

  beginApproach(targetDir: THREE.Vector3): void {
    this.targetDir.copy(targetDir).normalize();
    this.approach = true;
  }

  look(dx: number, dy: number, sensitivity: number): void {
    if (this.approach) return;
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - dy * sensitivity));
  }

  /** Ein Substep (dt ≤ 1/120, Hauptloop teilt auf wie beim Walker). */
  update(dt: number, input: FlightInput): void {
    if (this.landed) return;
    if (this.approach) {
      if (input.forward || input.back || input.left || input.right || input.up || input.down) {
        this.approach = false;
      } else {
        this.updateApproach(dt);
        return;
      }
    }
    this.updateFree(dt, input);
    if (this.hoverAlt > 0 && this.holdHover(dt) && input.down) this.wantsLanding = true;
  }

  /** Sanft auf Schwebehöhe halten. Beim Steigen (Start) greift das nicht. */
  private holdHover(dt: number): boolean {
    const dir = this.tmp.copy(this.position).normalize();
    const low = this.groundRadiusAt(dir) + this.hoverAlt - this.position.length();
    const vRad = this.velocity.dot(dir);
    if (low < -0.05 || vRad > 0.5) return false;
    if (low > 0) this.position.addScaledVector(dir, Math.min(low, 6 * dt));
    if (vRad < 0) this.velocity.addScaledVector(dir, -vRad);
    return true;
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    this.basis();
    camera.position.copy(this.position);
    // Bild-Oben senkrecht zur Blickrichtung: auch beim Blick senkrecht nach unten
    // eindeutig (mit der Flächennormale als Oben wäre lookAt dort unbestimmt).
    camera.up
      .copy(this.up)
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(this.forward, -Math.sin(this.pitch));
    const lookDir = this.forward
      .clone()
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(this.up, Math.sin(this.pitch));
    camera.lookAt(this.tmp.copy(this.position).add(lookDir));
  }

  get altitude(): number {
    const dir = this.tmp.copy(this.position).normalize();
    return this.position.length() - this.groundRadiusAt(dir);
  }

  /** Landepunkt (Fußposition) für die Walker-Übergabe; nur gültig bei landed. */
  landingFeet(out: THREE.Vector3): THREE.Vector3 {
    const dir = this.tmp.copy(this.position).normalize();
    return out.copy(dir).multiplyScalar(this.position.length() - EYE_HEIGHT);
  }

  private basis(): void {
    radialBasis(this.position, this.east, this.up, this.north);
    this.forward.copy(this.north).applyAxisAngle(this.up, this.yaw);
    this.right.crossVectors(this.forward, this.up).normalize();
  }

  private updateFree(dt: number, input: FlightInput): void {
    this.basis();
    // W/S Schub entlang der Blickrichtung (auch radial), A/D seitlich.
    this.lookDir
      .copy(this.forward)
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(this.up, Math.sin(this.pitch));
    this.wish.set(0, 0, 0);
    if (input.forward) this.wish.add(this.lookDir);
    if (input.back) this.wish.sub(this.lookDir);
    if (input.right) this.wish.add(this.right);
    if (input.left) this.wish.sub(this.right);
    if (input.up) this.wish.add(this.up);
    if (input.down) this.wish.sub(this.up);
    const maxSpeed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, this.altitude * SPEED_PER_ALT));
    if (this.wish.lengthSq() > 0) {
      this.wish.normalize().multiplyScalar(maxSpeed);
      this.brake(this.wish);
    }
    this.velocity.lerp(this.wish, 1 - Math.exp(-RESPONSE * dt));
    this.position.addScaledVector(this.velocity, dt);
    this.checkTouchdown();
  }

  /** Seitwärts- und Sinktempo auf `speedLimit` kappen; Steigen bringt Abstand zum Gelände. */
  private brake(v: THREE.Vector3): void {
    const climb = Math.max(0, v.dot(this.up));
    this.tmp.copy(v).addScaledVector(this.up, -climb);
    const speed = this.tmp.length();
    if (speed <= this.speedLimit) return;
    v.copy(this.tmp.multiplyScalar(this.speedLimit / speed)).addScaledVector(this.up, climb);
  }

  /** Punkt, an dem das Schiff in `seconds` sein wird (höchstens `maxM` voraus). */
  leadPoint(seconds: number, maxM: number, out: THREE.Vector3): THREE.Vector3 {
    if (this.approach) out.copy(this.targetDir).multiplyScalar(this.position.length()).sub(this.position);
    else out.copy(this.velocity).multiplyScalar(seconds);
    return out.clampLength(0, maxM).add(this.position);
  }

  private updateApproach(dt: number): void {
    const r = this.position.length();
    // Horizontal gegen die Zielradiale konvergieren (Radius bleibt dabei ~gleich).
    // Exponentielle Konvergenz, gedeckelt bei MAX_SPEED – kein Ruckartiger
    // Seitwärts-Sprung bei großem Versatz. Beide Regime sind dt-unabhängig.
    this.desired.copy(this.targetDir).multiplyScalar(r).sub(this.position);
    const dist = this.desired.length();
    if (dist > 1e-9) {
      const step = Math.min(dist * (1 - Math.exp(-APPROACH_CONVERGE * dt)), Math.min(MAX_SPEED, this.speedLimit) * dt);
      this.position.addScaledVector(this.desired, step / dist);
    }
    // Radial absteigen, höhenabhängig gebremst.
    const dir = this.tmp.copy(this.position).normalize();
    const alt = this.position.length() - this.groundRadiusAt(dir);
    const descent = Math.max(APPROACH_MIN_DESCENT, Math.min(MAX_SPEED, this.speedLimit, alt * SPEED_PER_ALT));
    this.position.addScaledVector(dir, -descent * dt);
    this.velocity.copy(dir).multiplyScalar(-descent);
    this.aimAtTarget(dt, alt);
    if (this.hoverAlt > 0) {
      const now = this.tmp.copy(this.position).normalize();
      const floor = this.groundRadiusAt(now) + this.hoverAlt;
      if (this.position.length() <= floor) {
        this.position.copy(now).multiplyScalar(floor);
        this.velocity.set(0, 0, 0);
        if (now.distanceTo(this.targetDir) * this.planetRadius < 0.5) {
          this.approach = false;
          this.wantsLanding = true;
        }
      }
      return;
    }
    this.checkTouchdown();
  }

  /**
   * Blick zum Ziel. Die Drehung (yaw) folgt nur, solange das Ziel seitlich liegt:
   * senkrecht darüber ist sie unbestimmt und sprang mit den Rundungsresten jedes
   * Bild um bis zu 180° (Wackeln im Anflug).
   */
  private aimAtTarget(dt: number, alt: number): void {
    this.basis();
    const offset = this.desired
      .copy(this.targetDir)
      .multiplyScalar(this.position.length())
      .sub(this.position);
    offset.addScaledVector(this.up, -offset.dot(this.up));
    const horizontal = offset.length();
    const blend = 1 - Math.exp(-AIM_RESPONSE * dt);
    if (horizontal > AIM_MIN_OFFSET_M) {
      const yaw = Math.atan2(offset.dot(this.east), offset.dot(this.north));
      const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
      this.yaw += turn * blend;
    }
    const toTarget = -Math.atan2(Math.max(0, alt), horizontal);
    const flare = Math.min(1, Math.max(0, alt / FLARE_ALT_M));
    const pitch = LANDING_PITCH + (toTarget - LANDING_PITCH) * flare;
    this.pitch += (Math.max(-MAX_PITCH, pitch) - this.pitch) * blend;
  }

  private checkTouchdown(): void {
    if (this.hoverAlt > 0) return;
    const dir = this.tmp.copy(this.position).normalize();
    const groundR = this.groundRadiusAt(dir);
    const vRad = this.velocity.dot(dir);
    if (this.position.length() - groundR <= EYE_HEIGHT && vRad <= 0) {
      this.position.copy(dir).multiplyScalar(groundR + EYE_HEIGHT);
      this.velocity.set(0, 0, 0);
      this.landed = true;
    }
  }
}
