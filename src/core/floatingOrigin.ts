import { add, length, sub, type Vec3 } from './coordinates';

export const REBASE_THRESHOLD_M = 10_000;

/**
 * S4: Floating Origin (E13, Spec §4). Weltkoordinaten sind float64 auf der CPU;
 * der Render-Origin liegt kameranahe. Überschreitet die Kamera die Schwelle,
 * wird der Origin auf die Kameraposition gesetzt (Rebase) – die GPU sieht danach
 * nur kleine, kamera-relative Koordinaten. Spiel-Logik bleibt planet-lokal und
 * wird vom Rebasing nie berührt (Spec §2).
 */
export class FloatingOrigin {
  origin: Vec3 = { x: 0, y: 0, z: 0 };
  rebases = 0;
  lastDelta: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(readonly threshold: number = REBASE_THRESHOLD_M) {}

  /** Rebase, wenn die Kamera weiter als threshold vom Origin entfernt ist. */
  update(cameraPlanetLocal: Vec3): boolean {
    const delta = sub(cameraPlanetLocal, this.origin);
    if (length(delta) <= this.threshold) return false;
    this.origin = add(this.origin, delta);
    this.lastDelta = delta;
    this.rebases++;
    return true;
  }

  /** Planet-lokal → Render-Raum (kleine Koordinaten nahe der Kamera). */
  toRender(p: Vec3): Vec3 {
    return sub(p, this.origin);
  }

  distanceTo(p: Vec3): number {
    return length(sub(p, this.origin));
  }
}
