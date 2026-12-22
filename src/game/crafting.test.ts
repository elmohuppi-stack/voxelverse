import { describe, expect, it } from 'vitest';
import { AIR, STONE, ORE } from '../voxel/world';
import { RECIPES, STACK_MAX, Inventory } from './inventory';
import { clickStack, consumeRecipe, findRecipe, takeResult, type Grid } from './crafting';

const grid4 = (...items: ([number, number] | null)[]): Grid => {
  const g: Grid = [null, null, null, null];
  items.forEach((it, i) => (g[i] = it ? { id: it[0], n: it[1] } : null));
  return g;
};
const inv = { workbench: false, blueprint: false };

describe('findRecipe', () => {
  it('erkennt 4 Stein in beliebigen Feldern als Werkbank', () => {
    const g = grid4([STONE, 1], [STONE, 1], [STONE, 1], [STONE, 1]);
    expect(findRecipe(g, inv)?.id).toBe('werkbank');
  });

  it('lehnt zu wenig oder fremde Zutaten ab', () => {
    expect(findRecipe(grid4([STONE, 3]), inv)).toBeNull();
    expect(findRecipe(grid4([STONE, 4], [ORE, 1]), inv)).toBeNull();
    expect(findRecipe(grid4(), inv)).toBeNull();
  });

  it('Werkbank-Rezepte brauchen das 3×3-Fenster', () => {
    const g = grid4([ORE, 2]);
    expect(findRecipe(g, inv)).toBeNull();
    expect(findRecipe(g, { ...inv, workbench: true })?.id).toBe('barren');
  });

  it('Blaupausen-Rezept braucht die Blaupause', () => {
    const g = grid4([RECIPES[2].inputs[0][0], 4]);
    expect(findRecipe(g, { workbench: true, blueprint: false })).toBeNull();
    expect(findRecipe(g, { workbench: true, blueprint: true })?.id).toBe('kiste');
  });
});

describe('consumeRecipe und takeResult', () => {
  it('verbraucht genau die Zutaten', () => {
    const g = grid4([STONE, 2], [STONE, 2]);
    const r = RECIPES[0];
    expect(consumeRecipe(g, r)).toEqual({ id: r.output[0], n: 1 });
    expect(g.every((s) => s === null)).toBe(true);
  });

  it('legt das Ergebnis auf den Cursor, nur wenn er passt', () => {
    const g = grid4([STONE, 4]);
    expect(takeResult(g, RECIPES[0], { id: ORE, n: 1 }).crafted).toBe(false);
    const ok = takeResult(g, RECIPES[0], null);
    expect(ok.crafted).toBe(true);
    expect(ok.cursor?.n).toBe(1);
  });
});

describe('clickStack (Minecraft-Klicks)', () => {
  it('links: aufnehmen, ablegen, zusammenlegen, tauschen', () => {
    expect(clickStack({ id: STONE, n: 5 }, null, 'left')).toEqual({ slot: null, cursor: { id: STONE, n: 5 } });
    expect(clickStack(null, { id: STONE, n: 5 }, 'left')).toEqual({ slot: { id: STONE, n: 5 }, cursor: null });
    expect(clickStack({ id: STONE, n: 60 }, { id: STONE, n: 10 }, 'left')).toEqual({
      slot: { id: STONE, n: STACK_MAX },
      cursor: { id: STONE, n: 6 },
    });
    expect(clickStack({ id: STONE, n: 2 }, { id: ORE, n: 3 }, 'left')).toEqual({
      slot: { id: ORE, n: 3 },
      cursor: { id: STONE, n: 2 },
    });
  });

  it('rechts: halbieren bzw. eins ablegen', () => {
    expect(clickStack({ id: STONE, n: 5 }, null, 'right')).toEqual({ slot: { id: STONE, n: 2 }, cursor: { id: STONE, n: 3 } });
    expect(clickStack(null, { id: STONE, n: 3 }, 'right')).toEqual({ slot: { id: STONE, n: 1 }, cursor: { id: STONE, n: 2 } });
  });
});

describe('Inventar-Slots', () => {
  it('füllt Stapel bis 64 und meldet Überlauf', () => {
    const inv2 = new Inventory();
    expect(inv2.add(STONE, 100)).toBe(0);
    expect(inv2.count(STONE)).toBe(100);
    expect(inv2.slots[0]?.n).toBe(STACK_MAX);
    expect(inv2.add(AIR, 5)).toBe(0);
  });

  it('speichert Slots und lädt das alte Format mit', () => {
    const a = new Inventory();
    a.add(STONE, 70);
    a.slots[5] = { id: ORE, n: 3 };
    const b = new Inventory();
    b.fromJSON(JSON.parse(JSON.stringify(a.toJSON())));
    expect(b.slots[5]).toEqual({ id: ORE, n: 3 });
    expect(b.count(STONE)).toBe(70);
    const legacy = new Inventory();
    legacy.fromJSON([[STONE, 4]]);
    expect(legacy.count(STONE)).toBe(4);
  });
});
