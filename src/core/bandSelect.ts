/**
 * Auswahl der Chunks pro Band (Voxel-LOD-Ring) mit harten Grenzen im Shader.
 *
 * Jedes Band zeichnet nur Fragmente zwischen seinen Grenzen (Shader-Discard,
 * siehe world/bandHole.ts). Damit an den Grenzen nichts fehlt, wählt der Manager
 * Chunks ein Stück über die Grenze aus: die halbe Chunk-Diagonale. Ein Punkt in
 * einem Chunk liegt höchstens so weit vom Chunk-Mittelpunkt entfernt.
 */

/** Wie weit ein Chunk-Mittelpunkt über eine Bandgrenze hinaus gewählt werden muss. */
export function bandMargin(span: number): number {
  return span * Math.SQRT1_2;
}

/**
 * Wählt ein Band einen Chunk mit Mittelpunkt im Abstand `dist` vom Spieler aus?
 * Gilt für Innen- und Außenkante; der Fein-Manager hat innerM = 0.
 */
export function selectsCenter(dist: number, innerM: number, outerM: number, span: number): boolean {
  const m = bandMargin(span);
  return dist >= innerM - m && dist < outerM + m;
}
