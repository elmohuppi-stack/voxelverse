/**
 * Spielmodus (konzept.md §9): Creative = unbegrenzte Blöcke, Testmodus für alle Phasen;
 * Story = MVP-Standard, Blöcke werden beim Bauen aus dem Inventar verbraucht.
 * Der Modus wird pro Welt gewählt (URL `?mode=`), Wechsel nur über Neustart der Welt.
 */
export type GameMode = 'creative' | 'story';

export const GAME_MODES: GameMode[] = ['story', 'creative'];

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  creative: 'Creative',
  story: 'Story',
};

/** Unbekannte oder fehlende Werte fallen auf den MVP-Standard Story zurück. */
export function parseGameMode(value: string | null | undefined): GameMode {
  return value === 'creative' ? 'creative' : 'story';
}

/** Creative hat keine Blockknappheit: Platzieren verbraucht nichts. */
export function consumesOnPlace(mode: GameMode): boolean {
  return mode === 'story';
}

/**
 * Speicherschlüssel: Story behält den bisherigen Schlüssel (kein Verlust bestehender
 * Welten), Creative bekommt einen eigenen Stand pro Welt.
 */
export function modeSaveSuffix(mode: GameMode): string {
  return mode === 'creative' ? ':creative' : '';
}
