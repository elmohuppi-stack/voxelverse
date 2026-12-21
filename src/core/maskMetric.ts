/**
 * Umrechnung Voxel-Abdeckung (Face-Grid-Ebene) → Heightfield-Maske (3D-Sehne).
 *
 * `ChunkManager.coveredRadius` ist ein Planar-Abstand in Metern, gemessen in der
 * Würzelfläche um den Face-Mittelpunkt (1 Gitterzelle = 1 m, `half = radius`).
 * `planetMesh` vergleicht dagegen die Sehnenlänge zwischen zwei Oberflächen-
 * punkten. Die beiden Größen sind auf kleinen Planeten nicht vertauschbar:
 * für R = 200 m und Planar-Radius 232 m endet die Voxel-Kappe bei 172 m Bogen,
 * die Maske discardierte aber bis 247 m Bogen → Ring ohne Voxel und ohne
 * Heightfield (vom Orbit als Sägezahn-Silhouette sichtbar).
 *
 * Cube-Sphere-Metrik: Punkt mit Planar-Abstand r vom Face-Mittelpunkt hat
 * Polarwinkel θ(r) = atan(r / R); Bogenlänge skaliert in jeder Richtung mit
 * cos²θ (radial wie tangential). Der kürzeste Bogen zum Rand der Planar-Discs
 * liegt daher in Richtung "vom Face-Mittelpunkt weg" (dort ist cos²θ am
 * kleinsten) – diese Untergrenze benutzen wir, damit die Maske die Abdeckung
 * nie überschreitet. Eine zu kleine Maske ist harmlos (Voxel-Top liegt immer
 * über dem Heightfield, verdeckt es also), eine zu große ist ein Loch im Himmel.
 */

/** Polarwinkel eines Punktes mit Planar-Abstand `planarM` vom Face-Mittelpunkt. */
export function faceAngleRad(planarM: number, planetRadius: number): number {
  return Math.atan(planarM / planetRadius);
}

/**
 * Untergrenze der Bogenlänge (m) vom Spielerbodenpunkt bis zum Rand der
 * Voxel-Abdeckung: Weg vom Face-Mittelpunkt weg, wo cos²θ am stärksten schrumpft.
 */
export function coverageArcM(
  playerRhoM: number,
  coverageRhoM: number,
  planetRadius: number,
): number {
  if (coverageRhoM <= 0) return 0;
  return (
    planetRadius *
    (faceAngleRad(playerRhoM + coverageRhoM, planetRadius) - faceAngleRad(playerRhoM, planetRadius))
  );
}

/** Bogenlänge → Sehnenlänge (Abstand zweier Oberflächenpunkte, euklidisch). */
export function arcToChordM(arcM: number, planetRadius: number): number {
  // Ab Halbkreis ist die Sehnenlänge nicht mehr monoton – dann ist die Maske
  // ohnehin sinnlos groß; bei der Halbkreis-Sehne (Durchmesser) klemmen.
  const half = Math.min(Math.PI / 2, arcM / (2 * planetRadius));
  return 2 * planetRadius * Math.sin(half);
}

/**
 * Shader-Uniforms für Maske + Blend-Ring, beide in Sehnenlänge.
 * `blendArcM` ist die gewünschte Ringbreite in Bogenmaß (Terrain-Meter).
 */
export function maskRadii(
  planetRadius: number,
  playerRhoM: number,
  coverageRhoM: number,
  blendArcM: number,
): { maskChordM: number; blendChordM: number; arcM: number } {
  const arcM = coverageArcM(playerRhoM, coverageRhoM, planetRadius);
  const maskChordM = arcToChordM(arcM, planetRadius);
  const outerChordM = arcToChordM(arcM + blendArcM, planetRadius);
  return { maskChordM, blendChordM: Math.max(0, outerChordM - maskChordM), arcM };
}
