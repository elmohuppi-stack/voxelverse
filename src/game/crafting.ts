import { RECIPES, stackMax, type Recipe, type Stack } from './inventory';

/** Herstell-Raster: 4 Felder (2×2) im Inventar, 9 Felder (3×3) an der Werkbank. */
export type Grid = (Stack | null)[];

export interface CraftContext {
  /** Werkbank-Fenster offen (3×3) – nötig für Rezepte mit `needsWorkbench`. */
  workbench: boolean;
  /** Blaupause im Besitz – nötig für Rezepte mit `requiresBlueprint`. */
  blueprint: boolean;
}

/** Passendes Rezept für den Rasterinhalt: genau die Zutaten, nichts übrig, nichts fehlt. */
export function findRecipe(grid: Grid, ctx: CraftContext): Recipe | null {
  const totals = new Map<number, number>();
  for (const s of grid) if (s) totals.set(s.id, (totals.get(s.id) ?? 0) + s.n);
  if (totals.size === 0) return null;
  for (const r of RECIPES) {
    if (r.needsWorkbench && !ctx.workbench) continue;
    if (r.requiresBlueprint && !ctx.blueprint) continue;
    if (totals.size !== r.inputs.length) continue;
    if (r.inputs.every(([id, n]) => totals.get(id) === n)) return r;
  }
  return null;
}

/** Verbraucht die Zutaten eines Rezepts aus dem Raster und gibt das Ergebnis zurück. */
export function consumeRecipe(grid: Grid, recipe: Recipe): Stack {
  for (const [id, n] of recipe.inputs) {
    let left = n;
    for (let i = 0; i < grid.length && left > 0; i++) {
      const s = grid[i];
      if (s && s.id === id) {
        const k = Math.min(s.n, left);
        s.n -= k;
        left -= k;
        if (s.n === 0) grid[i] = null;
      }
    }
  }
  return { id: recipe.output[0], n: recipe.output[1] };
}

/**
 * Minecraft-Klick auf einen Slot. `slot` = Slot-Inhalt, `cursor` = Maus-Stapel.
 * Links: aufnehmen/ablegen/tauschen/zusammenlegen. Rechts: halbieren bzw. eins ablegen.
 * Gibt neue Objekte zurück (keine Aliasse).
 */
export function clickStack(
  slot: Stack | null,
  cursor: Stack | null,
  button: 'left' | 'right',
): { slot: Stack | null; cursor: Stack | null } {
  const copy = (s: Stack | null): Stack | null => (s ? { id: s.id, n: s.n } : null);
  const s = copy(slot);
  const c = copy(cursor);
  if (button === 'left') {
    if (!c) return { slot: null, cursor: s };
    if (!s) return { slot: c, cursor: null };
    if (s.id === c.id) {
      const k = Math.min(stackMax(s.id) - s.n, c.n);
      s.n += k;
      c.n -= k;
      return { slot: s, cursor: c.n > 0 ? c : null };
    }
    return { slot: c, cursor: s };
  }
  // rechts
  if (!c) {
    if (!s) return { slot: null, cursor: null };
    const take = Math.ceil(s.n / 2);
    s.n -= take;
    return { slot: s.n > 0 ? s : null, cursor: { id: s.id, n: take } };
  }
  if (!s) return { slot: { id: c.id, n: 1 }, cursor: c.n > 1 ? { id: c.id, n: c.n - 1 } : null };
  if (s.id === c.id) {
    if (s.n >= stackMax(s.id)) return { slot: s, cursor: c };
    s.n += 1;
    c.n -= 1;
    return { slot: s, cursor: c.n > 0 ? c : null };
  }
  return { slot: c, cursor: s };
}

/**
 * Ergebnis aufnehmen: passt es zum Cursor (oder ist er leer), werden die Zutaten
 * verbraucht und der Cursor bekommt das Ergebnis. Sonst passiert nichts.
 */
export function takeResult(
  grid: Grid,
  recipe: Recipe,
  cursor: Stack | null,
): { cursor: Stack | null; crafted: boolean } {
  const out = { id: recipe.output[0], n: recipe.output[1] };
  if (cursor && (cursor.id !== out.id || cursor.n + out.n > stackMax(out.id))) return { cursor, crafted: false };
  const result = consumeRecipe(grid, recipe);
  return { cursor: cursor ? { id: cursor.id, n: cursor.n + result.n } : result, crafted: true };
}
