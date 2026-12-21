/**
 * Welt-Presets für den schnellen Wechsel zwischen Spielwelt und Test-Infrastruktur.
 * Der Testplanet ist klein und vollkommen glatt (konstante Höhe, kein Noise),
 * damit Naht-/Crack-Fehler an den 12 Würfelkanten und 8 Ecken sofort sichtbar
 * werden; die farbige Kanten-/Ecken-Markierung (zoneOverlay) dient als Orientierung.
 */
export type PresetId = 'normal' | 'small' | 'test';

export interface WorldPreset {
  id: PresetId;
  label: string;
  radius: number;
  /** Konstante Terrainhöhe (glatte Kugel) statt Noise. */
  flat: boolean;
  /** Felsen/Pad/Beacon am Spawn – auf dem Testplanet aus, damit Nähte frei bleiben. */
  landmarks: boolean;
  /** Farb-Overlay für Kanten/Ecken standardmäßig an. */
  zoneOverlay: boolean;
  /** localStorage-Key: Edits pro Welt isoliert (Test-Edits überschreiben nicht die Normalwelt). */
  saveKey: string;
}

export const PRESETS: Record<PresetId, WorldPreset> = {
  normal: {
    id: 'normal',
    label: 'Normal · 1 km',
    radius: 1000,
    flat: false,
    landmarks: true,
    zoneOverlay: false,
    saveKey: 'voxelverse-s2-v1',
  },
  small: {
    id: 'small',
    label: 'Klein · 300 m',
    radius: 300,
    flat: false,
    landmarks: true,
    zoneOverlay: false,
    saveKey: 'voxelverse-small-v1',
  },
  test: {
    id: 'test',
    label: 'Testplanet · 200 m glatt',
    radius: 200,
    flat: true,
    landmarks: false,
    zoneOverlay: true,
    saveKey: 'voxelverse-test-v1',
  },
};

export const PRESET_ORDER: PresetId[] = ['normal', 'small', 'test'];

export function parsePreset(params: URLSearchParams): WorldPreset {
  const id = params.get('planet');
  return id !== null && id in PRESETS ? PRESETS[id as PresetId] : PRESETS.normal;
}
