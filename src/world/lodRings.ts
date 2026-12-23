/**
 * Radien des Voxel-LOD-Rings (2/4/8 m) und daraus abgeleitete Maske/Fog-Werte.
 *
 * Spec: docs/spec/voxel-lod.md, L1 (Bänder), L5 (Maske), L6 (Fog).
 * Die Bänder sind planar-unabhängig und beschreiben den Abstand zum Spieler in
 * Bogenmetern des Planeten (wie `patchDistance` im Heightfield).
 */
import { CHUNK } from '../voxel/faceGrid';
import { FINE_OUTER_M } from '../voxel/manager';
import { arcToChordM } from '../core/maskMetric';

export interface RingBand {
  /** Blockgröße in Metern (Schrittweite des Mesh-Gitters). */
  step: number;
  innerM: number;
  outerM: number;
}

/**
 * Ring 1 bis 3. L1 nennt 200 m als Beginn; der innere Rand liegt aber bei der
 * Feinreichweite (FINE_OUTER_M, 232 m), sonst überlappen beide Manager zwischen
 * 200 und 232 m. Übergänge danach bei 320 / 500 / 800 m.
 */
export const RING_BANDS: readonly RingBand[] = [
  { step: 2, innerM: FINE_OUTER_M, outerM: 320 },
  { step: 4, innerM: 320, outerM: 500 },
  { step: 8, innerM: 500, outerM: 800 },
];

/**
 * Schalter für die Verdrahtung in main.ts. Bleibt `false`, bis die Ringmanager
 * laufen (Schritt 7); davor würde eine erweiterte Maske ein Loch erzeugen.
 */
export const RINGS_ACTIVE = true;

/** Äußerer Rand des Rings in Metern. */
export const RING_OUTER_M = RING_BANDS[RING_BANDS.length - 1].outerM;

/** Fog-Ende ohne Ring (heutiger Stand in main.ts, S3). */
export const FOG_FAR_NO_RING_M = 205;
/** Fog-Ende mit Ring: am äußeren Ringradius (L6). */
export const FOG_FAR_RING_M = RING_OUTER_M;

/**
 * Planarer Abstand (m) bis zu dem der größte Ring lückenlos Chunks liefert.
 * Gleiche Konvention wie `ChunkManager.coveredRadius`: Säulen werden nach ihrem
 * Mittelpunkt gewählt, also fehlt ein halber Chunk-Diagonalwert am Rand.
 */
export function ringCoveredM(): number {
  const outer = RING_BANDS[RING_BANDS.length - 1];
  const span = CHUNK * outer.step;
  return Math.max(0, outer.outerM - span * Math.SQRT1_2);
}

/**
 * Abdeckungsradius für die Heightfield-Maske. Ohne aktiven Ring zählt nur die
 * Feinabdeckung; mit Ring wird die größere Abdeckung genommen, damit die Maske
 * nie über die tatsächlich gemeshte Voxelfläche hinausragt.
 */
export function maskCoverageM(fineCoveredM: number, ringsActive: boolean): number {
  return ringsActive ? Math.max(fineCoveredM, ringCoveredM()) : fineCoveredM;
}

/** Fog-Ende (Basiswert vor Höhenskalierung). */
export function fogFarBaseM(ringsActive: boolean): number {
  return ringsActive ? FOG_FAR_RING_M : FOG_FAR_NO_RING_M;
}

/**
 * Harte Grenzen je Material als Sehne (Render-Metrik des Shaders). Fein-Band:
 * 0 bis FINE_OUTER_M; Ring k: innerM bis outerM. Gleiche Umrechnung für alle
 * Bänder, damit Auswahl und Discard an derselben Stelle schneiden.
 */
export function bandHoleRanges(planetRadius: number): {
  fine: { inner: number; outer: number };
  bands: { inner: number; outer: number }[];
} {
  const chord = (arc: number) => arcToChordM(arc, planetRadius);
  return {
    fine: { inner: 0, outer: chord(FINE_OUTER_M) },
    bands: RING_BANDS.map((b) => ({ inner: chord(b.innerM), outer: chord(b.outerM) })),
  };
}

/** Ring-Fade: voll sichtbar bis RING_FULL_ALT_M, ausgeblendet ab RING_HIDDEN_ALT_M. */
export const RING_FULL_ALT_M = 400;
export const RING_HIDDEN_ALT_M = 1000;

/** Sichtbarkeit der Ringe (1 = voll) bei gegebener Höhe; gleiche Kurve wie der Voxel-Fade. */
export function ringFadeAt(altitudeM: number): number {
  const t = Math.min(1, Math.max(0, (altitudeM - RING_FULL_ALT_M) / (RING_HIDDEN_ALT_M - RING_FULL_ALT_M)));
  return 1 - t * t * (3 - 2 * t);
}
