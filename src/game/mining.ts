import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH } from '../voxel/world';
import { ITEM_PICKAXE, ITEM_SHOVEL } from './inventory';

/**
 * Abbauen wie in Minecraft: Dauer = Härte × Faktor ÷ Werkzeug-Tempo. Mit der Hand ist alles
 * langsam, die Spitzhacke ist schnell auf Stein, Erz und Werkbank, die Schaufel auf Gras.
 * Bedrock ist unzerstörbar (unendliche Dauer).
 */
const HARDNESS: Record<number, number> = {
  [GRASS]: 0.6,
  [STONE]: 1.5,
  [ORE]: 3,
  [WORKBENCH]: 2.5,
};
const DEFAULT_HARDNESS = 1.5;
const TIME_FACTOR = 2;

export function toolSpeed(toolId: number, blockId: number): number {
  if (toolId === ITEM_PICKAXE && (blockId === STONE || blockId === ORE || blockId === WORKBENCH)) return 4;
  if (toolId === ITEM_SHOVEL && blockId === GRASS) return 4;
  return 1;
}

/** Sekunden, bis der Block mit diesem Werkzeug (oder der Hand bei `toolId` = AIR) abgebaut ist. */
export function breakTime(blockId: number, toolId: number): number {
  if (blockId === AIR || blockId === BEDROCK) return Infinity;
  const hardness = HARDNESS[blockId] ?? DEFAULT_HARDNESS;
  return (hardness * TIME_FACTOR) / toolSpeed(toolId, blockId);
}

/** Fortschritt beim Halten der Maustaste auf einen Block. Wechselt das Ziel, startet er neu. */
export class MiningState {
  private key: string | null = null;
  private elapsed = 0;

  /** Gibt true zurück, sobald der Block fertig ist. */
  update(dt: number, key: string | null, needS: number): boolean {
    if (key === null) {
      this.reset();
      return false;
    }
    if (key !== this.key) {
      this.key = key;
      this.elapsed = 0;
    }
    this.elapsed += dt;
    return this.elapsed >= needS;
  }

  /** Anteil 0–1 für die Fortschrittsanzeige. */
  fraction(needS: number): number {
    if (this.key === null || !Number.isFinite(needS)) return 0;
    return Math.min(1, this.elapsed / needS);
  }

  reset(): void {
    this.key = null;
    this.elapsed = 0;
  }
}
