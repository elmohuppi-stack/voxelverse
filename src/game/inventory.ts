import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH } from '../voxel/world';
import { ITEM_BLUEPRINT } from './story';

/** Kiste: erstes Blaupausen-Produkt (noch ohne Platzierung). */
export const ITEM_CRATE = 102;

/** Gegenstände, die keine Blöcke sind, bekommen Ids ab 100 (Blöcke liegen darunter). */
export const ITEM_INGOT = 100;

export const HOTBAR_SIZE = 9;

/** Blöcke, die man aus der Hotbar platzieren kann. */
export const PLACEABLE = [STONE, GRASS, ORE, WORKBENCH] as const;

export interface Recipe {
  id: string;
  name: string;
  inputs: [number, number][];
  output: [number, number];
  /** Herstellung nur in Reichweite einer Werkbank (false = überall, z. B. die erste Werkbank). */
  needsWorkbench: boolean;
  /** Rezept wird erst durch eine gefundene Blaupause freigeschaltet. */
  requiresBlueprint?: boolean;
}

export const RECIPES: Recipe[] = [
  {
    id: 'werkbank',
    name: '4 Stein → 1 Werkbank (überall)',
    inputs: [[STONE, 4]],
    output: [WORKBENCH, 1],
    needsWorkbench: false,
  },
  {
    id: 'barren',
    name: '2 Erz → 1 Barren',
    inputs: [[ORE, 2]],
    output: [ITEM_INGOT, 1],
    needsWorkbench: true,
  },
  {
    id: 'kiste',
    name: '4 Barren → 1 Kiste (Blaupause)',
    inputs: [[ITEM_INGOT, 4]],
    output: [ITEM_CRATE, 1],
    needsWorkbench: true,
    requiresBlueprint: true,
  },
];

/** Anzeigename für Items und Blöcke (für HUD und Rezepte). */
export const ITEM_NAMES: Record<number, string> = {
  [GRASS]: 'Gras',
  [STONE]: 'Stein',
  [ORE]: 'Erz',
  [WORKBENCH]: 'Werkbank',
  [ITEM_INGOT]: 'Barren',
  [ITEM_BLUEPRINT]: 'Blaupause',
  [ITEM_CRATE]: 'Kiste',
};

export class Inventory {
  private counts = new Map<number, number>();
  /** Hotbar: Block-Ids pro Slot, `AIR` = leer. */
  readonly hotbar: number[] = [STONE, GRASS, ORE, WORKBENCH, AIR, AIR, AIR, AIR, AIR];
  selected = 0;

  count(id: number): number {
    return this.counts.get(id) ?? 0;
  }

  add(id: number, n = 1): void {
    if (id === AIR || id === BEDROCK) return;
    this.counts.set(id, this.count(id) + n);
  }

  /** Nimmt `n` Stück, falls vorhanden. Gibt zurück, ob es geklappt hat. */
  take(id: number, n = 1): boolean {
    const have = this.count(id);
    if (have < n) return false;
    if (have === n) this.counts.delete(id);
    else this.counts.set(id, have - n);
    return true;
  }

  /** Hotbar-Slot, der gerade in der Hand liegt (Block-Id oder AIR). */
  get selectedBlock(): number {
    return this.hotbar[this.selected];
  }

  select(slot: number): void {
    if (slot >= 0 && slot < HOTBAR_SIZE) this.selected = slot;
  }

  /** Rezept ausführen, wenn alle Zutaten da sind. */
  craft(recipe: Recipe): boolean {
    if (recipe.requiresBlueprint && this.count(ITEM_BLUEPRINT) < 1) return false;
    if (!recipe.inputs.every(([id, n]) => this.count(id) >= n)) return false;
    for (const [id, n] of recipe.inputs) this.take(id, n);
    this.add(recipe.output[0], recipe.output[1]);
    return true;
  }

  /** Alle Bestände mit Menge > 0, nach Id sortiert (für das Inventar-Overlay). */
  entries(): [number, number][] {
    return [...this.counts.entries()].filter(([, n]) => n > 0).sort((a, b) => a[0] - b[0]);
  }

  toJSON(): [number, number][] {
    return [...this.counts.entries()];
  }

  /** Lädt die Zählungen; kaputte Einträge werden ignoriert. */
  fromJSON(data: unknown): void {
    if (!Array.isArray(data)) return;
    this.counts.clear();
    for (const entry of data) {
      if (!Array.isArray(entry) || entry.length !== 2) continue;
      const [id, n] = entry;
      if (typeof id === 'number' && typeof n === 'number' && n > 0) this.counts.set(id, Math.floor(n));
    }
  }
}
