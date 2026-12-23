import * as THREE from 'three';

/**
 * Landen: Ist der Boden unter dem Schiff eben genug, und wie läuft das Aufsetzen ab?
 * Maße in Metern, passend zum Modell (world/shipMesh.ts, Maßstab 0,75).
 */

/** Standflächen der vier Beine: x = quer, z = in Bugrichtung. */
export const GEAR_M: readonly [number, number][] = [[1.65, 2.55], [-1.65, 2.55], [1.65, -2.25], [-1.65, -2.25]];
/** Höhenunterschied, den die Beine ausgleichen. */
export const MAX_STEP_M = 1;
/** Bis zu diesem Abstand darf nichts in Flügel oder Rumpf ragen. */
export const CLEAR_RADIUS_M = 4.5;
/** Höhe (Augenhöhe über Grund), in der das Schiff schwebt, bevor es aufsetzt. */
export const HOVER_ALT_M = 10;

export interface LandingSite {
  flat: boolean;
  /** Radius, auf dem das Schiff steht (höchster Fußpunkt). */
  rest: number;
  /** Wie weit jedes Bein zusätzlich ausfährt (0 … MAX_STEP_M). */
  drops: number[];
}

/** Richtung zum Punkt (x quer, z voraus) neben `dir`, in den Achsen des Schiffsmodells. */
export function offsetDir(dir: THREE.Vector3, heading: THREE.Vector3, x: number, z: number, radius: number): THREE.Vector3 {
  const side = new THREE.Vector3().crossVectors(dir, heading);
  return dir.clone().addScaledVector(side, x / radius).addScaledVector(heading, z / radius).normalize();
}

export function checkLandingSite(
  groundAt: (dir: THREE.Vector3) => number,
  dir: THREE.Vector3,
  heading: THREE.Vector3,
  radius: number,
): LandingSite {
  const feet = GEAR_M.map(([x, z]) => groundAt(offsetDir(dir, heading, x, z, radius)));
  const rest = Math.max(...feet, groundAt(dir));
  let flat = rest - Math.min(...feet) <= MAX_STEP_M + 1e-6;
  for (const ring of [CLEAR_RADIUS_M * 0.6, CLEAR_RADIUS_M]) {
    for (let i = 0; flat && i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const g = groundAt(offsetDir(dir, heading, Math.cos(a) * ring, Math.sin(a) * ring, radius));
      if (g > rest + MAX_STEP_M + 1e-6) flat = false;
    }
  }
  return { flat, rest, drops: feet.map((f) => Math.min(MAX_STEP_M, rest - f)) };
}

export const LAND_S = 3.6;

export interface LandingPose {
  /** Düsen: 0 nach hinten, 1 senkrecht. */
  pods: number;
  /** Fahrwerk: 0 eingezogen, 1 ausgefahren. */
  gear: number;
  /** Restliche Höhe: 1 Schwebehöhe, 0 aufgesetzt. */
  height: number;
  /** Schub 0 … 1. */
  thrust: number;
  done: boolean;
}

const smooth = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

/** Erst Düsen schwenken und Fahrwerk ausfahren, dabei sinken und vor dem Boden abbremsen. */
export function landingPose(t: number): LandingPose {
  const sink = Math.max(0, Math.min(1, (t - 0.3) / 2.8));
  return {
    pods: smooth(t / 0.9),
    gear: smooth((t - 0.5) / 1.1),
    height: (1 - sink) ** 2,
    thrust: 0.55 * (1 - smooth((t - 3.1) / 0.5)),
    done: t >= LAND_S,
  };
}
