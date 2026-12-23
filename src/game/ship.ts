import * as THREE from 'three';

/**
 * Das vorgefertigte Schiff (Phase 2): steht irgendwo auf dem Planeten, man steigt ein,
 * fliegt, landet und steigt wieder aus. Gespeichert wird nur Richtung + Blickrichtung;
 * die Höhe kommt beim Zeichnen aus dem Gelände, damit Abbauen/Bauen darunter nichts kaputt macht.
 */
export const BOARD_REACH_M = 9;
/** Bis zu dieser Höhe über Grund kann man im Flug direkt aussteigen. */
export const EXIT_MAX_ALT_M = 12;
/** Abstand des Spielers neben dem Schiff nach dem Aussteigen. */
export const EXIT_OFFSET_M = 6.5;

export class Ship {
  /** Einheitsvektor zum Standplatz (planet-lokal). */
  readonly dir = new THREE.Vector3(0, 1, 0);
  /** Bugrichtung, tangential zur Oberfläche. */
  readonly heading = new THREE.Vector3(1, 0, 0);

  /** Parkt das Schiff bei `position`; `forward` wird auf die Tangentialebene projiziert. */
  park(position: THREE.Vector3, forward: THREE.Vector3): void {
    this.dir.copy(position).normalize();
    this.heading.copy(forward).addScaledVector(this.dir, -forward.dot(this.dir));
    if (this.heading.lengthSq() < 1e-6) {
      // Blick senkrecht nach oben/unten: beliebige Tangente nehmen.
      const ref = Math.abs(this.dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      this.heading.crossVectors(ref, this.dir);
    }
    this.heading.normalize();
  }

  /** Richtung des Ausstiegsplatzes: rechts neben dem Schiff. */
  exitDir(planetRadius: number): THREE.Vector3 {
    const right = new THREE.Vector3().crossVectors(this.heading, this.dir).normalize();
    return this.dir.clone().addScaledVector(right, EXIT_OFFSET_M / planetRadius).normalize();
  }

  toJSON(): { dir: number[]; heading: number[] } {
    return { dir: this.dir.toArray(), heading: this.heading.toArray() };
  }

  /** Kaputte Daten werden ignoriert (Schiff bleibt, wo es ist). */
  fromJSON(data: unknown): boolean {
    const vec = (v: unknown): v is [number, number, number] =>
      Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
    const d = data as { dir?: unknown; heading?: unknown } | null;
    if (!d || !vec(d.dir) || !vec(d.heading)) return false;
    if (Math.hypot(...d.dir) < 0.5) return false;
    this.park(new THREE.Vector3(...d.dir), new THREE.Vector3(...d.heading));
    return true;
  }
}
