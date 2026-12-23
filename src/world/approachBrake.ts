import { VOXEL_HIDDEN_ALT_M } from './voxelFade';

/**
 * Notbremse (konzept.md: Anflug verlangsamen statt ruckeln). Fehlen beim Anflug
 * Voxel-Chunks in der Nähe, wird das Flugtempo begrenzt, bis das Streaming aufholt.
 */
/** Ab dieser lückenlosen Abdeckung (m) um den Spieler wird nicht gebremst. */
export const BRAKE_COVER_M = 128;
/** Darüber sind die Blöcke noch unsichtbar; etwas Vorlauf vor dem Einblenden. */
export const BRAKE_ALT_M = VOXEL_HIDDEN_ALT_M + 50;
/** Tempo (m/s) ohne jede Abdeckung bzw. knapp vor voller Abdeckung. */
export const BRAKE_MIN_MS = 12;
export const BRAKE_MAX_MS = 72;

/** Höchsttempo in m/s; `Infinity` = keine Bremse. */
export function brakeLimit(coveredM: number, altitudeM: number): number {
  if (altitudeM >= BRAKE_ALT_M || coveredM >= BRAKE_COVER_M) return Infinity;
  const t = Math.max(0, coveredM) / BRAKE_COVER_M;
  return BRAKE_MIN_MS + (BRAKE_MAX_MS - BRAKE_MIN_MS) * t;
}
