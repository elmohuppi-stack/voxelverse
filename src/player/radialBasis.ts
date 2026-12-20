import * as THREE from 'three';

/**
 * Stabile Tangentialbasis auf der Kugel (S4): east wird parallel transportiert
 * (gegen das neue up reorthogonalisiert), statt bei |up.y| ≥ 0.99 den
 * Referenzvektor zu wechseln. Der Referenzwechsel ließ die Basis abrupt
 * kippen – bei hohem Flugtempo flippte die Wish-Richtung und bremste aus.
 */
export function radialBasis(
  position: THREE.Vector3,
  east: THREE.Vector3,
  up: THREE.Vector3,
  north: THREE.Vector3,
): void {
  up.copy(position).normalize();
  east.addScaledVector(up, -east.dot(up)).normalize();
  north.crossVectors(east, up).normalize();
}

/** Einmalige Initialisierung von east (Spawn/Start); danach radialBasis. */
export function initEast(position: THREE.Vector3, east: THREE.Vector3): void {
  const up = position.clone().normalize();
  const ref = Math.abs(up.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  east.crossVectors(up, ref).normalize();
}
