/** Größte Near-Plane (m) in der 3. Person im Flug: die Kamera sitzt ~16 m hinter dem Schiff. */
export const CHASE_NEAR_MAX_M = 6;

/**
 * Near-Plane mit der Höhe skalieren (S4, Tiefenauflösung im Orbit). Mit Schiff im Bild
 * gedeckelt, sonst schneidet sie es im Steigflug weg.
 */
export function nearPlaneM(altitudeM: number, shipInView: boolean): number {
  const near = Math.max(0.1, altitudeM * 0.02);
  return shipInView ? Math.min(near, CHASE_NEAR_MAX_M) : near;
}
