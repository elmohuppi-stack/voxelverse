/**
 * Einstellungen im Browser (localStorage). Quality wirkt beim nächsten Laden der Seite,
 * weil Renderer-Einstellungen beim Start gesetzt werden.
 */
export type Quality = 'low' | 'high';

export const QUALITY_LABELS: Record<Quality, string> = {
  low: 'Niedrig (1×, schneller)',
  high: 'Hoch (bis 2×, schärfer)',
};

const QUALITY_KEY = 'voxelverse-quality';

export function parseQuality(value: string | null | undefined): Quality {
  return value === 'low' ? 'low' : 'high';
}

export function loadQuality(): Quality {
  try {
    return parseQuality(localStorage.getItem(QUALITY_KEY));
  } catch {
    return 'high';
  }
}

export function saveQuality(q: Quality): void {
  try {
    localStorage.setItem(QUALITY_KEY, q);
  } catch {
    // Speicher nicht verfügbar: Einstellung gilt nur für diese Sitzung
  }
}

/** Pixeldichte für den Renderer: Niedrig bleibt bei 1×, Hoch nutzt bis zu 2×. */
export function pixelRatioFor(q: Quality, devicePixelRatio: number): number {
  return q === 'low' ? 1 : Math.min(devicePixelRatio, 2);
}
