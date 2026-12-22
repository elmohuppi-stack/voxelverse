import { cross, dot, type Vec3 } from '../core/coordinates';

export interface ScanResult {
  /** Anzahl Erzblöcke im Scanbereich. */
  count: number;
  /** Abstand zum nächsten Erz in Blöcken, `Infinity` wenn keines da ist. */
  nearest: number;
  /** Tiefe des nächsten Erzes relativ zum Spieler (negativ = darunter). */
  nearestDk: number;
  /** Seitlicher Versatz des nächsten Erzes in Zellen. */
  nearestDi: number;
  nearestDj: number;
}

/**
 * Zählt Blöcke einer Art in einer Kugel um eine Zelle. `blockAt` liefert die Id
 * einer Zelle (inkl. Edits), so bleibt die Funktion ohne Welt testbar.
 */
export function scanBlocks(
  blockAt: (dk: number, di: number, dj: number) => number,
  target: number,
  radius: number,
): ScanResult {
  let count = 0;
  let nearest = Infinity;
  let nearestDk = 0;
  let nearestDi = 0;
  let nearestDj = 0;
  const r2 = radius * radius;
  for (let dk = -radius; dk <= radius; dk++) {
    for (let di = -radius; di <= radius; di++) {
      for (let dj = -radius; dj <= radius; dj++) {
        const d2 = dk * dk + di * di + dj * dj;
        if (d2 > r2 || d2 === 0) continue;
        if (blockAt(dk, di, dj) !== target) continue;
        count++;
        const d = Math.sqrt(d2);
        if (d < nearest) {
          nearest = d;
          nearestDk = dk;
          nearestDi = di;
          nearestDj = dj;
        }
      }
    }
  }
  return { count, nearest, nearestDk, nearestDi, nearestDj };
}

/**
 * Winkel zum Ziel relativ zur Blickrichtung, in der Horizontalebene:
 * 0 = vorne, +π/2 = rechts, ±π = hinten. `right` ist die Rechts-Achse der
 * Kamera; sie bleibt auch beim Blick senkrecht nach unten horizontal.
 */
export function relativeBearing(up: Vec3, right: Vec3, toTarget: Vec3): number {
  const forward = cross(up, right);
  return Math.atan2(dot(toTarget, right), dot(toTarget, forward));
}

const SECTORS = [
  'vorne',
  'vorne rechts',
  'rechts',
  'hinten rechts',
  'hinten',
  'hinten links',
  'links',
  'vorne links',
];

export function bearingLabel(rad: number): string {
  return SECTORS[(Math.round(rad / (Math.PI / 4)) + 8) % 8]!;
}
