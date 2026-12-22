export interface ScanResult {
  /** Anzahl Erzblöcke im Scanbereich. */
  count: number;
  /** Abstand zum nächsten Erz in Blöcken, `Infinity` wenn keines da ist. */
  nearest: number;
  /** Tiefe des nächsten Erzes relativ zum Spieler (negativ = darunter). */
  nearestDk: number;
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
        }
      }
    }
  }
  return { count, nearest, nearestDk };
}
