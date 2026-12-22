import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH } from '../voxel/world';
import { ITEM_BLUEPRINT } from './story';

/** Gegenstände, die keine Blöcke sind, bekommen Ids ab 100 (Blöcke liegen darunter). */
export const ITEM_INGOT = 100;
/** Kiste: erstes Blaupausen-Produkt (noch ohne Platzierung). */
export const ITEM_CRATE = 102;
/** Werkzeuge: beschleunigen das Abbauen (game/mining.ts). Sie stapeln nicht. */
export const ITEM_PICKAXE = 103;
export const ITEM_SHOVEL = 104;

/** Hotbar = Slots 0–8, Hauptinventar = Slots 9–35 (wie in Minecraft). */
export const HOTBAR_SIZE = 9;
export const INV_SLOTS = 36;
export const STACK_MAX = 64;

/** Maximale Menge pro Slot: Werkzeuge liegen einzeln, Blöcke und Material stapeln bis 64. */
export function stackMax(id: number): number {
  return id === ITEM_PICKAXE || id === ITEM_SHOVEL ? 1 : STACK_MAX;
}

/** Ein Stapel: Id + Menge. Leere Slots sind `null`. */
export interface Stack {
  id: number;
  n: number;
}

/**
 * Formloses Rezept: die Zutaten müssen genau in das Raster (2×2 oder 3×3), ihre
 * Reihenfolge ist egal. `needsWorkbench` = nur am 3×3-Werkbank-Fenster.
 */
export interface Recipe {
  id: string;
  name: string;
  inputs: [number, number][];
  output: [number, number];
  needsWorkbench: boolean;
  /** Rezept wird erst durch eine gefundene Blaupause freigeschaltet. */
  requiresBlueprint?: boolean;
}

export const RECIPES: Recipe[] = [
  {
    id: 'werkbank',
    name: '4 Stein → 1 Werkbank',
    inputs: [[STONE, 4]],
    output: [WORKBENCH, 1],
    needsWorkbench: false,
  },
  {
    id: 'barren',
    name: '2 Erz → 1 Barren (Werkbank)',
    inputs: [[ORE, 2]],
    output: [ITEM_INGOT, 1],
    needsWorkbench: true,
  },
  {
    id: 'spitzhacke',
    name: '3 Barren + 2 Stein → 1 Spitzhacke (Werkbank)',
    inputs: [
      [ITEM_INGOT, 3],
      [STONE, 2],
    ],
    output: [ITEM_PICKAXE, 1],
    needsWorkbench: true,
  },
  {
    id: 'schaufel',
    name: '1 Barren + 2 Gras → 1 Schaufel (Werkbank)',
    inputs: [
      [ITEM_INGOT, 1],
      [GRASS, 2],
    ],
    output: [ITEM_SHOVEL, 1],
    needsWorkbench: true,
  },
  {
    id: 'kiste',
    name: '4 Barren → 1 Kiste (Blaupause, Werkbank)',
    inputs: [[ITEM_INGOT, 4]],
    output: [ITEM_CRATE, 1],
    needsWorkbench: true,
    requiresBlueprint: true,
  },
];

/** Anzeigename für Items und Blöcke (für HUD und Inventar). */
export const ITEM_NAMES: Record<number, string> = {
  [GRASS]: 'Gras',
  [STONE]: 'Stein',
  [ORE]: 'Erz',
  [WORKBENCH]: 'Werkbank',
  [ITEM_INGOT]: 'Barren',
  [ITEM_BLUEPRINT]: 'Blaupause',
  [ITEM_CRATE]: 'Kiste',
  [ITEM_PICKAXE]: 'Spitzhacke',
  [ITEM_SHOVEL]: 'Schaufel',
};

export class Inventory {
  readonly slots: (Stack | null)[] = Array.from({ length: INV_SLOTS }, () => null);
  /** Gewählter Hotbar-Slot (0–8). */
  selected = 0;

  count(id: number): number {
    let total = 0;
    for (const s of this.slots) if (s && s.id === id) total += s.n;
    return total;
  }

  /** Legt Stücke in bestehende Stapel, dann in freie Slots. Gibt zurück, was keinen Platz fand. */
  add(id: number, n = 1): number {
    if (id === AIR || id === BEDROCK || n <= 0) return 0;
    const max = stackMax(id);
    let left = n;
    for (const s of this.slots) {
      if (left === 0) break;
      if (s && s.id === id && s.n < max) {
        const k = Math.min(max - s.n, left);
        s.n += k;
        left -= k;
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        const k = Math.min(max, left);
        this.slots[i] = { id, n: k };
        left -= k;
      }
    }
    return left;
  }

  /** Nimmt `n` Stück, falls vorhanden. Gibt zurück, ob es geklappt hat. */
  take(id: number, n = 1): boolean {
    if (this.count(id) < n) return false;
    let left = n;
    for (let i = this.slots.length - 1; i >= 0 && left > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const k = Math.min(s.n, left);
        s.n -= k;
        left -= k;
        if (s.n === 0) this.slots[i] = null;
      }
    }
    return true;
  }

  /** Ids der Hotbar-Slots (`AIR` = leer). */
  get hotbarIds(): number[] {
    return this.slots.slice(0, HOTBAR_SIZE).map((s) => (s ? s.id : AIR));
  }

  /** Block im gewählten Hotbar-Slot (`AIR` = leer). */
  get selectedBlock(): number {
    return this.slots[this.selected]?.id ?? AIR;
  }

  select(slot: number): void {
    if (slot >= 0 && slot < HOTBAR_SIZE) this.selected = slot;
  }

  /** Alle Bestände zusammengefasst, nach Id sortiert (für Übersichten). */
  entries(): [number, number][] {
    const totals = new Map<number, number>();
    for (const s of this.slots) if (s) totals.set(s.id, (totals.get(s.id) ?? 0) + s.n);
    return [...totals.entries()].sort((a, b) => a[0] - b[0]);
  }

  /** Speicherformat: [Slot, Id, Menge] je belegtem Slot. */
  toJSON(): [number, number, number][] {
    const out: [number, number, number][] = [];
    this.slots.forEach((s, i) => {
      if (s) out.push([i, s.id, s.n]);
    });
    return out;
  }

  /**
   * Lädt das Inventar. Neues Format [Slot, Id, Menge]; altes Format [Id, Menge] (vor
   * den Slots) wird einfach eingelagert. Kaputte Einträge werden übergangen.
   */
  fromJSON(data: unknown): void {
    if (!Array.isArray(data)) return;
    for (let i = 0; i < this.slots.length; i++) this.slots[i] = null;
    const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
    for (const entry of data) {
      if (!Array.isArray(entry)) continue;
      if (entry.length === 3) {
        const [slot, id, n] = entry;
        if (isInt(slot) && isInt(id) && isInt(n) && n > 0 && slot >= 0 && slot < INV_SLOTS && !this.slots[slot]) {
          this.slots[slot] = { id, n: Math.min(stackMax(id), n) };
        }
      } else if (entry.length === 2) {
        const [id, n] = entry;
        if (isInt(id) && isInt(n) && n > 0) this.add(id, n);
      }
    }
  }
}
